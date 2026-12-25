CREATE TABLE innings_summaries (
  match_id text REFERENCES matches,
  cycle integer CHECK (cycle > 0),
  innings integer CHECK (innings IN (1,2)),
  highlights jsonb NOT NULL CHECK (
    jsonb_typeof(highlights) = 'array' AND jsonb_array_length(highlights) = 3
    AND jsonb_typeof(highlights->0) = 'string'
    AND jsonb_typeof(highlights->1) = 'string'
    AND jsonb_typeof(highlights->2) = 'string'
  ),
  PRIMARY KEY (match_id,cycle,innings)
);
