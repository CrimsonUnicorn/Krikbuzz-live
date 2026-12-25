import type { InningsSummary } from "@krikbuzz/shared";
import type { Pool } from "../../db/pool";

type Innings = Pick<InningsSummary, "cycle" | "innings">;

export async function pendingSummaries(db: Pool, matchId: string, cycle?: number) {
  const { rows } = await db.query<Innings>(
    `
    WITH totals AS (
      SELECT cycle, innings, count(*) FILTER (WHERE is_legal) AS legal,
        count(wicket_kind) AS wickets, sum(runs_bat + extras_runs) AS runs
      FROM balls WHERE match_id=$1 AND ($2::int IS NULL OR cycle=$2)
      GROUP BY cycle, innings
    )
    SELECT t.cycle, t.innings FROM totals t
    LEFT JOIN totals first ON first.cycle=t.cycle AND first.innings=1
    WHERE (t.legal >= 120 OR t.wickets >= 10 OR (t.innings=2 AND t.runs > first.runs))
      AND NOT EXISTS (
        SELECT 1 FROM innings_summaries s
        WHERE s.match_id=$1 AND s.cycle=t.cycle AND s.innings=t.innings
      )
    ORDER BY t.cycle, t.innings`,
    [matchId, cycle ?? null],
  );
  return rows;
}

export async function saveSummary(db: Pool, matchId: string, summary: InningsSummary) {
  const result = await db.query(
    `INSERT INTO innings_summaries(match_id,cycle,innings,highlights)
     VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
    [matchId, summary.cycle, summary.innings, JSON.stringify(summary.highlights)],
  );
  return result.rowCount === 1;
}

export async function readSummaries(db: Pool, matchId: string) {
  const { rows } = await db.query<InningsSummary>(
    `SELECT cycle, innings, highlights FROM innings_summaries
     WHERE match_id=$1 ORDER BY cycle DESC, innings DESC`,
    [matchId],
  );
  return rows;
}
