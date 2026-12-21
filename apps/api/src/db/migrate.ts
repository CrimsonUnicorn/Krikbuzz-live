import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPool, type Pool } from "./pool";

export const defaultMigrationsDir = fileURLToPath(new URL("../../migrations", import.meta.url));

// Arbitrary constant key so concurrent runners (e.g. two instances starting) serialise.
const MIGRATION_LOCK_KEY = 727_001;

export function listMigrationFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
}

/**
 * Applies pending forward-only .sql migrations in filename order.
 * Each file runs in its own transaction and is recorded in schema_migrations.
 * Returns the filenames applied by this call (empty when up to date).
 */
export async function runMigrations(
  pool: Pool,
  dir: string = defaultMigrationsDir,
): Promise<string[]> {
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK_KEY]);
    try {
      await client.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          filename   text PRIMARY KEY,
          applied_at timestamptz NOT NULL DEFAULT now()
        )`);
      const done = new Set(
        (
          await client.query<{ filename: string }>("SELECT filename FROM schema_migrations")
        ).rows.map((row) => row.filename),
      );
      for (const file of listMigrationFiles(dir)) {
        if (done.has(file)) continue;
        const sql = readFileSync(join(dir, file), "utf8");
        try {
          await client.query("BEGIN");
          await client.query(sql);
          await client.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [file]);
          await client.query("COMMIT");
        } catch (error) {
          await client.query("ROLLBACK");
          throw new Error(`Migration ${file} failed: ${(error as Error).message}`, {
            cause: error,
          });
        }
        applied.push(file);
      }
    } finally {
      await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK_KEY]);
    }
  } finally {
    client.release();
  }
  return applied;
}

async function main(): Promise<void> {
  const envFile = fileURLToPath(new URL("../../../../.env", import.meta.url));
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required to run migrations");
  const pool = createPool(databaseUrl);
  try {
    const applied = await runMigrations(pool);
    console.log(
      applied.length ? `Applied migrations:\n  ${applied.join("\n  ")}` : "Database is up to date",
    );
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
