"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../lib/auth";
import { PwaInstall } from "./PwaInstall";
export function Header() {
  const { session, ready, logout } = useAuth();
  const path = usePathname();
  return (
    <header>
      <div className="wrap bar">
        <Link className="brand" href="/">
          <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="17" fill="currentColor" />
            <g stroke="#101e33" fill="none">
              <path d="M5 30Q22 30 30 5" strokeWidth="2.3" />
              <path d="M3 26Q19 26 26 3M9 33Q26 33 33 10" strokeDasharray="3 2" strokeWidth="1.5" />
            </g>
          </svg>
          Krikbuzz <span>Live</span>
          <span className="sr-only"> home</span>
        </Link>
        <nav aria-label="Main">
          <Link href="/matches/demo" aria-current={path === "/matches/demo" ? "page" : undefined}>
            Match centre
          </Link>
          <Link href="/matches" aria-current={path === "/matches" ? "page" : undefined}>
            Matches
          </Link>
        </nav>
        <div className="account">
          <PwaInstall />
          {ready &&
            (session ? (
              <>
                <span className="username">{session.user.name}</span>
                <button onClick={logout}>Log out</button>
              </>
            ) : (
              <>
                <Link href="/login">Log in</Link>
                <Link href="/signup" className="primary">
                  Sign up
                </Link>
              </>
            ))}
        </div>
      </div>
    </header>
  );
}
