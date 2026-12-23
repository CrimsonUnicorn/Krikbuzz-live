import WebSocket from "ws";
import type { BallBus } from "../../events/bus";
import type { Hub } from "./hub";

export function heartbeat(hub: Hub) {
  for (const room of hub.rooms.values()) {
    for (const client of room) {
      const { socket } = client;
      if (socket.readyState !== WebSocket.OPEN) continue;
      if (!client.alive) {
        socket.terminate();
        continue;
      }
      client.alive = false;
      socket.ping();
    }
  }
}
export function startFanout(hub: Hub, bus: BallBus) {
  const unsubscribe = bus.subscribe((ball) => hub.broadcast(ball));
  const timer = setInterval(() => heartbeat(hub), 30_000);
  timer.unref();
  return () => {
    clearInterval(timer);
    unsubscribe();
  };
}
