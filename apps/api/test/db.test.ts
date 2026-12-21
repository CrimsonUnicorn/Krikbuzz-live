import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runMigrations } from "../src/db/migrate";
import { createTestDatabase, type TestDatabase } from "./helpers/db";

const fixtures = fileURLToPath(new URL("./fixtures/migrations", import.meta.url));

describe("migration runner", () => {
  let db: TestDatabase;

  beforeAll(async () => {
    db = await createTestDatabase({ migrate: false });
  });

  afterAll(async () => {
    await db.close();
  });

  it("applies pending migrations in filename order and records them", async () => {
    const applied = await runMigrations(db.pool, fixtures);
    expect(applied).toEqual(["001_create_things.sql", "002_add_things_color.sql"]);

    const columns = await db.pool.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'things' ORDER BY ordinal_position",
      [db.schema],
    );
    expect(columns.rows.map((r) => r.column_name)).toEqual(["id", "name", "color"]);

    const recorded = await db.pool.query(
      "SELECT filename FROM schema_migrations ORDER BY filename",
    );
    expect(recorded.rows.map((r) => r.filename)).toEqual(applied);
  });

  it("is repeatable: a second run applies nothing", async () => {
    expect(await runMigrations(db.pool, fixtures)).toEqual([]);
  });

  it("rolls back and reports a failing migration without recording it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "migrations-"));
    writeFileSync(join(dir, "001_ok.sql"), "CREATE TABLE ok_table (id int);");
    writeFileSync(join(dir, "002_bad.sql"), "CREATE TABLE bad_table (id int); SELECT nope();");
    const other = await createTestDatabase({ migrate: false });
    try {
      await expect(runMigrations(other.pool, dir)).rejects.toThrow(/002_bad\.sql/);
      const recorded = await other.pool.query("SELECT filename FROM schema_migrations");
      expect(recorded.rows.map((r) => r.filename)).toEqual(["001_ok.sql"]);
      const bad = await other.pool.query("SELECT to_regclass('bad_table') AS t");
      expect(bad.rows[0].t).toBeNull();
    } finally {
      await other.close();
    }
  });

  it("isolates test schemas from the public schema and cleans up", async () => {
    const t = await createTestDatabase({ migrate: false });
    const schema = t.schema;
    await t.pool.query("CREATE TABLE isolated (id int)");
    const inPublic = await db.pool.query("SELECT to_regclass('public.isolated') AS t");
    expect(inPublic.rows[0].t).toBeNull();
    await t.close();
    const check = await db.pool.query("SELECT 1 FROM pg_namespace WHERE nspname = $1", [schema]);
    expect(check.rowCount).toBe(0);
  });
});
