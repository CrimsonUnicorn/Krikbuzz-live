import { parseArgs } from "node:util";
import { URL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { randomInt } from "node:crypto";
import WebSocket from "ws";

const { values } = parseArgs({
  options: {
    url: { type: "string", default: "ws://localhost:4000" },
    clients: { type: "string", default: "50" },
    "expected-backends": { type: "string" },
  },
});
const count = Number(values.clients);
if (!Number.isSafeInteger(count) || count < 2) throw new Error("Use at least two clients");
const expectedBackends = Number(values["expected-backends"] ?? 0);
if (
  values["expected-backends"] &&
  (!Number.isSafeInteger(expectedBackends) || expectedBackends < 1)
)
  throw new Error("Expected a positive backend count");
const endpoint = new URL("/ws", values.url);
if (!["ws:", "wss:"].includes(endpoint.protocol)) throw new Error("Expected ws:// or wss://");
const history = new URL("/api/matches/demo/balls?since=0", endpoint);
history.protocol = endpoint.protocol === "ws:" ? "http:" : "https:";
const response = await globalThis.fetch(history, { signal: globalThis.AbortSignal.timeout(30000) });
if (!response.ok) throw new Error("Cannot read demo history: " + response.status);
const initial = (await response.json()).balls.at(-1)?.seq ?? 0;
const clients = Array.from({ length: count }, (_, id) => ({
  id,
  last: initial,
  socket: null,
  backend: undefined,
  arrivals: new Map(),
}));
let failure;
function connect(client) {
  const ws = new WebSocket(endpoint + "?matchId=demo&since=" + client.last);
  client.socket = ws;
  ws.on("upgrade", (response) => {
    client.backend = response.headers["x-krikbuzz-backend"];
  });
  ws.on("error", (error) => {
    failure ??= error;
  });
  ws.on("close", () => {
    if (client.socket === ws) failure ??= new Error("Unexpected disconnect: " + client.id);
  });
  ws.on("message", (data, binary) => {
    const at = Date.now();
    if (client.socket !== ws) return;
    try {
      if (binary) throw new Error("Expected JSON text");
      const frame = JSON.parse(data.toString());
      if (frame.type !== "ball") {
        if (!frame.type || "seq" in frame) throw new Error("Invalid auxiliary event");
        return;
      }
      if (frame.matchId !== "demo" || frame.seq !== client.last + 1)
        throw new Error(
          "Client " + client.id + " expected " + (client.last + 1) + ", got " + frame.seq,
        );
      const created = Date.parse(frame.createdAt);
      if (!Number.isFinite(created)) throw new Error("Invalid timestamp");
      client.last = frame.seq;
      client.arrivals.set(frame.seq, { at, latency: at - created });
    } catch (error) {
      failure ??= error;
    }
  });
}
function disconnect(client) {
  const ws = client.socket;
  client.socket = null;
  ws?.terminate();
}
async function waitFor(group, seq) {
  const deadline = Date.now() + 30000;
  while (group.some((c) => c.last < seq)) {
    if (failure) throw failure;
    if (Date.now() > deadline) throw new Error("Timed out waiting for seq " + seq);
    await sleep(10);
  }
  if (failure) throw failure;
}
const latencies = [];
const spreads = [];
function measure(group, from, to) {
  for (let seq = from; seq <= to; seq++) {
    const times = group.map((c) => c.arrivals.get(seq));
    latencies.push(...times.map((t) => t.latency));
    const arrivals = times.map((t) => t.at);
    spreads.push(Math.max(...arrivals) - Math.min(...arrivals));
  }
}
try {
  clients.forEach(connect);
  // One warm-up ball synchronizes clients even if the match advanced during setup.
  await waitFor(clients, initial + 1);
  const backends = new Map();
  if (expectedBackends) {
    for (const { backend } of clients) {
      if (!backend) throw new Error("Missing X-Krikbuzz-Backend on the WebSocket upgrade");
      backends.set(backend, (backends.get(backend) ?? 0) + 1);
    }
    if (backends.size !== expectedBackends)
      throw new Error("Unexpected client distribution: " + JSON.stringify([...backends]));
  }
  const start = Math.max(...clients.map((c) => c.last)) + 1;
  const end = start + 4;
  await waitFor(clients, end);
  measure(clients, start, end);
  const online = [...clients];
  const dropped = [];
  for (let i = 0; i < Math.ceil(count / 10); i++) {
    const [client] = online.splice(randomInt(online.length), 1);
    disconnect(client);
    dropped.push(client);
  }
  const missedThrough = Math.max(...clients.map((c) => c.last)) + 2;
  await waitFor(online, missedThrough);
  dropped.forEach(connect);
  await waitFor(clients, missedThrough);
  const caughtUp = Math.max(...clients.map((c) => c.last));
  await waitFor(clients, caughtUp + 2);
  measure(online, end + 1, caughtUp);
  measure(clients, caughtUp + 1, caughtUp + 2);
  latencies.sort((a, b) => a - b);
  const percentile = (p) => latencies[Math.ceil(p * latencies.length) - 1];
  console.log({
    clients: count,
    ...(expectedBackends && { backendClients: Object.fromEntries(backends) }),
    liveSamples: latencies.length,
    reconnected: dropped.length,
    through: caughtUp + 2,
    p50Ms: percentile(0.5),
    p99Ms: percentile(0.99),
    p100Ms: percentile(1),
    maxSpreadMs: Math.max(...spreads),
  });
  if (latencies[0] < 0) throw new Error("Negative latency. Check clock synchronization.");
  if (percentile(1) >= 1000) throw new Error("Live latency reached 1000 ms");
} finally {
  clients.forEach(disconnect);
}
