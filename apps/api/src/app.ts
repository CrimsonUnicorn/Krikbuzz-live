import { askRoutes } from "./modules/ask/routes";
import { commentaryWorker } from "./modules/commentary/worker";
import type { LlmClient } from "./modules/llm/client";
import { groqClient } from "./modules/llm/groq";
import { memoryLimiter } from "./modules/ratelimit/limiter";
import { chatRoutes } from "./modules/chat/routes";
import { settle, startScorer } from "./modules/predictions/scorer";
import { leaderboard } from "./modules/predictions/leaderboard";
import { predictionRoutes } from "./modules/predictions/routes";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import type { Config } from "./config";
import type { Pool } from "./db/pool";
import { authRoutes } from "./modules/auth/routes";
import { matchRoutes } from "./modules/matches/routes";
import { attachWebSocket } from "./modules/realtime/server";
import { createRunner } from "./modules/simulator/runner";
import { simulateRoutes } from "./modules/simulator/routes";
import { userRoutes } from "./modules/users/routes";
import { registerAuth } from "./plugins/auth";
import { registerHttpSecurity } from "./plugins/cors";
import { registerErrorHandler } from "./plugins/errors";
import { healthRoutes } from "./routes/health";

export interface AppDependencies {
  config: Config;
  db: Pool;
  now?: () => number;
  llm?: LlmClient;
}

export function buildApp(
  { config, db, now, llm }: AppDependencies,
  options: FastifyServerOptions = {},
): FastifyInstance {
  const app = Fastify(options);
  registerErrorHandler(app);
  registerHttpSecurity(app, config);
  registerAuth(app, config);
  app.register(healthRoutes, { prefix: "/api" });
  app.register(authRoutes, { prefix: "/api/auth", db, now });
  app.register(userRoutes, { prefix: "/api", db });
  app.register(matchRoutes, { prefix: "/api", db });
  app.register(predictionRoutes, { prefix: "/api", db });
  const runner = createRunner(db, config.simBallIntervalMs, undefined, "demo", (error) =>
    app.log.error(error),
  );
  const hub = attachWebSocket(app, db, config.corsOrigins, runner.bus);
  const client =
    llm ??
    (config.groqApiKey && config.groqModel
      ? groqClient(config.groqApiKey, config.groqModel)
      : undefined);
  const commentary = commentaryWorker(db, runner.id, runner.bus, hub, client, (error) =>
    app.log.error(error),
  );
  app.register(askRoutes, {
    prefix: "/api",
    db,
    llm: client,
    limiter: memoryLimiter(config.askRateLimit, now),
  });
  app.register(chatRoutes, {
    prefix: "/api",
    db,
    hub,
    llm: client,
    limiter: memoryLimiter(config.chatRateLimit, now),
  });
  const stopScorer = startScorer(
    db,
    runner.bus,
    async (matchId) => {
      const top = (await leaderboard(db, matchId)).map(({ rank, userId, name, points }) => ({
        rank,
        userId,
        name,
        points,
      }));
      hub.broadcast({ type: "leaderboard", matchId, top });
    },
    (error) => app.log.error(error),
  );
  app.addHook("preClose", async () => {
    await runner.stop();
    await stopScorer();
    await commentary.stop();
  });
  app.addHook("onListen", async () => {
    await settle(db);
    runner.start();
    await commentary.recover();
  });
  app.register(simulateRoutes, { prefix: "/api", db, runner });
  return app;
}
