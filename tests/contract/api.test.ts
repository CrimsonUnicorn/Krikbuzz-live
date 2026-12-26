import { randomUUID } from "node:crypto";
import { beforeAll, expect, it } from "vitest";
import WebSocket from "ws";

const base = new URL(process.env.CONTRACT_API_URL!);
if (!["http:", "https:"].includes(base.protocol))
  throw new Error("BASE_URL must use HTTP or HTTPS");
const match = "/api/matches/demo";
const email = `contract-${randomUUID()}@example.com`;
const password = randomUUID();
const name = "Contract Fan";
let token: string;

function send(path: string, body?: object, bearer?: string) {
  return fetch(new URL(path, base), {
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(body && { "content-type": "application/json" }),
      ...(bearer && { authorization: `Bearer ${bearer}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

async function request(path: string, status: number, body?: object, bearer?: string) {
  const response = await send(path, body, bearer);
  expect(response.status, path).toBe(status);
  return response.json();
}

interface Ball {
  type: "ball";
  matchId: string;
  seq: number;
  innings: number;
  over: number;
}

function deliveryStream(since: number) {
  const url = new URL("/ws", base);
  url.protocol = base.protocol === "https:" ? "wss:" : "ws:";
  url.search = new URLSearchParams({ matchId: "demo", since: String(since) }).toString();
  return new WebSocket(url, { handshakeTimeout: 10_000 });
}

function receiveBalls(since: number, count: number): Promise<Ball[]> {
  return new Promise((resolve, reject) => {
    const socket = deliveryStream(since);
    const balls: Ball[] = [];
    const timer = setTimeout(
      () => finish(new Error(`Timed out waiting for balls after ${since}`)),
      15_000,
    );

    function finish(error?: Error) {
      clearTimeout(timer);
      socket.off("message", receive);
      if (socket.readyState < WebSocket.CLOSING) socket.terminate();
      if (error) reject(error);
      else resolve(balls);
    }

    function receive(data: WebSocket.RawData) {
      try {
        const frame = JSON.parse(data.toString());
        expect(typeof frame.type).toBe("string");
        if (frame.type !== "ball") return;
        expect(frame.matchId).toBe("demo");
        expect(frame.seq).toBe(since + balls.length + 1);
        balls.push(frame);
        if (balls.length === count) finish();
      } catch (error) {
        finish(error instanceof Error ? error : new Error(String(error)));
      }
    }

    socket.on("message", receive);
    socket.on("error", finish);
    socket.once("close", () => finish(new Error(`WebSocket closed while reading after ${since}`)));
  });
}

beforeAll(async () => {
  const signup = await request("/api/auth/signup", 201, { email, password, name });
  expect(signup).toMatchObject({
    token: expect.stringMatching(/\S/),
    user: { id: expect.stringMatching(/\S/), email, name, role: "fan" },
  });
  const login = await request("/api/auth/login", 200, { email, password });
  expect(login).toMatchObject({ token: expect.stringMatching(/\S/), user: signup.user });
  token = login.token;
});

it("serves health and lists the demo match", async () => {
  expect(await request("/api/health", 200)).toEqual({ status: "ok" });
  const { matches } = await request("/api/matches", 200);
  expect(matches).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: "demo",
        scoreboard: expect.objectContaining({
          runs: expect.any(Number),
          wickets: expect.any(Number),
          overs: expect.stringMatching(/^\d+\.[0-5]$/),
          runRate: expect.any(Number),
        }),
      }),
    ]),
  );
});

it("replays ordered WebSocket deliveries and returns the same balls via HTTP since", async () => {
  const snapshot = await request(`${match}/balls?since=0`, 200);
  const since = Math.max(0, (snapshot.balls.at(-1)?.seq ?? 0) - 2);
  const first = await receiveBalls(since, 3);
  const next = await receiveBalls(first[0]!.seq, 3);
  expect(next.slice(0, 2)).toEqual(first.slice(1));
  const history = await request(`${match}/balls?since=${since}`, 200);
  const all = [first[0]!, ...next];
  expect(history.balls.length).toBeGreaterThanOrEqual(all.length);
  expect(history.balls.map((ball: Ball) => ball.seq)).toEqual(
    Array.from({ length: history.balls.length }, (_, index) => since + index + 1),
  );
  for (const [index, ball] of all.entries()) expect(history.balls[index]).toMatchObject(ball);
});

it("accepts a next-over pick and serves the leaderboard", async () => {
  const { balls } = await request(`${match}/balls?since=0`, 200);
  let since = Math.max(0, (balls.at(-1)?.seq ?? 0) - 1);
  const deadline = Date.now() + 35_000;
  while (Date.now() < deadline) {
    const [ball] = await receiveBalls(since, 1);
    since = ball!.seq;
    if (ball!.over === 20) continue;
    const pick = { innings: ball!.innings, over: ball!.over + 1, bucket: "6-10" };
    const response = await send(`${match}/predictions`, pick, token);
    if (response.status === 409 || response.status === 422) {
      const { error } = await response.json();
      if (error.code === "LOCKED" || error.code === "INELIGIBLE") continue;
    }
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ prediction: pick });
    expect(await request(`${match}/leaderboard`, 200)).toMatchObject({
      leaderboard: expect.any(Array),
    });
    return;
  }
  throw new Error("No eligible next-over prediction window before the deadline");
});

it("accepts fan chat and answers an authenticated question", async () => {
  const text = "Great timing on that shot!";
  expect(await request(`${match}/chat`, 201, { text }, token)).toMatchObject({
    message: { matchId: "demo", text, user: { name } },
  });
  expect(
    await request(`${match}/ask`, 200, { question: "Who is the top scorer?" }, token),
  ).toMatchObject({ answer: expect.stringMatching(/\S/) });
});

it("requires an administrator to step the simulator", async () => {
  const path = `${match}/simulate`;
  const step = { action: "step" };
  await request(path, 401, step);
  await request(path, 403, step, token);

  const adminEmail = process.env.CONTRACT_ADMIN_EMAIL;
  const adminPassword = process.env.CONTRACT_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword)
    throw new Error("Set CONTRACT_ADMIN_EMAIL and CONTRACT_ADMIN_PASSWORD for the admin check");
  const admin = await request("/api/auth/login", 200, {
    email: adminEmail,
    password: adminPassword,
  });
  expect(admin).toMatchObject({ token: expect.stringMatching(/\S/), user: { role: "admin" } });
  expect(await request(path, 200, step, admin.token)).toMatchObject({
    ok: true,
    action: "step",
    ball: { matchId: "demo", type: "ball", seq: expect.any(Number) },
  });
});
