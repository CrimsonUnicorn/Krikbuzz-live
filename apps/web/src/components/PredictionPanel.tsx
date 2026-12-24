import { buckets, type Ball, type Bucket } from "@krikbuzz/shared";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";

interface Pick {
  id: string;
  cycle: number;
  innings: number;
  over: number;
  bucket: Bucket;
  points: number | null;
  voidedAt: string | null;
}
interface Props {
  path: string;
  last?: Ball;
  ended: boolean;
  live: boolean;
  revision: number;
}

function Selector({
  path,
  last,
  token,
  onSaved,
}: {
  path: string;
  last: Ball;
  token: string;
  onSaved: () => void;
}) {
  const [choice, choose] = useState<Bucket>();
  const [state, set] = useState<"idle" | "sending" | "locked">("idle");
  const [error, fail] = useState("");
  const over = last.over + 1;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!choice || state !== "idle") return;
    set("sending");
    fail("");
    try {
      await api(path, { token, body: { innings: last.innings, over, bucket: choice } });
      set("locked");
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && [409, 422].includes(err.status)) {
        set("locked");
        fail(err.code === "DUPLICATE" ? "You already picked this over." : "This over is locked.");
        onSaved();
      } else {
        set("idle");
        fail(
          err instanceof ApiError && err.status === 401
            ? "Session expired. Log in again."
            : "Could not save your pick. Try again.",
        );
      }
    }
  }
  return (
    <form onSubmit={submit}>
      <fieldset disabled={state !== "idle"}>
        <legend>How many runs in over {over}?</legend>
        <p>
          {last.legalBallsInOver === 6
            ? "Locks on the next delivery."
            : `${6 - last.legalBallsInOver} legal ${last.legalBallsInOver === 5 ? "ball" : "balls"} left. Locks when over ${over} starts.`}
        </p>
        <div className="choices">
          {buckets.map((bucket) => (
            <label key={bucket}>
              <input
                type="radio"
                name="bucket"
                value={bucket}
                checked={choice === bucket}
                onChange={() => choose(bucket)}
              />
              {bucket}
            </label>
          ))}
        </div>
        <button type="submit" disabled={!choice}>
          {state === "sending" ? "Saving…" : "Submit prediction"}
        </button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function PredictionPanel({ path, last, ended, live, revision }: Props) {
  const { session, ready } = useAuth();
  const [picks, setPicks] = useState<Pick[]>();
  const [error, setError] = useState("");
  const [reload, refresh] = useState(0);
  const token = session?.user.role === "fan" ? session.token : undefined;
  useEffect(() => {
    if (!token) return;
    const ctrl = new AbortController();
    api<{ predictions: Pick[] }>(path + "/me", { token, signal: ctrl.signal })
      .then(({ predictions }) => {
        if (!ctrl.signal.aborted) {
          setPicks(predictions);
          setError("");
        }
      })
      .catch((err) => {
        if (!ctrl.signal.aborted)
          setError(
            err instanceof ApiError && err.status === 401
              ? "Session expired. Log in again."
              : "Could not load your picks.",
          );
      });
    return () => ctrl.abort();
  }, [token, path, revision, reload, last?.cycle, last?.innings, last?.over, ended]);
  const mine = picks?.filter((p) => p.cycle === last?.cycle).reverse();
  const next = mine?.find((p) => p.innings === last?.innings && p.over === last.over + 1);
  return (
    <section className="panel engage predictions">
      <h2>Predict the next over</h2>
      <p>Earn 10 points for an exact pick or 3 for a neighbouring range.</p>
      {!ready ? (
        <p>Loading…</p>
      ) : !session ? (
        <Link className="action" href="/login">
          Log in to predict
        </Link>
      ) : !token ? (
        <p>Predictions are open to fan accounts.</p>
      ) : error ? (
        <p role="alert">
          {error} <button onClick={() => refresh((n) => n + 1)}>Retry</button>
        </p>
      ) : !picks ? (
        <p>Loading your picks…</p>
      ) : !live ? (
        <p>Waiting for a live connection.</p>
      ) : !last || ended || last.over >= 20 ? (
        <p>
          {last
            ? "Predictions closed for this innings."
            : "Predictions open after the first delivery."}
        </p>
      ) : next ? (
        <p role="status">
          Prediction saved for over {next.over} · {next.bucket} runs
        </p>
      ) : (
        <Selector
          key={[last.cycle, last.innings, last.over].join("-")}
          path={path}
          last={last}
          token={token}
          onSaved={() => refresh((n) => n + 1)}
        />
      )}
      {!!mine?.length && (
        <>
          <h3>Your picks</h3>
          <ul>
            {mine.map((p) => (
              <li key={p.id}>
                <span>
                  Innings {p.innings} · Over {p.over}
                </span>
                <b>{p.bucket}</b>
                <span>
                  {p.voidedAt
                    ? "Void"
                    : p.points != null
                      ? p.points + " pts"
                      : p === next
                        ? "Saved"
                        : "Locked"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
