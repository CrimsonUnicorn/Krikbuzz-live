import { randomBytes } from "node:crypto";
import { createPool, type Pool } from "../../src/db/pool";
import { runMigrations } from "../../src/db/migrate";

export interface TestDatabase {
  pool: Pool;
  schema: string;
  close(): Promise<void>;
}

function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Set TEST_DATABASE_URL (or DATABASE_URL) and run `docker compose up -d` before running DB tests",
    );
  }
  return url;
}

/**
 * Creates a uniquely named schema and a pool whose search_path points only at it,
 * so tests never read or write tables in the dev (public) schema.
 * close() drops the schema.
 */
export async function createTestDatabase(
  options: { migrate?: boolean; migrationsDir?: string } = {},
): Promise<TestDatabase> {
  const url = testDatabaseUrl();
  const schema = `test_${randomBytes(6).toString("hex")}`;

  const admin = createPool(url, { max: 1 });
  await admin.query(`CREATE SCHEMA "${schema}"`);
  await admin.end();

  const pool = createPool(url, { options: `-c search_path=${schema}` });
  if (options.migrate !== false) await runMigrations(pool, options.migrationsDir);

  return {
    pool,
    schema,
    async close() {
      await pool.end();
      const cleaner = createPool(url, { max: 1 });
      await cleaner.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await cleaner.end();
    },
  };
}
