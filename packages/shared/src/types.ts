export interface Player {
  id: number;
  name: string;
}
export type Extras = "wide" | "no-ball" | "bye" | "leg-bye" | "no-ball-bye" | "no-ball-leg-bye";
export interface Wicket {
  kind: "bowled" | "caught" | "lbw" | "run-out" | "stumped";
  playerOutId: number;
}
export interface Delivery {
  cycle: number;
  innings: number;
  over: number;
  deliveryInOver: number;
  legalBallsInOver: number;
  isLegal: boolean;
  batter: Player;
  bowler: Player;
  runsBat: number;
  extrasType: Extras | null;
  extrasRuns: number;
  totalRuns: number;
  wicket: Wicket | null;
}
export interface Ball extends Delivery {
  type: "ball";
  matchId: string;
  seq: number;
  createdAt: string;
}
export interface Scoreboard {
  cycle: number;
  innings: number;
  runs: number;
  wickets: number;
  deliveries: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  batters: Record<number, Player & { runs: number; balls: number; out: boolean }>;
  bowlers: Record<number, Player & { runs: number; legalBalls: number; wickets: number }>;
}
