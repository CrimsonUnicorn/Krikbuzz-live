import { useEffect, useState } from "react";
import type { InningsSummary as Summary } from "@krikbuzz/shared";
import { api } from "../lib/api";
import { mergeSummaries, summaryKey } from "../lib/summaries";

export function InningsSummary({
  path,
  live,
  connection,
}: {
  path: string;
  live: Summary[];
  connection: number;
}) {
  const [history, setHistory] = useState<Summary[]>([]);
  const [failed, setFailed] = useState(false);
  const [version, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api<{ summaries: Summary[] }>(path, { signal })
      .then(({ summaries }) => {
        if (signal.aborted) return;
        setHistory(mergeSummaries(summaries, []));
        setFailed(false);
      })
      .catch(() => {
        if (!signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [path, connection, version]);
  const rows = mergeSummaries(history, live);
  if (!rows.length && !failed) return null;
  return (
    <section className="panel engage innings-summary" aria-labelledby="innings-summary-title">
      <h2 id="innings-summary-title">Innings highlights</h2>
      <div aria-live="polite">
        {rows.map((row) => (
          <div key={summaryKey(row)}>
            <h3>
              Cycle {row.cycle} · Innings {row.innings}
            </h3>
            <ul>
              {row.highlights.map((highlight, index) => (
                <li key={index}>{highlight}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {failed && (
        <p role="status">
          Could not load previous highlights.{" "}
          <button onClick={() => retry((n) => n + 1)}>Retry</button>
        </p>
      )}
    </section>
  );
}
