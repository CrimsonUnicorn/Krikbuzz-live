"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import { computeScoreboard } from "@krikbuzz/shared";
import { useMatchFeed } from "../../../lib/useMatchFeed";
import { Scoreboard, Players } from "../../../components/Scoreboard";
import { BallFeed, Over, OverChart } from "../../../components/BallFeed";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <MatchCentre key={id} id={id} />;
}
function MatchCentre({ id }: { id: string }) {
  const { balls, match, status, error, retry } = useMatchFeed(id);
  const [panel, select] = useState("feed");
  const score = computeScoreboard(balls);
  const innings = balls.filter((b) => b.innings === score.innings);
  return (
    <main className="wrap centre">
      <div className="heading">
        <h1>Match centre</h1>
        <span role="status" className={"live " + (status === "live" ? "connected" : status)}>
          {status}
        </span>
      </div>
      {status === "loading" ? (
        <div className="skeleton" aria-label="Loading match" />
      ) : error ? (
        <div role="alert" className="panel notice">
          {error} <button onClick={retry}>Retry</button>
        </div>
      ) : !match ? (
        <p>Waiting for a connection…</p>
      ) : (
        <>
          <Scoreboard score={score} balls={balls} title={match.title} />
          <Over balls={innings} />
          <div role="group" aria-label="Match view" className="switch">
            <button aria-pressed={panel === "feed"} onClick={() => select("feed")}>
              Ball by ball
            </button>
            <button aria-pressed={panel === "stats"} onClick={() => select("stats")}>
              Scorecard
            </button>
          </div>
          <div className="columns" data-panel={panel}>
            <aside>
              <Players score={score} balls={innings} />
              {!!innings.length && <OverChart balls={innings} />}
            </aside>
            <BallFeed balls={innings} />
          </div>
        </>
      )}
    </main>
  );
}
