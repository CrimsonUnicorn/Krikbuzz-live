import { matchEventSchema, type MatchEvent } from "@krikbuzz/shared";
import WebSocket from "ws";

const maxBufferedBytes = 1024 * 1024;
interface Frame {
  seq?: number;
  text: string;
}
export interface Client {
  socket: WebSocket;
  lastSent: number;
  pendingBytes: number;
  alive: boolean;
  pending: Frame[] | null;
}

export class Hub {
  readonly metrics = { connections: 0, sent: 0 };
  readonly rooms = new Map<string, Set<Client>>();
  disconnect() {
    for (const room of this.rooms.values()) {
      for (const { socket } of room) socket.close(1013, "Feed temporarily unavailable");
    }
  }
  join(id: string, socket: WebSocket, since: number): Client {
    const room = this.rooms.get(id) ?? new Set<Client>();
    this.rooms.set(id, room);
    const client: Client = { socket, lastSent: since, pending: [], pendingBytes: 0, alive: true };
    room.add(client);
    this.metrics.connections++;
    socket.on("pong", () => {
      client.alive = true;
    });
    socket.once("close", () => {
      room.delete(client);
      this.metrics.connections--;
      if (!room.size) this.rooms.delete(id);
    });
    return client;
  }

  broadcast(event: MatchEvent) {
    const room = this.rooms.get(event.matchId);
    if (!room) return;
    const frame = {
      text: JSON.stringify(matchEventSchema.parse(event)),
      seq: event.type === "ball" ? event.seq : undefined,
    };
    const bytes = Buffer.byteLength(frame.text);
    for (const client of room) {
      if (client.socket.readyState !== WebSocket.OPEN) continue;
      if (client.pending) {
        client.pendingBytes += bytes;
        if (client.pendingBytes > maxBufferedBytes) client.socket.terminate();
        else client.pending.push(frame);
      } else this.send(client, frame);
    }
  }

  send(client: Client, { seq, text }: Frame) {
    const { socket } = client;
    if (socket.readyState !== WebSocket.OPEN) return;
    if (seq !== undefined) {
      if (seq <= client.lastSent) return;
      if (seq !== client.lastSent + 1) {
        socket.close(1011, "Sequence gap, reconnect");
        return;
      }
    }
    if (socket.bufferedAmount > maxBufferedBytes) {
      socket.terminate();
      return;
    }
    socket.send(text);
    this.metrics.sent++;
    if (seq !== undefined) client.lastSent = seq;
  }

  finishReplay(client: Client) {
    // No asynchronous boundary between draining the queue and switching to live.
    for (const frame of client.pending ?? []) this.send(client, frame);
    client.pending = null;
    client.pendingBytes = 0;
  }
}
