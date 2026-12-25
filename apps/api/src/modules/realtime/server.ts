import { startFanout } from "./fanout";
import type { MatchBus } from "../../events/bus";
import type { FastifyInstance } from "fastify";
import { WebSocketServer } from "ws";
import { z } from "zod";
import type { Pool } from "../../db/pool";
import { replay } from "./replay";
import { Hub } from "./hub";

const params = z.object({
  matchId: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .refine((value) => !value.includes("\0")),
  since: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().nonnegative()).default(0),
});

export function attachWebSocket(
  app: FastifyInstance,
  db: Pool,
  origins: string[],
  bus: Pick<MatchBus, "subscribe">,
  feedReady = () => true,
) {
  const hub = new Hub();
  const stopFanout = startFanout(hub, bus);
  const server = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
    perMessageDeflate: false,
  });
  app.server.on("upgrade", (request, socket, head) => {
    const path = request.url ?? "";
    if (path.split("?")[0] !== "/ws") {
      socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
      return;
    }
    const origin = request.headers.origin;
    if (origin !== undefined && !origins.includes(origin)) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    const query = new URL(path, "http://localhost").searchParams;
    server.handleUpgrade(request, socket, head, (ws) => {
      ws.on("error", (error) => app.log.debug(error));
      ws.on("message", () => ws.close(1008, "Read-only feed"));
      const parsed = params.safeParse({
        matchId: query.get("matchId"),
        since: query.get("since") ?? undefined,
      });
      if (
        !parsed.success ||
        query.getAll("matchId").length > 1 ||
        query.getAll("since").length > 1
      ) {
        ws.close(1008, "Invalid matchId or since");
        return;
      }
      const { matchId, since } = parsed.data;
      if (!feedReady()) {
        ws.close(1013, "Feed temporarily unavailable");
        return;
      }
      void replay(db, hub, matchId, ws, since).catch((error) => {
        app.log.error(error);
        ws.close(1011, "Feed unavailable");
      });
    });
  });
  app.addHook("preClose", async () => {
    stopFanout();
    for (const ws of server.clients) ws.terminate();
    server.close();
  });
  return hub;
}
