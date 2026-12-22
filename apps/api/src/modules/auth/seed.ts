import type { Pool } from "../../db/pool";
import { createUser, findUserByEmail } from "../users/repo";
import { hashPassword } from "./service";

export type SeedResult = "created" | "exists" | "email-taken";

/**
 * Creates the admin if the email is free. An existing account is never changed: promoting one
 * would hand admin to whoever registered the address first.
 */
export async function seedAdmin(pool: Pool, email: string, password: string): Promise<SeedResult> {
  const created = await createUser(pool, {
    email,
    name: "Admin",
    passwordHash: await hashPassword(password),
    role: "admin",
  });
  if (created) return "created";
  const existing = await findUserByEmail(pool, email);
  return existing?.role === "admin" ? "exists" : "email-taken";
}
