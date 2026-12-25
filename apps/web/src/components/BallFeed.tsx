import type { Delivery } from "../lib/feedReducer";
import { memo } from "react";
import type { Ball } from "@krikbuzz/shared";

function Result({ ball: b }: { ball: Ball }) {
  const label = b.wicket
    ? "W"
    : b.extrasType === "wide"
      ? "Wd"
      : b.extrasType?.startsWith("no-ball")
        ? "Nb"
        : b.totalRuns;
  return <span className={"chip result-" + label}>{label}</span>;
}
export function Over({ balls }: { balls: Ball[] }) {
  const last = balls.at(-1);
  const current = balls.filter((b) => b.over === last?.over);
  const total = current.reduce((n, b) => n + b.totalRuns, 0);
  return (
    <section className="panel over">
      <h2>This over</h2>
      <div className="chips">
        {current.map((ball) => (
          <Result key={ball.seq} ball={ball} />
        ))}
        {Array.from({ length: 6 - (last?.legalBallsInOver ?? 0) }, (_, i) => (
          <span className="chip future" key={"empty" + i} />
        ))}
      </div>
      <strong>
        {total} {total === 1 ? "run" : "runs"}
      </strong>
    </section>
  );
}

const Row = memo(function Row({ ball: b, commentary }: { ball: Delivery; commentary: boolean }) {
  const label = b.over - 1 + "." + (b.legalBallsInOver + Number(!b.isLegal));
  return (
    <li data-seq={b.seq}>
      <span className="ball-label">{label}</span>
      <Result ball={b} />
      <div>
        <strong>
          {b.bowler.name} to {b.batter.name}
        </strong>
        {commentary && (
          <p data-source={b.commentary?.source}>
            {b.commentary?.text.replace(b.bowler.name + " to " + b.batter.name + ": ", "") ??
              "Commentary pending…"}
          </p>
        )}
      </div>
    </li>
  );
});
export function BallFeed({
  balls,
  commentary = true,
}: {
  balls: Delivery[];
  commentary?: boolean;
}) {
  const groups = new Map<number, Delivery[]>();
  for (const ball of balls.slice(-60).reverse()) {
    const over = groups.get(ball.over) ?? [];
    over.push(ball);
    groups.set(ball.over, over);
  }
  return (
    <section className="panel feed">
      <h2>
        Ball by ball <small>Latest first</small>
      </h2>
      {groups.size ? (
        <>
          {Array.from(groups, ([over, deliveries]) => (
            <div key={over}>
              <h3>Over {over}</h3>
              <ol>
                {deliveries.map((ball) => (
                  <Row key={ball.seq} ball={ball} commentary={commentary} />
                ))}
              </ol>
            </div>
          ))}
        </>
      ) : (
        <p className="notice">Waiting for the first delivery.</p>
      )}
    </section>
  );
}
export function OverChart({ balls }: { balls: Ball[] }) {
  const totals = new Map<number, number>();
  for (const b of balls) totals.set(b.over, (totals.get(b.over) ?? 0) + b.totalRuns);
  const recent = [...totals].slice(-8);
  const max = Math.max(1, ...recent.map(([, n]) => n));
  return (
    <section className="panel chart">
      <h2>Runs per over</h2>
      <ol>
        {recent.map(([over, runs]) => (
          <li key={over} aria-label={`Over ${over}, ${runs} runs`}>
            <strong>{runs}</strong>
            <div style={{ height: Math.max(2, (runs * 76) / max) }} />
            <span>{over}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
