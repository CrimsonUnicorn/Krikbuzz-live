"use client";
import { AskPanel } from "../../../components/AskPanel";
import { ChatPanel } from "../../../components/ChatPanel";
import { Leaderboard } from "../../../components/Leaderboard";
import { InningsSummary } from "../../../components/InningsSummary";
import { PredictionPanel } from "../../../components/PredictionPanel";
import { OfflineBanner } from "../../../components/OfflineBanner";
import { useAuth } from "../../../lib/auth";
import { useState } from "react";
import { useParams } from "next/navigation";
import { useMatchFeed } from "../../../lib/useMatchFeed";
import { Scoreboard, Players } from "../../../components/Scoreboard";
import { BallFeed, Over, OverChart } from "../../../components/BallFeed";

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <MatchCentre key={id} id={id} />;
}
function MatchCentre({ id }: { id: string }) {
  const { session } = useAuth();
  const {
    messages,
    merge,
    summaries,
    top,
    connection,
    revision,
    balls,
    score,
    first,
    savedAt,
    match,
    status,
    error,
    retry,
  } = useMatchFeed(id);
  const [panel, select] = useState("feed");
  const offline = status === "offline" || status === "reconnecting";
  const innings = balls.filter((b) => b.innings === score.innings);
  const latest = innings.at(-1);
  const announcement =
    !offline && latest && (latest.wicket || latest.legalBallsInOver === 6)
      ? [
          latest.wicket ? "Wicket!" : "",
          latest.legalBallsInOver === 6 ? "End of over " + latest.over + "." : "",
          score.runs + " runs for " + score.wickets + " wickets.",
        ].join(" ")
      : "";
  const path = "/matches/" + encodeURIComponent(id);
  const ended =
    score.wickets === 10 ||
    score.legalBalls === 120 ||
    (score.innings === 2 && score.runs > (first?.runs ?? 0));
  const views = {
    feed: "Ball by ball",
    stats: "Scorecard",
    predict: "Predict",
    ranks: "Leaderboard",
    chat: "Fan chat",
    ask: "Ask",
  };
  return (
    <main id="main" className="wrap centre">
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      <div className="heading">
        <h1>Match centre</h1>
        <span role="status" className={"live " + (status === "live" ? "connected" : status)}>
          {status}
        </span>
      </div>
      {status === "loading" ? (
        <div className="skeleton" role="status" aria-label="Loading match" />
      ) : error ? (
        <div role="alert" className="panel notice">
          {error} <button onClick={retry}>Retry</button>
        </div>
      ) : offline ? (
        <div className="offline-scorecard">
          <OfflineBanner
            reconnecting={status === "reconnecting"}
            hasScorecard={!!match}
            savedAt={savedAt}
          />
          {match && (
            <>
              <Scoreboard score={score} first={first} title={match.title} offline />
              <Players score={score} balls={innings} />
              <BallFeed balls={innings} commentary={false} />
            </>
          )}
        </div>
      ) : !match ? (
        <p>Waiting for a connection…</p>
      ) : (
        <>
          <Scoreboard score={score} first={first} title={match.title} />
          <Over balls={innings} />
          <div role="group" aria-label="Match view" className="switch">
            {Object.entries(views).map(([key, label]) => (
              <button
                key={key}
                className={"view-" + key}
                aria-pressed={panel === key}
                onClick={() => select(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="columns" data-panel={panel}>
            <div className="activity">
              <div hidden={panel !== "ask"}>
                <AskPanel key={session?.user.id} path={path + "/ask"} />
              </div>
              <div hidden={panel !== "chat"}>
                <ChatPanel
                  key={session?.user.id}
                  path={path + "/chat"}
                  messages={messages}
                  merge={merge}
                  visible={panel === "chat"}
                  connection={connection}
                />
              </div>
              <div hidden={panel !== "ranks"}>
                <Leaderboard path={path + "/leaderboard"} top={top} connection={connection} />
              </div>
              <div hidden={panel !== "feed" && panel !== "stats"}>
                <InningsSummary
                  path={path + "/summaries"}
                  live={summaries}
                  connection={connection}
                />
                <BallFeed balls={innings} />
              </div>
              <div hidden={panel !== "predict"}>
                <PredictionPanel
                  key={session?.user.id}
                  path={path + "/predictions"}
                  last={balls.at(-1)}
                  live={status === "live"}
                  ended={ended}
                  revision={revision}
                />
              </div>
            </div>
            <aside aria-label="Scorecard">
              <Players score={score} balls={innings} />
              {!!innings.length && <OverChart balls={innings} />}
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
