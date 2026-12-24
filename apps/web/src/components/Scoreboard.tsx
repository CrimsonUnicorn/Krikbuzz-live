import { computeScoreboard, type Ball, type Scoreboard as Score } from "@krikbuzz/shared";
import { Crest } from "./Teams";
import { Stadium } from "./Stadium";

export function Scoreboard({
  title,
  balls,
  score,
}: {
  title: string;
  balls: Ball[];
  score: Score;
}) {
  const teams = title.split(" vs ");
  const first =
    score.innings === 2 ? computeScoreboard(balls.filter((b) => b.innings === 1)) : undefined;
  const target = first && first.runs + 1;
  const remaining = 120 - score.legalBalls;
  return (
    <section className="hero" aria-label="Live scoreboard">
      <Stadium />
      <div className="score-content">
        <div className="eyebrow">
          T20 <span>•</span> {score.innings === 1 ? "1st" : "2nd"} innings
        </div>
        {teams.map((team, i) => {
          const active = i + 1 === score.innings;
          const board = active ? score : first;
          return (
            <div key={team} className={"side " + (active ? "batting" : "")}>
              <Crest fox={i === 1} />
              <strong>{team}</strong>
              {board ? (
                <div className="total">
                  <b data-current={active || undefined}>
                    {board.runs}/{board.wickets}
                  </b>{" "}
                  <span>({board.overs} ov)</span>
                </div>
              ) : (
                <span className="waiting">Yet to bat</span>
              )}
            </div>
          );
        })}
        <div className="summary">
          <span>
            CRR <b>{score.runRate.toFixed(2)}</b>
          </span>
          {target !== undefined ? (
            <>
              <span>
                Target <b>{target}</b>
              </span>
              <span>
                {score.runs >= target
                  ? "Target reached"
                  : remaining === 0 || score.wickets === 10
                    ? "Innings complete"
                    : `${target - score.runs} needed off ${remaining}`}
              </span>
            </>
          ) : (
            <span>
              {score.wickets === 10 || remaining === 0 ? "Innings complete" : teams[0] + " batting"}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

function Table({
  title,
  columns,
  rows,
}: {
  title: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  return (
    <table>
      <thead>
        <tr>
          {[title, ...columns].map((label) => (
            <th scope="col" key={label}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length ? (
          rows.map((row) => (
            <tr key={row[0]}>
              {row.map((value, i) =>
                i === 0 ? (
                  <th scope="row" key={i}>
                    {value}
                  </th>
                ) : (
                  <td key={i}>{value}</td>
                ),
              )}
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={columns.length + 1}>Waiting for a delivery</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

export function Players({ score, balls }: { score: Score; balls: Ball[] }) {
  const batter = balls.at(-1)?.batter.id;
  const bowler = score.bowlers[balls.at(-1)?.bowler.id ?? -1];
  const players = Object.values(score.batters)
    .filter((p) => !p.out)
    .sort((a, b) => Number(b.id === batter) - Number(a.id === batter));
  return (
    <section className="panel players">
      <h2>At the crease</h2>
      <Table
        title="Batting"
        columns={["R", "B", "SR"]}
        rows={players.map((p) => [
          p.name,
          p.runs,
          p.balls,
          p.balls ? ((p.runs * 100) / p.balls).toFixed(1) : "–",
        ])}
      />
      <Table
        title="Bowling"
        columns={["O", "R", "W"]}
        rows={
          bowler
            ? [
                [
                  bowler.name,
                  Math.floor(bowler.legalBalls / 6) + "." + (bowler.legalBalls % 6),
                  bowler.runs,
                  bowler.wickets,
                ],
              ]
            : []
        }
      />
    </section>
  );
}
