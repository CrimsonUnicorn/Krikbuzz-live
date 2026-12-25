import type { Ball, InningsSummary } from "@krikbuzz/shared";
import { inningsSummarySchema } from "@krikbuzz/shared";
import { verifiedNumbers } from "../ask/compose";
import { rankDeliveries } from "../ask/stats";
import { completeWithin, type LlmClient } from "../llm/client";
import { z } from "zod";

const response = z.strictObject({ highlights: inningsSummarySchema.shape.highlights });
type Highlights = InningsSummary["highlights"];

function keyOver(balls: Ball[]) {
  const overs = new Map<number, number>();
  for (const { over, totalRuns } of balls) overs.set(over, (overs.get(over) ?? 0) + totalRuns);
  return [...overs].sort(([a, runsA], [b, runsB]) => runsB - runsA || a - b)[0]!;
}

export async function describeInnings(balls: Ball[], llm?: LlmClient, timeoutMs = 1500) {
  const batter = rankDeliveries(balls, "topScorer")!;
  const bowler = rankDeliveries(balls, "topWicketTaker");
  const [over, runs] = keyOver(balls);
  const batters = batter.names.join(", ");
  const battingRuns = `${batter.value} ${batter.value === 1 ? "run" : "runs"}`;
  const bowlers = bowler?.names.join(", ");
  const wickets = bowler && `${bowler.value} ${bowler.value === 1 ? "wicket" : "wickets"}`;
  const overRuns = `${runs} ${runs === 1 ? "run" : "runs"}`;
  const batting = [
    `Top scorer${batter.names.length === 1 ? "" : "s"}: ${batters} with ${battingRuns}.`,
    `${batters} ${batter.names.length === 1 ? "led the batting" : "tied for the batting lead"} with ${battingRuns}.`,
  ];
  const bowling = bowler
    ? [
        `Leading bowler${bowler.names.length === 1 ? "" : "s"}: ${bowlers} with ${wickets}.`,
        `${bowlers} ${bowler.names.length === 1 ? "led the bowling" : "tied for the bowling lead"} with ${wickets}.`,
      ]
    : [
        "No wickets were credited to a bowler.",
        "The innings ended without a bowler taking a wicket.",
      ];
  const scoring = [
    `Highest-scoring over: over ${over} with ${overRuns}.`,
    `Over ${over} was the first to reach the innings high of ${overRuns}.`,
  ];
  const fallback: Highlights = [batting[0]!, bowling[0]!, scoring[0]!];
  if (!llm) return fallback;
  const options = [batting, bowling, scoring];
  const facts = [{ runs: batter.value }, { wickets: bowler?.value }, { over, runs }];
  try {
    const result = response.parse(
      JSON.parse(
        await completeWithin(llm, {
          system:
            'Return JSON {"highlights":["...","...","..."]}. Choose one exact line from each supplied group in order. Use only those lines. Prefer natural phrasing.',
          user: JSON.stringify(options),
          json: true,
          timeoutMs,
        }),
      ),
    );
    if (
      result.highlights.every(
        (line, index) => options[index]!.includes(line) && verifiedNumbers(line, facts[index]!),
      )
    )
      return result.highlights;
  } catch {
    // Use the same stored facts when a completion is missing, late or invalid.
  }
  return fallback;
}
