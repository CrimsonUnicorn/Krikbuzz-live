"use client";
import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { api, ApiError } from "./api";
interface User {
  id: string;
  name: string;
  email: string;
  role: "fan" | "admin";
}
interface Session {
  token: string;
  user: User;
}
interface Auth {
  session: Session | null;
  ready: boolean;
  signIn: (
    mode: "signup" | "login",
    data: { email: string; password: string; name?: string },
  ) => Promise<void>;
  logout: () => void;
}
const Context = createContext<Auth | null>(null);
const key = "krikbuzz.token";
function store(token?: string) {
  try {
    if (token) localStorage.setItem(key, token);
    else localStorage.removeItem(key);
  } catch {
    // Private browsing can restrict storage. The in-memory session still works.
  }
}
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function restore() {
      try {
        const token = localStorage.getItem(key);
        if (!token) return;
        const { user } = await api<{ user: User }>("/me", { token, signal: controller.signal });
        if (!controller.signal.aborted) setSession({ token, user });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) store();
      } finally {
        if (!controller.signal.aborted) setReady(true);
      }
    }
    void restore();
    return () => controller.abort();
  }, []);
  async function signIn(
    mode: "signup" | "login",
    body: { email: string; password: string; name?: string },
  ) {
    const next = await api<Session>("/auth/" + mode, { body });
    store(next.token);
    setSession(next);
  }
  function logout() {
    store();
    setSession(null);
  }
  return <Context.Provider value={{ session, ready, signIn, logout }}>{children}</Context.Provider>;
}
export function useAuth() {
  const auth = useContext(Context);
  if (!auth) throw Error("Missing AuthProvider");
  return auth;
}
