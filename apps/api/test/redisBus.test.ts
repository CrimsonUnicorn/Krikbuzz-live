import { once } from "node:events";
import { createServer, connect, type Socket } from "node:net";
import { createClient } from "@redis/client";
import { expect, it, vi } from "vitest";
import WebSocket from "ws";
import { buildApp } from "../src/app";
import { testConfig } from "./helpers/app";
import { createTestDatabase } from "./helpers/db";
import { fan } from "./helpers/predictions";
import { collect, connected } from "./helpers/ws";

const redisUrl = process.env.TEST_REDIS_URL;

it.skipIf(!redisUrl)(
  "delivers match events across APIs and replays missed balls after Redis reconnect",
  async () => {
    const upstream = new URL(redisUrl!);
    const connections = new Set<Socket>();
    let available = true;
    const proxy = createServer((client) => {
      if (!available) return client.destroy();
      const remote = connect(Number(upstream.port || 6379), upstream.hostname);
      connections.add(client);
      client.on("error", () => remote.destroy());
      remote.on("error", () => client.destroy());
      client.on("close", () => {
        connections.delete(client);
        remote.destroy();
      });
      remote.on("close", () => client.destroy());
      client.pipe(remote).pipe(client);
    });
    const db = await createTestDatabase();
    const probe = createClient({ url: redisUrl, socket: { reconnectStrategy: false } });
    probe.on("error", console.error);
    const apps: ReturnType<typeof buildApp>[] = [];
    try {
      await probe.connect();
      const otherMatch = { type: "leaderboard", matchId: "other", top: [] };
      const probeSubscriptions = () =>
        probe.publish("krikbuzz:test:match:other", JSON.stringify(otherMatch));
      const baseline = await probeSubscriptions();

      proxy.listen(0, "127.0.0.1");
      await once(proxy, "listening");
      const address = proxy.address();
      if (!address || typeof address === "string") throw new Error("Expected TCP proxy address");
      const proxiedUrl = new URL(upstream);
      proxiedUrl.host = `127.0.0.1:${address.port}`;
      const a = buildApp({ config: testConfig({ REDIS_URL: upstream.href }), db: db.pool });
      const b = buildApp({ config: testConfig({ REDIS_URL: proxiedUrl.href }), db: db.pool });
      apps.push(a, b);
      await a.ready();
      const admin = await fan(a, db.pool, "admin");
      await db.pool.query("UPDATE users SET role='admin' WHERE id=$1", [admin.id]);
      const simulate = async (app: typeof a, action: string) => {
        const response = await app.inject({
          method: "POST",
          url: "/api/matches/demo/simulate",
          headers: admin.headers,
          payload: { action },
        });
        expect(response.statusCode).toBe(200);
        return response.json();
      };
      const bases: string[] = [];
      for (const app of apps) {
        bases.push(await app.listen({ host: "127.0.0.1", port: 0 }));
        if (app === a) {
          await vi.waitFor(async () =>
            expect((await a.inject("/api/health/leader")).statusCode).toBe(200),
          );
          await simulate(a, "stop");
        }
      }
      const open = (index: number, since = 0) => {
        const socket = new WebSocket(
          bases[index]!.replace("http:", "ws:") + `/ws?matchId=demo&since=${since}`,
        );
        return { socket, ...collect(socket) };
      };
      const left = open(0);
      const right = open(1);
      await Promise.all([connected(left.socket), connected(right.socket)]);
      expect(await probeSubscriptions()).toBe(baseline + 2);

      expect((await simulate(a, "step")).ball.seq).toBe(1);
      const chat = await b.inject({
        method: "POST",
        url: "/api/matches/demo/chat",
        headers: admin.headers,
        payload: { text: "Great delivery!" },
      });
      expect(chat.statusCode).toBe(201);
      for (const feed of [left, right]) {
        await vi.waitFor(() => {
          expect(feed.sequences()).toEqual([1]);
          expect(feed.frames.filter((event) => event.type === "chat")).toEqual([
            { type: "chat", ...chat.json().message },
          ]);
          expect(feed.frames.filter((event) => event.type === "commentary")).toHaveLength(1);
          expect(feed.frames.every((event) => event.matchId === "demo")).toBe(true);
        });
      }

      const closed = once(right.socket, "close");
      available = false;
      for (const connection of connections) connection.destroy();
      expect((await closed)[0]).toBe(1013);
      const unavailable = open(1, 1);
      expect((await once(unavailable.socket, "close"))[0]).toBe(1013);
      const unavailableChat = await b.inject({
        method: "POST",
        url: "/api/matches/demo/chat",
        headers: admin.headers,
        payload: { text: "Redis is down" },
      });
      expect(unavailableChat.statusCode).toBe(503);
      expect(unavailableChat.headers["retry-after"]).toBe("1");
      expect((await simulate(a, "step")).ball.seq).toBe(2);
      await vi.waitFor(() => expect(left.sequences()).toEqual([1, 2]));

      available = true;
      await vi.waitFor(async () => expect(await probeSubscriptions()).toBe(baseline + 2));
      const recovered = open(1, 1);
      await connected(recovered.socket);
      await vi.waitFor(() => expect(recovered.sequences()).toEqual([2]));
      expect((await simulate(a, "step")).ball.seq).toBe(3);
      await vi.waitFor(() => {
        expect(left.sequences()).toEqual([1, 2, 3]);
        expect(recovered.sequences()).toEqual([2, 3]);
      });
      for (let delivery = 4; delivery <= 30; delivery++) {
        const { ball } = await simulate(a, "step");
        if (ball.isLegal && ball.legalBallsInOver === 6) break;
      }
      await vi.waitFor(() => {
        const leaderboard = { type: "leaderboard", matchId: "demo", top: [] };
        expect(left.frames.filter((event) => event.type === "leaderboard")).toEqual([leaderboard]);
        expect(recovered.frames.filter((event) => event.type === "leaderboard")).toEqual([
          leaderboard,
        ]);
      });
    } finally {
      await Promise.all(apps.map((app) => app.close()));
      if (probe.isOpen) probe.destroy();
      for (const connection of connections) connection.destroy();
      if (proxy.listening) await new Promise<void>((resolve) => proxy.close(() => resolve()));
      await db.close();
    }
  },
  10_000,
);
