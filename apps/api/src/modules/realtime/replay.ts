import { ballSchema } from "@krikbuzz/shared";
import WebSocket from "ws";
import type { Pool } from "../../db/pool";
import { getLatestSeq, listSince } from "../balls/repo";
import type { Hub } from "./hub";

export async function replay(db: Pool, hub: Hub, id: string, socket: WebSocket, since: number) {
  // Subscribe before the first database read. The same ball may appear in both sources.
  const client = hub.join(id, socket, since);
  const through = await getLatestSeq(db, id);
  if (through === undefined) {
    socket.close(1008, "Unknown match");
    return;
  }
  while (client.lastSent < through && socket.readyState === WebSocket.OPEN) {
    const batch = await listSince(db, id, client.lastSent, 250, undefined, through);
    if (!batch.length) throw new Error("Missing replay deliveries");
    for (const ball of batch) {
      if (socket.readyState !== WebSocket.OPEN) return;
      hub.send(client, { seq: ball.seq, text: JSON.stringify(ballSchema.parse(ball)) });
    }
  }
  hub.finishReplay(client);
}
