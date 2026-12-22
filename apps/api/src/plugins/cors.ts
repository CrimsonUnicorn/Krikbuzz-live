import fastifyCors from "@fastify/cors";
import type { FastifyInstance } from "fastify";
import type { Config } from "../config";

/** CORS allow-list and security headers. Register before any routes. */
export function registerHttpSecurity(app: FastifyInstance, config: Config): void {
  app.register(fastifyCors, {
    origin: config.corsOrigins,
    methods: ["GET", "POST"],
    allowedHeaders: ["authorization", "content-type"],
    exposedHeaders: ["retry-after"],
  });

  app.addHook("onRequest", async (_request, reply) => {
    reply.headers({
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "no-referrer",
      "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
    });
    if (config.nodeEnv === "production") {
      reply.header("strict-transport-security", "max-age=31536000; includeSubDomains");
    }
  });
}
