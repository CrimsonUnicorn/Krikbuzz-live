import type { Scoreboard } from "@krikbuzz/shared";
import { getConfig } from "./config";

export interface Match {
  id: string;
  title: string;
  status: string;
}
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryAfter?: string | null,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  { token, body, signal }: { token?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const res = await fetch(getConfig().apiUrl + "/api" + path, {
    signal,
    cache: "no-store",
    method: body === undefined ? "GET" : "POST",
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({}));
    throw new ApiError(
      error?.message ?? "Request failed",
      res.status,
      error?.code ?? "UNKNOWN",
      res.headers.get("retry-after"),
    );
  }
  return res.json();
}
export function matchInfo(id: string, signal: AbortSignal) {
  return api<{ match: Match; scoreboard: Scoreboard }>("/matches/" + encodeURIComponent(id), {
    signal,
  });
}
