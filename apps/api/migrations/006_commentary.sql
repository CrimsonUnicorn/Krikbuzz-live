CREATE TABLE ball_commentary (
  match_id text NOT NULL,
  seq integer NOT NULL,
  text text NOT NULL CHECK (length(text) BETWEEN 1 AND 280),
  source text NOT NULL CHECK (source IN ('llm','template')),
  PRIMARY KEY (match_id,seq),
  FOREIGN KEY (match_id,seq) REFERENCES balls(match_id,seq)
);
