import type { Pool } from "../../db/pool";
interface Entry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  predictions: number;
  correct: number;
}
export async function leaderboard(db: Pool, id: string) {
  return (
    await db.query<Entry>(
      `
SELECT row_number() OVER (ORDER BY sum(points) DESC,u.id)::int AS rank,
 u.id AS "userId",u.name,sum(points)::int AS points,count(*)::int AS predictions,
 count(*) FILTER (WHERE points=10)::int AS correct
FROM predictions p JOIN users u ON u.id=p.user_id
WHERE match_id=$1 AND scored_at IS NOT NULL
GROUP BY u.id ORDER BY rank LIMIT 100`,
      [id],
    )
  ).rows;
}
