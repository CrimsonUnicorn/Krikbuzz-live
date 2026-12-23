CREATE TABLE teams (id integer PRIMARY KEY, name text NOT NULL);
CREATE TABLE players (
  id integer PRIMARY KEY,
  team_id integer NOT NULL REFERENCES teams,
  name text NOT NULL
);
CREATE TABLE matches (
  id text PRIMARY KEY,
  title text NOT NULL,
  status text NOT NULL,
  home_team_id integer NOT NULL REFERENCES teams,
  away_team_id integer NOT NULL REFERENCES teams,
  CHECK (home_team_id <> away_team_id)
);
CREATE TABLE match_state (
  match_id text PRIMARY KEY REFERENCES matches,
  last_seq integer NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  cycle integer NOT NULL DEFAULT 1 CHECK (cycle > 0),
  sim_state jsonb
);

INSERT INTO teams VALUES (1,'Coastal Kites'), (2,'Valley Foxes');
INSERT INTO players
SELECT n, CASE WHEN n <= 11 THEN 1 ELSE 2 END, name
FROM unnest(ARRAY[
  'Ari Das','Jai Suri','Dev Sen','Niko Rao','Sid Rai','Leo Kale',
  'Sam Ray','Adi Roy','Dan Iyer','Anil Gill','Neil Shah',
  'Ravi Lal','Ray Ali','Kabir Dev','Josh Paul','Nim Bose','Max Gill',
  'Jay Kumar','Taj Nair','Raj Seth','Bala Raj','Amir Pal'
]) WITH ORDINALITY AS squad(name,n);
INSERT INTO matches VALUES ('demo','Coastal Kites vs Valley Foxes','live',1,2);
INSERT INTO match_state (match_id) VALUES ('demo');
