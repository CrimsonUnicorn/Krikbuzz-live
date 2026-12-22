import fastifyJwt from "@fastify/jwt";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Config } from "../config";
import type { Pool } from "../db/pool";
import { toPublicUser, type PublicUser } from "../modules/auth/service";
import { findUserById, type Role } from "../modules/users/repo";
import { HttpError } from "./errors";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; role: Role };
    user: PublicUser;
  }
}

export function registerAuth(app: FastifyInstance, config: Config): void {
  app.register(fastifyJwt, {
    secret: config.jwtSecret,
    sign: { algorithm: "HS256", expiresIn: config.jwtExpiresIn },
    verify: { algorithms: ["HS256"] },
  });
}

const unauthorized = () => new HttpError(401, "UNAUTHORIZED", "Authentication required");

/**
 * onRequest hook. The user and role are re-read from the database, so a deleted or demoted
 * user loses access before the token expires.
 */
export function authenticate(db: Pool) {
  return async (request: FastifyRequest): Promise<void> => {
    let userId: string;
    try {
      userId = (await request.jwtVerify<{ sub: string }>()).sub;
    } catch {
      throw unauthorized();
    }
    const user = await findUserById(db, userId);
    if (!user) throw unauthorized();
    request.user = toPublicUser(user);
  };
}

/** onRequest hook; must run after authenticate. */
export function requireRole(role: Role) {
  return async (request: FastifyRequest): Promise<void> => {
    if (request.user?.role !== role) {
      throw new HttpError(403, "FORBIDDEN", "You do not have access to this resource");
    }
  };
}
