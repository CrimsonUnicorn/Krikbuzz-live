import Link from "next/link";
import { useState, useRef, type FormEvent } from "react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";

const prompts = ["Who is the top scorer?", "What is the current run rate?", "How many boundaries?"];
export function AskPanel({ path }: { path: string }) {
  const { session } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [question, edit] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<{ question: string; answer: string }>();
  const [error, fail] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!session || busy || !question.trim()) return;
    setBusy(true);
    fail("");
    setReply(undefined);
    try {
      const { answer } = await api<{ answer: string }>(path, {
        token: session.token,
        body: { question: question.trim() },
      });
      setReply({ question, answer });
    } catch (err) {
      if (err instanceof ApiError && err.status === 429)
        fail("Please try again in " + (err.retryAfter ?? 60) + " seconds.");
      else if (err instanceof ApiError && err.status === 401)
        fail("Session expired. Log in again.");
      else fail("Could not get an answer. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel engage ask">
      <h2>Ask the match</h2>
      <p>Answers use recorded deliveries from this match.</p>
      {session ? (
        <>
          <form onSubmit={submit}>
            <label htmlFor="question">Your question</label>
            <div className="entry">
              <input
                id="question"
                ref={input}
                maxLength={500}
                placeholder="Ask about the score or players"
                required
                readOnly={busy}
                value={question}
                onChange={(e) => edit(e.target.value)}
              />
              <button disabled={busy || !question.trim()}>Ask</button>
            </div>
          </form>
          <div className="prompts">
            {prompts.map((q) => (
              <button
                key={q}
                disabled={busy}
                onClick={() => {
                  edit(q);
                  input.current?.focus();
                }}
              >
                {q}
              </button>
            ))}
          </div>
          <div role="status" aria-live="polite" aria-atomic="true">
            {busy
              ? "Checking match data…"
              : reply && (
                  <div className="answer">
                    <strong>{reply.question}</strong>
                    <p>{reply.answer}</p>
                  </div>
                )}
          </div>
          {error && <p role="alert">{error}</p>}
        </>
      ) : (
        <Link href="/login" className="action">
          Log in to ask a question
        </Link>
      )}
    </section>
  );
}
