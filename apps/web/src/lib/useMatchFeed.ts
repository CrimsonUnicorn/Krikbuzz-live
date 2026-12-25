"use client";
import { mergeMessages } from "./chat";
import { useReducer, useEffect, useState } from "react";
import {
  emptyScoreboard,
  matchEventSchema,
  type InningsSummary,
  type MatchEvent,
} from "@krikbuzz/shared";
import { api, matchInfo, type Match, ApiError } from "./api";
import { getConfig } from "./config";
import { attachLines, type Delivery, emptyFeed, feedReducer, socketUrl } from "./feedReducer";
import { mergeSummaries } from "./summaries";
import { readScorecard, saveScorecard } from "./offlineStore";

type Status = "loading" | "live" | "reconnecting" | "offline" | "error";
interface View {
  match?: Match;
  balls: Delivery[];
  score: ReturnType<typeof emptyScoreboard>;
  first?: ReturnType<typeof emptyScoreboard>;
  savedAt?: number;
  status: Status;
  error?: string;
}
export function useMatchFeed(id: string) {
  const [messages, merge] = useReducer(mergeMessages, []);
  const [summaries, setSummaries] = useState<InningsSummary[]>([]);
  const [connection, reconnect] = useState(0);
  const [top, setTop] = useState<Extract<MatchEvent, { type: "leaderboard" }>["top"]>();
  const [revision, refresh] = useState(0);
  const [view, setView] = useState<View>({
    status: "loading",
    balls: [],
    score: emptyScoreboard(),
  });
  const [version, restart] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const cached = readScorecard(id);
    let feed = emptyFeed();
    if (cached) {
      const { cursor, score, first, balls } = cached;
      feed = { ...feed, cursor, score, first, balls };
    }
    let match = cached?.match;
    let savedAt = cached?.savedAt;
    let needsInfo = true;
    let ws: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let attempts = 0;
    const history = "/matches/" + encodeURIComponent(id) + "/balls?since=";
    let lineTimer: ReturnType<typeof setTimeout> | undefined;
    function checkLines(socket: WebSocket) {
      if (lineTimer || socket !== ws || socket.readyState !== WebSocket.OPEN) return;
      const missing = feed.balls.slice(-60).find((b) => !b.commentary);
      if (!missing) return;
      lineTimer = setTimeout(async () => {
        try {
          if (socket !== ws || !feed.balls.some((b) => b.seq === missing.seq && !b.commentary))
            return;
          const { balls } = await api<{ balls: Delivery[] }>(
            history + (missing.seq - 1) + "&limit=60",
            { signal },
          );
          if (socket !== ws || socket.readyState !== WebSocket.OPEN || signal.aborted) return;
          const lines = balls.flatMap((b) =>
            b.commentary ? [[b.seq, b.commentary] as const] : [],
          );
          if (lines.length) {
            feed = attachLines(feed, new Map(lines));
            show("live");
          }
        } catch {
          // Retry missing lines independently of ball delivery.
        } finally {
          lineTimer = undefined;
          if (ws && !signal.aborted) checkLines(ws);
        }
      }, 3000);
    }
    let generation = 0;
    function show(status: Status, error?: string) {
      if (!signal.aborted)
        setView({
          match,
          balls: feed.balls,
          score: feed.score,
          first: feed.first,
          savedAt,
          status,
          error,
        });
    }
    function retry(offline = !navigator.onLine) {
      if (signal.aborted) return;
      clearTimeout(timer);
      show(offline ? "offline" : "reconnecting");
      if (navigator.onLine) timer = setTimeout(connect, Math.min(30000, 500 * 2 ** attempts++));
    }
    async function connect() {
      const current = ++generation;
      clearTimeout(timer);
      ws?.close();
      if (!navigator.onLine) {
        show("offline");
        return;
      }
      try {
        if (needsInfo) {
          show(match ? "reconnecting" : "loading");
          const info = await matchInfo(id, signal);
          if (current !== generation || signal.aborted) return;
          const server = info.scoreboard;
          const known = feed.score;
          const regressed =
            server.cycle < known.cycle ||
            (server.cycle === known.cycle &&
              (server.innings < known.innings ||
                (server.innings === known.innings && server.deliveries < known.deliveries)));
          if (!match || regressed) {
            let initial = emptyFeed();
            let more = true;
            while (more) {
              const page = await api<{ balls: Delivery[]; nextSince: number | null }>(
                history + initial.cursor + "&limit=1000",
                { signal },
              );
              if (current !== generation || signal.aborted) return;
              initial = feedReducer(initial, page.balls);
              if (initial.pending.size) throw Error("Incomplete delivery history");
              more = page.nextSince != null;
            }
            feed = initial;
          }
          if (server.cycle > feed.score.cycle && !server.deliveries) {
            // An admin reset can advance the cycle without committing a delivery.
            feed = { ...emptyFeed(), cursor: feed.cursor, score: server };
            savedAt = undefined;
          }
          match = info.match;
          needsInfo = false;
          if (!savedAt || regressed) savedAt = saveScorecard(match, feed);
        }
        const socket = new WebSocket(socketUrl(getConfig().wsUrl, id, feed.cursor));
        ws = socket;
        socket.onopen = () => {
          if (current === generation) {
            reconnect((v) => v + 1);
            setTop(undefined);
            refresh((v) => v + 1);
            show("live");
            checkLines(socket);
          }
        };
        socket.onmessage = ({ data }) => {
          if (current !== generation || signal.aborted) return;
          try {
            const event = matchEventSchema.parse(JSON.parse(data));
            if (event.matchId !== id) return;
            if (event.type === "commentary") {
              feed = attachLines(
                feed,
                new Map([[event.ballSeq, { text: event.text, source: event.source }]]),
              );
              show("live");
              return;
            }
            if (event.type === "chat") {
              merge([event]);
              return;
            }
            if (event.type === "leaderboard") {
              setTop(event.top);
              refresh((v) => v + 1);
              return;
            }
            if (event.type === "summary") {
              setSummaries((current) => mergeSummaries(current, [event]));
              return;
            }
            if (event.type !== "ball") return;
            feed = feedReducer(feed, [event]);
            if (feed.pending.size) {
              socket.close();
              return;
            }
            if (match) savedAt = saveScorecard(match, feed);
            attempts = 0;
            checkLines(socket);
            show("live");
          } catch {
            socket.close();
          }
        };
        socket.onclose = () => {
          if (current === generation) retry();
        };
      } catch (error) {
        if (signal.aborted || current !== generation) return;
        if (
          error instanceof TypeError ||
          (match && (!(error instanceof ApiError) || error.status >= 500))
        ) {
          retry(error instanceof TypeError || !navigator.onLine);
          return;
        }
        match = undefined;
        show(
          "error",
          error instanceof ApiError ? error.message : "Unable to reach the match server.",
        );
      }
    }
    function offline() {
      generation++;
      clearTimeout(timer);
      ws?.close();
      show("offline");
    }
    window.addEventListener("online", connect);
    window.addEventListener("offline", offline);
    void connect();
    return () => {
      controller.abort();
      clearTimeout(lineTimer);
      clearTimeout(timer);
      ws?.close();
      window.removeEventListener("online", connect);
      window.removeEventListener("offline", offline);
    };
  }, [id, version]);
  return {
    ...view,
    messages,
    summaries,
    merge,
    top,
    connection,
    revision,
    retry: () => restart((v) => v + 1),
  };
}
