import { z } from "zod";
import type { Ball } from "./types";

const id = z.string().min(1);
const positive = z.int().positive();
const runs = z.int().nonnegative();
const player = z.strictObject({ id: positive, name: id });
export const ballSchema = z.strictObject({
  type: z.literal("ball"),
  matchId: id,
  seq: positive,
  createdAt: z.iso.datetime(),
  cycle: positive,
  innings: positive,
  over: positive,
  deliveryInOver: positive,
  legalBallsInOver: runs.max(6),
  isLegal: z.boolean(),
  batter: player,
  bowler: player,
  runsBat: runs,
  extrasRuns: runs,
  totalRuns: runs,
  extrasType: z
    .enum(["wide", "no-ball", "bye", "leg-bye", "no-ball-bye", "no-ball-leg-bye"])
    .nullable(),
  wicket: z
    .strictObject({
      kind: z.enum(["bowled", "caught", "lbw", "run-out", "stumped"]),
      playerOutId: positive,
    })
    .nullable(),
}) satisfies z.ZodType<Ball>;

export const inningsSummarySchema = z.strictObject({
  cycle: positive,
  innings: positive,
  highlights: z.tuple([id, id, id]),
});
export type InningsSummary = z.infer<typeof inningsSummarySchema>;

export const matchEventSchema = z.discriminatedUnion("type", [
  ballSchema,
  z.strictObject({
    type: z.literal("commentary"),
    matchId: id,
    ballSeq: positive,
    text: id,
    source: z.enum(["llm", "template"]),
  }),
  z.strictObject({
    type: z.literal("chat"),
    matchId: id,
    id,
    user: z.strictObject({ id, name: id }),
    text: id,
    createdAt: z.iso.datetime(),
  }),
  z.strictObject({
    type: z.literal("leaderboard"),
    matchId: id,
    top: z.array(z.strictObject({ rank: positive, userId: id, name: id, points: runs })),
  }),
  z.strictObject({
    type: z.literal("summary"),
    matchId: id,
    ...inningsSummarySchema.shape,
  }),
]);
export type MatchEvent = z.infer<typeof matchEventSchema>;
