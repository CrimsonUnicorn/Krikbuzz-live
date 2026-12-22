import type { FastifyInstance, FastifyReply } from "fastify";
import type { Pool } from "../../db/pool";
import { HttpError, parseInput } from "../../plugins/errors";
import { normaliseEmail } from "../users/repo";
import { createLoginLimiter } from "./loginLimiter";
import { loginSchema, signupSchema } from "./schemas";
import { login, signup, type PublicUser } from "./service";

async function session(reply: FastifyReply, user: PublicUser) {
  const token = await reply.jwtSign({ sub: user.id, role: user.role });
  reply.header("cache-control", "no-store");
  return { token, user };
}

export interface AuthRouteOptions {
  db: Pool;
  now?: () => number;
}

export async function authRoutes(app: FastifyInstance, { db, now }: AuthRouteOptions) {
  const limiter = createLoginLimiter(now);

  app.post("/signup", async (request, reply) => {
    const user = await signup(db, parseInput(signupSchema, request.body));
    reply.status(201);
    return session(reply, user);
  });

  app.post("/login", async (request, reply) => {
    const input = parseInput(loginSchema, request.body);
    const key = `${request.ip} ${normaliseEmail(input.email)}`;
    const waitMs = limiter.acquire(key);
    if (waitMs > 0) {
      throw new HttpError(429, "RATE_LIMITED", "Too many failed logins. Try again later.", {
        "retry-after": String(Math.ceil(waitMs / 1000)),
      });
    }
    const user = await login(db, input);
    limiter.refund(key);
    return session(reply, user);
  });
}
