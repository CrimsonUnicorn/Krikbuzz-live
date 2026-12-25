import type { Ball, Delivery } from "@krikbuzz/shared";
import { expect, it, vi } from "vitest";
import WebSocket from "ws";
import { buildApp } from "../src/app";
import { appendBall } from "../src/modules/balls/repo";
import type { Completion } from "../src/modules/llm/client";
import { initialState } from "../src/modules/simulator/engine";
import { describeInnings } from "../src/modules/summary/highlights";
import { testConfig } from "./helpers/app";
import { createTestDatabase } from "./helpers/db";
import { delivery, fan } from "./helpers/predictions";
import { collect, connected } from "./helpers/ws";

const endpoint = "/api/matches/demo/summaries";

it("publishes an innings summary after the final ball and persists exactly one grounded result", async () => {
  const db = await createTestDatabase();
  let finishModel!: (answer: string) => void;
  const model = new Promise<string>((resolve) => {
    finishModel = resolve;
  });
  const complete = vi.fn((request: Completion) => (request.json ? model : Promise.resolve("")));
  const app = buildApp({ config: testConfig(), db: db.pool, llm: { complete } });
  try {
    for (let index = 0; index < 119; index++) {
      const wicket = index === 0 || index === 2;
      const ball: Delivery = {
        ...delivery,
        over: Math.floor(index / 6) + 1,
        deliveryInOver: (index % 6) + 1,
        legalBallsInOver: (index % 6) + 1,
        runsBat: wicket ? 0 : 1,
        totalRuns: wicket ? 0 : 1,
        wicket: wicket ? { kind: index ? "run-out" : "bowled", playerOutId: index ? 2 : 1 } : null,
      };
      await appendBall(db.pool, "demo", ball);
    }
    const state = {
      ...initialState(0),
      legal: 119,
      delivery: 5,
      runs: 117,
      wickets: 2,
      striker: 3,
    };
    await db.pool.query("UPDATE match_state SET sim_state=$1 WHERE match_id='demo'", [state]);
    await app.ready();
    const admin = await fan(app, db.pool, "admin");
    await db.pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.id]);
    const base = await app.listen({ port: 0, host: "127.0.0.1" });
    const simulate = (action: string) =>
      app.inject({
        method: "POST",
        url: "/api/matches/demo/simulate",
        headers: admin.headers,
        payload: { action },
      });
    await simulate("stop");
    const socket = new WebSocket(base.replace("http:", "ws:") + "/ws?matchId=demo&since=119");
    const feed = collect(socket);
    await connected(socket);
    expect((await app.inject(endpoint)).json()).toEqual({ summaries: [] });
    expect((await simulate("step")).json().ball).toMatchObject({ seq: 120, innings: 1, over: 20 });
    await vi.waitFor(() => expect(feed.sequences()).toEqual([120]));
    await vi.waitFor(() =>
      expect(complete.mock.calls.filter(([request]) => request.json)).toHaveLength(1),
    );
    expect((await app.inject(endpoint)).json()).toEqual({ summaries: [] });
    const request = complete.mock.calls.find(([input]) => input.json)![0];
    const alternatives: string[][] = JSON.parse(request.user);
    const highlights = alternatives.map((lines) => lines[1]);
    expect(highlights).toEqual([
      "Ari Das led the batting with 117 runs.",
      "Ravi Lal led the bowling with 1 wicket.",
      "Over 2 was the first to reach the innings high of 6 runs.",
    ]);
    finishModel(JSON.stringify({ highlights }));
    const summary = { cycle: 1, innings: 1, highlights };
    await vi.waitFor(() =>
      expect(feed.frames.filter((f) => f.type === "summary")).toEqual([
        { type: "summary", matchId: "demo", ...summary },
      ]),
    );
    expect((await app.inject(endpoint)).json()).toEqual({ summaries: [summary] });
    expect((await simulate("step")).json().ball).toMatchObject({ seq: 121, innings: 2 });
    await vi.waitFor(() => expect(feed.sequences()).toEqual([120, 121]));
    expect((await app.inject(endpoint)).json()).toEqual({ summaries: [summary] });
    expect(complete.mock.calls.filter(([input]) => input.json)).toHaveLength(1);
  } finally {
    finishModel("");
    await app.close();
    await db.close();
  }
});

it("recovers all-out and successful-chase summaries after restart while excluding abandoned innings", async () => {
  const db = await createTestDatabase();
  const apps = [
    buildApp({ config: testConfig(), db: db.pool }),
    buildApp({ config: testConfig(), db: db.pool }),
  ];
  try {
    await appendBall(db.pool, "demo", delivery);
    for (let index = 0; index < 10; index++) {
      await appendBall(db.pool, "demo", {
        ...delivery,
        cycle: 2,
        over: Math.floor(index / 6) + 1,
        deliveryInOver: (index % 6) + 1,
        legalBallsInOver: (index % 6) + 1,
        batter: { id: index + 1, name: "unused" },
        runsBat: 0,
        totalRuns: 0,
        wicket: { kind: "bowled", playerOutId: index + 1 },
      });
    }
    await appendBall(db.pool, "demo", {
      ...delivery,
      cycle: 2,
      innings: 2,
      batter: delivery.bowler,
      bowler: delivery.batter,
      legalBallsInOver: 0,
      isLegal: false,
      runsBat: 0,
      extrasType: "wide",
      extrasRuns: 1,
      totalRuns: 1,
    });
    await db.pool.query("UPDATE match_state SET cycle=3 WHERE match_id='demo'");
    for (const app of apps) {
      await app.listen({ port: 0, host: "127.0.0.1" });
      await vi.waitFor(async () => {
        const { summaries } = (await app.inject(endpoint)).json();
        expect(
          summaries.map(({ cycle, innings }: { cycle: number; innings: number }) => [
            cycle,
            innings,
          ]),
        ).toEqual([
          [2, 2],
          [2, 1],
        ]);
        expect(summaries[0].highlights).toEqual([
          "Top scorer: Ravi Lal with 0 runs.",
          "No wickets were credited to a bowler.",
          "Highest-scoring over: over 1 with 1 run.",
        ]);
        expect(summaries[1].highlights[1]).toBe("Leading bowler: Ravi Lal with 10 wickets.");
      });
      expect((await app.inject("/api/matches/unknown/summaries")).statusCode).toBe(404);
      await app.close();
    }
  } finally {
    await Promise.all(apps.map((app) => app.close()));
    await db.close();
  }
});

it("falls back for malformed, reordered, invented, or late model highlights", async () => {
  const ball: Ball = {
    ...delivery,
    type: "ball",
    matchId: "demo",
    seq: 1,
    createdAt: new Date(0).toISOString(),
  };
  const fallback = await describeInnings([ball]);
  for (const invalid of [
    "{}",
    JSON.stringify({ highlights: [...fallback].reverse() }),
    JSON.stringify({ highlights: ["Ari Das scored 999 runs.", ...fallback.slice(1)] }),
  ]) {
    expect(await describeInnings([ball], { complete: async () => invalid })).toEqual(fallback);
  }
  expect(await describeInnings([ball], { complete: () => new Promise(() => {}) }, 10)).toEqual(
    fallback,
  );
});
