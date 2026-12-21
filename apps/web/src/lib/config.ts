export interface PublicConfig {
  apiUrl: string;
  wsUrl: string;
}

const isProduction = process.env.NODE_ENV === "production";

function resolve(value: string | undefined, devFallback: string, name: string): string {
  if (value) return value.replace(/\/+$/, "");
  if (isProduction) throw new Error(`${name} must be set in production`);
  return devFallback;
}

export function getConfig(): PublicConfig {
  return {
    apiUrl: resolve(
      process.env.NEXT_PUBLIC_API_URL,
      "http://localhost:4000",
      "NEXT_PUBLIC_API_URL",
    ),
    wsUrl: resolve(process.env.NEXT_PUBLIC_WS_URL, "ws://localhost:4000", "NEXT_PUBLIC_WS_URL"),
  };
}
