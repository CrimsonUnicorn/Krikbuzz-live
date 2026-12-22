import type { Pool } from "../../db/pool";

export type Role = "fan" | "admin";

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
}

export interface NewUser {
  email: string;
  name: string;
  passwordHash: string;
  role?: Role;
}

const columns = `id, email, name, password_hash AS "passwordHash", role, created_at AS "createdAt"`;

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Returns null when the email is already registered. */
export async function createUser(pool: Pool, user: NewUser): Promise<User | null> {
  const result = await pool.query<User>(
    `INSERT INTO users (email, name, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT DO NOTHING
     RETURNING ${columns}`,
    [normaliseEmail(user.email), user.name, user.passwordHash, user.role ?? "fan"],
  );
  return result.rows[0] ?? null;
}

export async function findUserByEmail(pool: Pool, email: string): Promise<User | null> {
  const result = await pool.query<User>(`SELECT ${columns} FROM users WHERE lower(email) = $1`, [
    normaliseEmail(email),
  ]);
  return result.rows[0] ?? null;
}

export async function findUserById(pool: Pool, id: string): Promise<User | null> {
  const result = await pool.query<User>(`SELECT ${columns} FROM users WHERE id = $1`, [id]);
  return result.rows[0] ?? null;
}
