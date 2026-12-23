CREATE TABLE balls (
  match_id text REFERENCES matches,
  seq integer CHECK (seq > 0),
  cycle integer NOT NULL CHECK (cycle > 0),
  innings integer NOT NULL CHECK (innings IN (1,2)),
  "over" integer NOT NULL CHECK ("over" BETWEEN 1 AND 20),
  delivery_in_over integer NOT NULL CHECK (delivery_in_over > 0),
  legal_balls_in_over integer NOT NULL CHECK (legal_balls_in_over BETWEEN 0 AND 6),
  is_legal boolean NOT NULL,
  batter_id integer NOT NULL REFERENCES players,
  bowler_id integer NOT NULL REFERENCES players,
  runs_bat integer NOT NULL CHECK (runs_bat >= 0),
  extras_type text,
  extras_runs integer NOT NULL CHECK (extras_runs >= 0),
  wicket_kind text,
  player_out_id integer REFERENCES players,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (match_id,seq),
  CHECK ((wicket_kind IS NULL) = (player_out_id IS NULL)),
  CHECK (is_legal = (coalesce(extras_type,'') NOT IN ('wide','no-ball','no-ball-bye','no-ball-leg-bye')))
);
CREATE INDEX balls_cycle ON balls (match_id,cycle,seq);
