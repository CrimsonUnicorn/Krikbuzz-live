"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import type { Scoreboard } from "@krikbuzz/shared";
import { api, type Match } from "../../lib/api";

export default function Matches() {
  const [rows, setRows] = useState<(Match & { scoreboard: Scoreboard })[]>();
  const [failed, setFailed] = useState(false);
  const [version, retry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const result = await api<{ matches: NonNullable<typeof rows> }>("/matches", {
          signal: ctrl.signal,
        });
        if (!ctrl.signal.aborted) {
          setRows(result.matches);
          setFailed(false);
          timer = setTimeout(load, 5000);
        }
      } catch {
        if (!ctrl.signal.aborted) setFailed(true);
      }
    }
    void load();
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [version]);
  return (
    <main id="main" className="wrap directory">
      <h1>Matches</h1>
      {failed ? (
        <div className="panel notice" role="alert">
          Could not load matches.{" "}
          <button
            onClick={() => {
              setFailed(false);
              retry((v) => v + 1);
            }}
          >
            Retry
          </button>
        </div>
      ) : !rows ? (
        <div className="skeleton" role="status">
          Loading matches…
        </div>
      ) : !rows.length ? (
        <p>No matches available.</p>
      ) : (
        rows.map(({ id, title, status, scoreboard: s }) => (
          <Link key={id} href={"/matches/" + encodeURIComponent(id)} className="panel match-link">
            <div>
              <span className="live">{status}</span>
              <h2>{title}</h2>
            </div>
            <strong>
              {s.runs}/{s.wickets} <small>({s.overs} ov)</small>
            </strong>
            <span aria-hidden="true">→</span>
          </Link>
        ))
      )}
    </main>
  );
}
