import type { InningsSummary } from "@krikbuzz/shared";
import { expect, it } from "vitest";
import { mergeSummaries } from "./summaries";

it("keeps the latest two distinct innings and preserves the live version across history refreshes", () => {
  const first: InningsSummary = { cycle: 1, innings: 1, highlights: ["a", "b", "c"] };
  const second = { ...first, innings: 2 };
  const live: InningsSummary = { cycle: 2, innings: 1, highlights: ["new", "b", "c"] };
  expect(mergeSummaries([first, second, { ...first, cycle: 2 }], [live])).toEqual([live, second]);
});
