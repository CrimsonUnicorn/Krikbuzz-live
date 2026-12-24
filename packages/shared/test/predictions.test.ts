import { it, expect } from "vitest";
import { bucketForRuns, buckets, scorePrediction } from "../src";
it("includes both ends of each run range", () => {
  expect([0, 5, 6, 10, 11, 36].map(bucketForRuns)).toEqual([
    "0-5",
    "0-5",
    "6-10",
    "6-10",
    "11+",
    "11+",
  ]);
});
it("scores all nine bucket pairs", () => {
  expect(buckets.map((p) => buckets.map((a) => scorePrediction(p, a)))).toEqual([
    [10, 3, 0],
    [3, 10, 3],
    [0, 3, 10],
  ]);
});
