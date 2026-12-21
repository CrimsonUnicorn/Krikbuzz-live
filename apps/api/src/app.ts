import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import { registerErrorHandler } from "./plugins/errors";
import { healthRoutes } from "./routes/health";

export function buildApp(options: FastifyServerOptions = {}): FastifyInstance {
  const app = Fastify(options);
  registerErrorHandler(app);
  app.register(healthRoutes, { prefix: "/api" });
  return app;
}
