import { askRoutes } from "./modules/ask/routes";
import { commentaryWorker } from "./modules/commentary/worker";
import type { LlmClient } from "./modules/llm/client";
import { groqClient } from "./modules/llm/groq";
import { memoryLimiter } from "./modules/ratelimit/limiter";
import { redisRateLimitStore } from "./modules/ratelimit/redisStore";
import { chatRoutes } from "./modules/chat/routes";
import { settle, startScorer } from "./modules/predictions/scorer";
import { leaderboard } from "./modules/predictions/leaderboard";
import { predictionRoutes } from "./modules/predictions/routes";
import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import type { PoolClient } from "pg";
import type { Config } from "./config";
import type { Pool } from "./db/pool";
import { localBus, type MatchBus } from "./events/bus";
import { redisBus } from "./events/redisBus";
import { startElection } from "./leader";
import { authRoutes } from "./modules/auth/routes";
import { matchRoutes } from "./modules/matches/routes";
import { attachWebSocket } from "./modules/realtime/server";
import { createRunner } from "./modules/simulator/runner";
import { simulateRoutes, simulatorUnavailable } from "./modules/simulator/routes";
import { summaryRoutes } from "./modules/summary/routes";
import { summaryWorker } from "./modules/summary/worker";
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
  const app = Fastify({ trustProxy: config.trustProxy, ...options });
  registerErrorHandler(app);
  registerHttpSecurity(app, config);
  registerAuth(app, config);
  app.register(healthRoutes, { prefix: "/api" });
  app.register(authRoutes, { prefix: "/api/auth", db, now });
  app.register(userRoutes, { prefix: "/api", db });
  app.register(matchRoutes, { prefix: "/api", db });
  app.register(summaryRoutes, { prefix: "/api", db });
  app.register(predictionRoutes, { prefix: "/api", db });
  const redis =
    config.redisUrl &&
    redisBus(config.redisUrl, config.nodeEnv, (error) =>
      app.log.error(error, "Redis match event bus"),
    );
  let lease: { session: PoolClient; signal: AbortSignal } | undefined;
  const activeSession = () => (lease?.signal.aborted === false ? lease.session : undefined);
  const available = () => !redis || !!activeSession();
  const runner = createRunner(
    db,
    config.simBallIntervalMs,
    undefined,
    "demo",
    (error) => app.log.error(error),
    redis
      ? () => {
          const session = activeSession();
          if (!session) throw simulatorUnavailable();
          return session;
        }
      : undefined,
  );
  const events: MatchBus = redis || localBus();
  const hub = attachWebSocket(app, db, config.corsOrigins, events, () => !redis || redis.ready);
  // Local workers observe committed balls even when the realtime transport is unavailable.
  const stopRelay = runner.bus.subscribe(events.publish);
  if (redis) {
    app.addHook("onReady", () => redis.start(() => hub.disconnect()));
    app.addHook("onClose", () => redis.close());
  }
  const client =
    llm ??
    (config.groqApiKey && config.groqModel
      ? groqClient(config.groqApiKey, config.groqModel)
      : undefined);
  const limiter = (scope: "ask" | "chat", limits: Config["chatRateLimit"]) =>
    redis
      ? redisRateLimitStore(redis.commands, `${config.nodeEnv}:${scope}`, limits)
      : memoryLimiter(limits, now);
  app.register(askRoutes, {
    prefix: "/api",
    db,
    llm: client,
    limiter: limiter("ask", config.askRateLimit),
  });
  app.register(chatRoutes, {
    prefix: "/api",
    db,
    publish: events.publish,
    llm: client,
    limiter: limiter("chat", config.chatRateLimit),
  });
  function createJobs(signal?: AbortSignal) {
    const summary = summaryWorker(
      db,
      runner.id,
      runner.bus,
      events.publish,
      client,
      (error) => app.log.error(error),
      signal,
    );
    const commentary = commentaryWorker(
      db,
      runner.id,
      runner.bus,
      events.publish,
      client,
      (error) => app.log.error(error),
      undefined,
      signal,
    );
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
        if (!signal?.aborted) events.publish({ type: "leaderboard", matchId, top });
      },
      (error) => app.log.error(error),
      signal,
    );
    return {
      async recover() {
        await settle(db);
        await commentary.recover();
        summary.recover();
      },
      async stop() {
        await runner.stop();
        await Promise.all([stopScorer(), commentary.stop(), summary.stop()]);
      },
    };
  }
  const localJobs = redis ? undefined : createJobs();
  let stopElection: (() => Promise<void>) | undefined;
  app.addHook("preClose", async () => {
    await stopElection?.();
    await localJobs?.stop();
    stopRelay();
  });
  app.addHook("onListen", async () => {
    if (localJobs) {
      await localJobs.recover();
      runner.start();
      return;
    }
    stopElection = startElection(
      db,
      async (session, signal) => {
        const jobs = createJobs(signal);
        try {
          await jobs.recover();
          if (!signal.aborted) {
            lease = { session, signal };
            runner.start();
          }
        } catch (error) {
          await jobs.stop();
          throw error;
        }
        return async () => {
          lease = undefined;
          await jobs.stop();
        };
      },
      (error) => app.log.error(error, "Simulator leadership"),
    );
  });
  app.get("/api/health/leader", async (_req, reply) =>
    reply.code(available() ? 200 : 503).send({ leader: available() }),
  );
  app.register(simulateRoutes, { prefix: "/api", db, runner, available });
  return app;
}
