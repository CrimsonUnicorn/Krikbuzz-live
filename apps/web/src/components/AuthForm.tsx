"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError } from "../lib/api";
import { useAuth } from "../lib/auth";
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const router = useRouter();
  const { signIn, ready } = useAuth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim(),
      password = String(data.get("password")),
      name = String(data.get("name") ?? "").trim();
    if (signup && !name) return setError("Enter your name.");
    if (signup && new TextEncoder().encode(password).length > 72)
      return setError("Use a shorter password (72 bytes maximum).");
    setError("");
    setBusy(true);
    try {
      await signIn(mode, { email, password, ...(signup ? { name } : {}) });
      router.replace("/matches");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not connect. Please try again.");
      setBusy(false);
    }
  }
  return (
    <main id="main" className="wrap">
      <form className="panel auth" onSubmit={submit}>
        <h1>{signup ? "Create an account" : "Welcome back"}</h1>
        {signup && (
          <label>
            Name
            <input required name="name" maxLength={50} autoComplete="name" />
          </label>
        )}
        <label>
          Email
          <input required type="email" name="email" maxLength={254} autoComplete="email" />
        </label>
        <label>
          Password
          <input
            required
            type="password"
            name="password"
            autoComplete={signup ? "new-password" : "current-password"}
            minLength={signup ? 8 : 1}
          />
          {signup && <small>At least 8 characters</small>}
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="primary" disabled={busy || !ready}>
          {busy ? "Please wait…" : signup ? "Create account" : "Log in"}
        </button>
        <p>
          {signup ? "Already have an account?" : "New to Krikbuzz?"}{" "}
          <Link href={signup ? "/login" : "/signup"}>{signup ? "Log in" : "Sign up"}</Link>
        </p>
      </form>
    </main>
  );
}
