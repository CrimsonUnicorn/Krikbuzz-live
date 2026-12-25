import { matchEventSchema, type MatchEvent } from "@krikbuzz/shared";
import { createClient } from "@redis/client";
import { localBus, type MatchBus } from "./bus";

export function redisBus(url: string, environment: string, onError: (error: unknown) => void) {
  const prefix = `krikbuzz:${environment}:match:`;
  const incoming = localBus<MatchEvent>();
  let started = false;
  const publisher = createClient({
    url,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 2000,
      reconnectStrategy: (retries) =>
        !started && retries >= 2 ? false : Math.min(100 * 2 ** retries, 2000),
    },
  });
  const subscriber = publisher.duplicate();
  publisher.on("error", onError);
  subscriber.on("error", onError);

  const bus: MatchBus = {
    publish(event) {
      // Writes are already committed. Never queue stale live events while Redis is offline.
      void publisher.publish(prefix + event.matchId, JSON.stringify(event)).catch(onError);
    },
    subscribe: incoming.subscribe,
  };

  function close() {
    if (subscriber.isOpen) subscriber.destroy();
    if (publisher.isOpen) publisher.destroy();
  }

  return {
    ...bus,
    commands: publisher,
    get ready() {
      return started && subscriber.isReady;
    },
    async start(onUnavailable: () => void) {
      subscriber.on("reconnecting", onUnavailable);
      try {
        await Promise.all([publisher.connect(), subscriber.connect()]);
        await subscriber.pSubscribe(`${prefix}*`, (message, channel) => {
          let decoded: unknown;
          try {
            decoded = JSON.parse(message);
          } catch {
            onError(new Error("Invalid Redis match event JSON"));
            return;
          }
          const event = matchEventSchema.safeParse(decoded);
          if (!event.success || channel !== prefix + event.data.matchId) {
            onError(new Error("Invalid Redis match event or channel"));
            return;
          }
          incoming.publish(event.data);
        });
        started = true;
      } catch (error) {
        close();
        throw error;
      }
    },
    close,
  };
}
