import type { Ball } from "@krikbuzz/shared";
import { completeWithin, type LlmClient } from "../llm/client";

export async function describeBall(ball: Ball, llm?: LlmClient, timeoutMs = 1500) {
  const { bowler, batter, totalRuns, extrasType, wicket } = ball;
  const runs = totalRuns === 0 ? "dot ball" : totalRuns === 1 ? "1 run" : totalRuns + " runs";
  const result = [wicket?.kind, extrasType, wicket && totalRuns === 0 ? "no runs" : runs]
    .filter(Boolean)
    .join(", ");
  const text = `${bowler.name} to ${batter.name}: ${result}.`;
  const fallback = { text, source: "template" as const };
  if (!llm) return fallback;
  // Permit stylistic variation but require every factual fragment to come from this delivery.
  const openings = [`${bowler.name} to ${batter.name}`, `${batter.name} faces ${bowler.name}`];
  const endings = [result, result.charAt(0).toUpperCase() + result.slice(1)];
  try {
    const line = await completeWithin(llm, {
      system:
        'Write one cricket commentary line from the supplied delivery only. Combine an exact opening, " — " or ": ", an exact ending and a final "." or "!". No other text.',
      user: JSON.stringify({ ball, openings, endings }),
      timeoutMs,
    });
    const valid = openings.some((a) =>
      endings.some((b) =>
        [": ", " — "].some((sep) => line === a + sep + b + "." || line === a + sep + b + "!"),
      ),
    );
    if (valid) return { text: line, source: "llm" as const };
  } catch {
    // A missing or late completion uses the same verified delivery.
  }
  return fallback;
}
