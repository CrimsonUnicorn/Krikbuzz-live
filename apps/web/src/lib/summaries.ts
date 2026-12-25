import type { InningsSummary } from "@krikbuzz/shared";

export function summaryKey({ cycle, innings }: InningsSummary) {
  return `${cycle}:${innings}`;
}

export function mergeSummaries(history: InningsSummary[], live: InningsSummary[]) {
  const byInnings = new Map([...history, ...live].map((summary) => [summaryKey(summary), summary]));
  return [...byInnings.values()]
    .sort((a, b) => b.cycle - a.cycle || b.innings - a.innings)
    .slice(0, 2);
}
