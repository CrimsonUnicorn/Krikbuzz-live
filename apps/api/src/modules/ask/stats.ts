import { computeScoreboard, type Ball } from "@krikbuzz/shared";
import type { Pool } from "../../db/pool";
import { HttpError } from "../../plugins/errors";
import { listSince } from "../balls/repo";

export const intents = [
  "score",
  "runRate",
  "topScorer",
  "topWicketTaker",
  "mostSixes",
  "mostFours",
  "boundaries",
  "lastWicket",
  "overSummary",
] as const;
export type Intent = (typeof intents)[number];
export interface Query {
  intent: Intent;
  lastCompleted?: boolean;
  params: { innings?: number; over?: number };
}

export async function stats(db: Pool, id: string, { intent, params, lastCompleted }: Query) {
  const state = (
    await db.query<{ cycle: number; last_seq: number }>(
      "SELECT cycle,last_seq FROM match_state WHERE match_id=$1",
      [id],
    )
  ).rows[0];
  if (!state) throw new HttpError(404, "NOT_FOUND", "Unknown match");
  const { cycle, last_seq } = state;
  const all = await listSince(db, id, 0, undefined, cycle, last_seq);
  const innings =
    params.innings ??
    (["score", "runRate", "overSummary"].includes(intent) ? all.at(-1)?.innings : undefined);
  const balls = innings === undefined ? all : all.filter((b) => b.innings === innings);
  const last = balls.at(-1);
  if (!last) return null;
  const scope = { cycle, innings };
  switch (intent) {
    case "score":
    case "runRate": {
      const { runs, wickets, overs, runRate, legalBalls } = computeScoreboard(balls);
      if (intent === "runRate" && !legalBalls) return null;
      return { ...scope, intent, runs, wickets, overs, runRate };
    }
    case "boundaries": {
      const fours = balls.filter((b) => b.runsBat === 4).length;
      const sixes = balls.filter((b) => b.runsBat === 6).length;
      return { ...scope, intent, fours, sixes, total: fours + sixes };
    }
    case "lastWicket": {
      const b = balls
        .slice()
        .reverse()
        .find((b) => b.wicket);
      if (!b?.wicket) return null;
      const player = (
        await db.query<{ name: string }>("SELECT name FROM players WHERE id=$1", [
          b.wicket.playerOutId,
        ])
      ).rows[0];
      if (!player) return null;
      return {
        ...scope,
        intent,
        innings: b.innings,
        over: b.over,
        player: player.name,
        kind: b.wicket.kind,
      };
    }
    case "overSummary": {
      const over = lastCompleted
        ? last.over - Number(last.legalBallsInOver !== 6)
        : (params.over ?? last.over);
      const deliveries = balls.filter((b) => b.over === over);
      if (!deliveries.length) return null;
      const { runs, wickets, legalBalls } = computeScoreboard(deliveries);
      return { ...scope, intent, over, runs, wickets, legalBalls };
    }
    default: {
      const leaders = rankDeliveries(balls, intent);
      return leaders ? { ...scope, intent, ...leaders } : null;
    }
  }
}

export function rankDeliveries(
  balls: Ball[],
  intent: "topScorer" | "topWicketTaker" | "mostSixes" | "mostFours",
) {
  const totals = new Map<number, { name: string; value: number }>();
  for (const b of balls) {
    const player = intent === "topWicketTaker" ? b.bowler : b.batter;
    const entry = totals.get(player.id) ?? { name: player.name, value: 0 };
    switch (intent) {
      case "topScorer":
        entry.value += b.runsBat;
        break;
      case "topWicketTaker":
        entry.value += Number(!!b.wicket && b.wicket.kind !== "run-out");
        break;
      case "mostSixes":
        entry.value += Number(b.runsBat === 6);
        break;
      case "mostFours":
        entry.value += Number(b.runsBat === 4);
        break;
    }
    totals.set(player.id, entry);
  }
  const entries = [...totals.values()];
  const value = Math.max(...entries.map((e) => e.value));
  if (!value && intent !== "topScorer") return null;
  return { value, names: entries.filter((e) => e.value === value).map((e) => e.name) };
}

export type Facts = NonNullable<Awaited<ReturnType<typeof stats>>>;
