import { it, expect } from "vitest";
import { createTestDatabase } from "./helpers/db";
import { runMigrations } from "../src/db/migrate";
it("seeds two squads once and enforces unique match sequences", async () => {
  const db = await createTestDatabase();
  try {
    expect(await runMigrations(db.pool)).toEqual([]);
    expect((await db.pool.query("SELECT id FROM matches")).rows).toEqual([{ id: "demo" }]);
    expect(
      (await db.pool.query("SELECT count(*)::int AS size FROM players GROUP BY team_id")).rows,
    ).toEqual([{ size: 11 }, { size: 11 }]);
    const insert =
      'INSERT INTO balls (match_id,seq,cycle,innings,"over",delivery_in_over,legal_balls_in_over,is_legal,batter_id,bowler_id,runs_bat,extras_runs) VALUES ($1,1,1,1,1,1,1,true,1,12,0,0)';
    await db.pool.query(insert, ["demo"]);
    await expect(db.pool.query(insert, ["demo"])).rejects.toMatchObject({ code: "23505" });
  } finally {
    await db.close();
  }
});
