import bcrypt from "bcryptjs";
import type { z } from "zod";
import type { Pool } from "../../db/pool";
import { HttpError } from "../../plugins/errors";
import { createUser, findUserByEmail, normaliseEmail, type User } from "../users/repo";
import type { loginSchema, signupSchema } from "./schemas";

const BCRYPT_COST = 10;

export type PublicUser = Pick<User, "id" | "email" | "name" | "role">;

export function toPublicUser({ id, email, name, role }: User): PublicUser {
  return { id, email, name, role };
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

// Compared against when the email is unknown, so both failures take about as long.
const dummyHash = bcrypt.hashSync("no-such-user-password", BCRYPT_COST);

export async function signup(pool: Pool, input: z.infer<typeof signupSchema>): Promise<PublicUser> {
  const user = await createUser(pool, {
    email: normaliseEmail(input.email),
    name: input.name,
    passwordHash: await hashPassword(input.password),
    role: "fan",
  });
  if (!user) throw new HttpError(409, "EMAIL_TAKEN", "Email is already registered");
  return toPublicUser(user);
}

export async function login(pool: Pool, input: z.infer<typeof loginSchema>): Promise<PublicUser> {
  const user = await findUserByEmail(pool, input.email);
  const matches = await bcrypt.compare(input.password, user?.passwordHash ?? dummyHash);
  if (!user || !matches || bcrypt.truncates(input.password)) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }
  return toPublicUser(user);
}
