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
}

export function buildApp(
  { config, db, now }: AppDependencies,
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
  const runner = createRunner(db, config.simBallIntervalMs, undefined, "demo", (error) =>
    app.log.error(error),
  );
  app.addHook("preClose", async () => {
    await runner.stop();
  });
  app.addHook("onListen", async () => {
    runner.start();
  });
  attachWebSocket(app, db, config.corsOrigins, runner.bus);
  app.register(simulateRoutes, { prefix: "/api", db, runner });
  return app;
}
