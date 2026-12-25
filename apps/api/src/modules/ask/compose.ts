import type { Facts } from "./stats";

export const refusal = "I can’t answer that from the recorded deliveries for this match.";
const units = {
  topScorer: "run",
  topWicketTaker: "wicket",
  mostSixes: "six",
  mostFours: "four",
};
function count(n: number, unit: string) {
  return (
    n +
    " " +
    (n === 1 ? unit : unit === "boundary" ? "boundaries" : unit === "six" ? "sixes" : unit + "s")
  );
}
function render(f: Facts): string {
  switch (f.intent) {
    case "score":
      return `Innings ${f.innings}: ${f.runs}/${f.wickets} after ${f.overs} overs.`;
    case "runRate":
      return `Innings ${f.innings}: ${f.runRate} runs per over.`;
    case "boundaries":
      return `${count(f.total, "boundary")} (${count(f.fours, "four")} and ${count(f.sixes, "six")}).`;
    case "lastWicket":
      return `${f.player} was out (${f.kind}) in over ${f.over} of innings ${f.innings}.`;
    case "overSummary":
      return `Innings ${f.innings}, over ${f.over}: ${count(f.runs, "run")} and ${count(f.wickets, "wicket")} from ${f.legalBalls} legal ${f.legalBalls === 1 ? "delivery" : "deliveries"}.`;
    default:
      return `${f.names.join(", ")} ${f.names.length === 1 ? "leads" : "are tied"} with ${count(f.value, units[f.intent])}.`;
  }
}
export function verifiedNumbers(answer: string, facts: Record<string, unknown>) {
  const values = new Set(
    Object.values(facts)
      .filter((v) => typeof v === "number" || typeof v === "string")
      .map(String),
  );
  return (answer.match(/-?\d+(?:\.\d+)?/g) ?? []).every((n) => values.has(n));
}
export function compose(facts: Facts | null) {
  if (!facts) return refusal;
  const answer = render(facts);
  return verifiedNumbers(answer, facts) ? answer : refusal;
}
