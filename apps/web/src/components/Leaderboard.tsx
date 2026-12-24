import { useEffect, useState } from "react";
import type { MatchEvent } from "@krikbuzz/shared";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

type Rankings = Extract<MatchEvent, { type: "leaderboard" }>["top"];
export function Leaderboard({
  path,
  top,
  connection,
}: {
  path: string;
  top?: Rankings;
  connection: number;
}) {
  const { session } = useAuth();
  const [history, setHistory] = useState<Rankings>();
  const [failed, setFailed] = useState(false);
  const [version, retry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    api<{ leaderboard: Rankings }>(path, { signal: ctrl.signal })
      .then(({ leaderboard }) => {
        if (!ctrl.signal.aborted) {
          setHistory(leaderboard);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setFailed(true);
      });
    return () => ctrl.abort();
  }, [path, connection, version]);
  const rows = top ?? history;
  return (
    <section className="panel engage rankings">
      <h2>Leaderboard</h2>
      <p>Top 100 fans by prediction points across all match cycles.</p>
      {!top && failed ? (
        <p role="alert">
          Could not load rankings. <button onClick={() => retry((n) => n + 1)}>Retry</button>
        </p>
      ) : !rows ? (
        <p>Loading rankings…</p>
      ) : !rows.length ? (
        <p>No scored predictions yet.</p>
      ) : (
        <div className="rank-scroll" tabIndex={0} role="region" aria-label="Rankings">
          <table aria-label="Prediction leaderboard">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Fan</th>
                <th scope="col">Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const me = row.userId === session?.user.id;
                return (
                  <tr key={row.userId} className={me ? "me" : undefined}>
                    <td>{row.rank}</td>
                    <th scope="row">
                      {row.name} {me && <small>(you)</small>}
                    </th>
                    <td>{row.points}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
