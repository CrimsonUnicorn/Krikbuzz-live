import { EventEmitter } from "node:events";
import type { Ball } from "@krikbuzz/shared";

export interface BallBus {
  publish(ball: Ball): void;
  subscribe(handler: (ball: Ball) => void): () => void;
}
export function localBus(): BallBus {
  const events = new EventEmitter();
  return {
    publish(ball) {
      events.emit("ball", ball);
    },
    subscribe(handler) {
      events.on("ball", handler);
      return () => events.off("ball", handler);
    },
  };
}
