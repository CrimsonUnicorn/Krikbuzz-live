import { EventEmitter } from "node:events";
import type { Ball, MatchEvent } from "@krikbuzz/shared";

export interface EventBus<Event> {
  publish(event: Event): void;
  subscribe(handler: (event: Event) => void): () => void;
}
export type BallBus = EventBus<Ball>;
export type MatchBus = EventBus<MatchEvent>;

export function localBus<Event = Ball>(): EventBus<Event> {
  const events = new EventEmitter();
  return {
    publish(event) {
      events.emit("event", event);
    },
    subscribe(handler) {
      events.on("event", handler);
      return () => events.off("event", handler);
    },
  };
}
