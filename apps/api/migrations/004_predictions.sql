CREATE TABLE predictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users,
  match_id text NOT NULL REFERENCES matches,
  cycle integer NOT NULL CHECK (cycle > 0),
  innings integer NOT NULL CHECK (innings IN (1,2)),
  "over" integer NOT NULL CHECK ("over" BETWEEN 2 AND 20),
  bucket text NOT NULL CHECK (bucket IN ('0-5','6-10','11+')),
  points integer CHECK (points IN (0,3,10)),
  scored_at timestamptz,
  voided_at timestamptz,
  CHECK ((points IS NULL) = (scored_at IS NULL)),
  CHECK (voided_at IS NULL OR scored_at IS NULL),
  UNIQUE (user_id,match_id,cycle,innings,"over")
);
CREATE INDEX predictions_pending ON predictions (match_id,cycle,innings,"over")
  WHERE scored_at IS NULL AND voided_at IS NULL;
