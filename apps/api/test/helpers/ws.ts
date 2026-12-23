import { localBus } from "../../src/events/bus";
import { matchEventSchema, type MatchEvent } from "@krikbuzz/shared";
import { once } from "node:events";
import Fastify from "fastify";
import WebSocket from "ws";
import { attachWebSocket } from "../../src/modules/realtime/server";
import { createTestDatabase } from "./db";

export async function fixture() {
  const db = await createTestDatabase();
  const app = Fastify();
  const bus = localBus();
  const hub = attachWebSocket(app, db.pool, ["http://localhost:3000"], bus);
  const url = (await app.listen({ host: "127.0.0.1", port: 0 })).replace("http:", "ws:");
  const open = (path = "/ws?matchId=demo", origin?: string, autoPong = true) =>
    new WebSocket(url + path, { origin, autoPong });
  async function close() {
    await app.close();
    await db.close();
  }
  return { open, hub, db, close, bus };
}
export const connected = (socket: WebSocket) => once(socket, "open");

export function collect(socket: WebSocket) {
  const frames: MatchEvent[] = [];
  socket.on("message", (data, binary) => {
    if (binary) throw new Error("Expected JSON text");
    frames.push(matchEventSchema.parse(JSON.parse(data.toString())));
  });
  const sequences = () => frames.flatMap((f) => (f.type === "ball" ? [f.seq] : []));
  return { frames, sequences };
}
