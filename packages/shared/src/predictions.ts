export const buckets = ["0-5", "6-10", "11+"] as const;
export type Bucket = (typeof buckets)[number];

export function bucketForRuns(runs: number): Bucket {
  return runs <= 5 ? "0-5" : runs <= 10 ? "6-10" : "11+";
}

export function scorePrediction(predicted: Bucket, actual: Bucket) {
  const distance = Math.abs(buckets.indexOf(predicted) - buckets.indexOf(actual));
  return distance === 0 ? 10 : distance === 1 ? 3 : 0;
}
