import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createUser, findUserByEmail, findUserById } from "../src/modules/users/repo";
import { createTestDatabase, type TestDatabase } from "./helpers/db";

describe("users repository", () => {
  let db: TestDatabase;

  beforeAll(async () => {
    db = await createTestDatabase();
  });

  afterAll(async () => {
    await db.close();
  });

  it("creates a fan by default with a lower-cased email", async () => {
    const user = await createUser(db.pool, {
      email: "  Asha@Example.com ",
      name: "Asha",
      passwordHash: "hash",
    });
    expect(user).toMatchObject({ email: "asha@example.com", name: "Asha", role: "fan" });
    expect(await findUserById(db.pool, user!.id)).toEqual(user);
    expect(await findUserByEmail(db.pool, "ASHA@example.COM")).toEqual(user);
  });

  it("returns null for unknown users", async () => {
    expect(await findUserByEmail(db.pool, "nobody@example.com")).toBeNull();
    expect(await findUserById(db.pool, "00000000-0000-0000-0000-000000000000")).toBeNull();
  });

  it("rejects a duplicate email regardless of case", async () => {
    await createUser(db.pool, { email: "dup@example.com", name: "A", passwordHash: "h" });
    expect(
      await createUser(db.pool, { email: "DUP@example.com", name: "B", passwordHash: "h" }),
    ).toBeNull();
    await expect(
      db.pool.query(
        "INSERT INTO users (email, name, password_hash) VALUES ('Dup@Example.com', 'C', 'h')",
      ),
    ).rejects.toThrow(/users_email_lower_key/);
  });

  it("enforces the role constraint", async () => {
    await expect(
      db.pool.query(
        "INSERT INTO users (email, name, password_hash, role) VALUES ('r@example.com', 'R', 'h', 'owner')",
      ),
    ).rejects.toThrow(/check constraint/);
  });
});
