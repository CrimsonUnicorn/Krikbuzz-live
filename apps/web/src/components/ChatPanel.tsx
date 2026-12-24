import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Message } from "../lib/chat";

interface Props {
  path: string;
  messages: Message[];
  merge: (items: Message[]) => void;
  connection: number;
  visible: boolean;
}
export function ChatPanel({ path, messages, merge, connection, visible }: Props) {
  const { session } = useAuth();
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [text, edit] = useState("");
  const [sending, send] = useState(false);
  const [error, fail] = useState("");
  const [history, status] = useState("loading");
  const [version, retry] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    api<{ messages: Message[] }>(path, { signal: ctrl.signal })
      .then((result) => {
        if (!ctrl.signal.aborted) {
          merge(result.messages);
          status("ready");
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) status("error");
      });
    return () => ctrl.abort();
  }, [path, connection, version, merge]);
  useLayoutEffect(() => {
    if (visible && log.current && follow.current) log.current.scrollTop = log.current.scrollHeight;
  }, [visible, messages]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!session || !text.trim() || sending) return;
    send(true);
    fail("");
    try {
      const { message } = await api<{ message: Message }>(path, {
        token: session.token,
        body: { text: text.trim() },
      });
      merge([message]);
      edit("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 422)
        fail("Message blocked. Please keep the chat respectful.");
      else if (err instanceof ApiError && err.status === 429)
        fail("Too many messages. Try again in " + (err.retryAfter ?? 10) + " seconds.");
      else if (err instanceof ApiError && err.status === 401)
        fail("Session expired. Log in again.");
      else fail("Could not send your message. Try again.");
    } finally {
      send(false);
    }
  }
  return (
    <section className="panel engage chat">
      <h2>Fan chat</h2>
      {history === "loading" && <p>Loading chat…</p>}
      {history === "error" && (
        <p role="alert">
          Could not load chat. <button onClick={() => retry((v) => v + 1)}>Retry</button>
        </p>
      )}
      <div
        className="messages"
        ref={log}
        tabIndex={0}
        role="log"
        aria-label="Match messages"
        aria-live={history === "ready" ? "polite" : "off"}
        aria-relevant="additions"
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 25;
        }}
      >
        {history === "ready" && !messages.length && <p>No messages yet. Start the conversation.</p>}
        {messages.map((m) => (
          <div className="message" key={m.id}>
            <b>
              {m.user.name}
              {m.user.id === session?.user.id ? " (you)" : ""}
            </b>{" "}
            <time dateTime={m.createdAt}>
              {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </time>
            <p>{m.text}</p>
          </div>
        ))}
      </div>
      {session ? (
        <form onSubmit={submit}>
          <label htmlFor="message">Message</label>
          <div className="entry">
            <input
              id="message"
              autoComplete="off"
              placeholder="Join the conversation"
              maxLength={280}
              readOnly={sending}
              value={text}
              onChange={(e) => edit(e.target.value)}
            />
            <button disabled={sending || !text.trim()}>{sending ? "Sending…" : "Send"}</button>
          </div>
          {error && <p role="alert">{error}</p>}
        </form>
      ) : (
        <Link className="action" href="/login">
          Log in to chat
        </Link>
      )}
    </section>
  );
}
