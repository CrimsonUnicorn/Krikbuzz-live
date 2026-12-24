export interface Completion {
  system: string;
  user: string;
  json?: boolean;
  timeoutMs: number;
}
export interface LlmClient {
  complete(input: Completion): Promise<string>;
}
export class LlmError extends Error {
  constructor(readonly code: "TIMEOUT" | "BUSY" | "UNAVAILABLE" | "INVALID_RESPONSE") {
    super(code);
  }
}

// Also enforce a deadline for injected clients which ignore timeoutMs.
export async function completeWithin(client: LlmClient, input: Completion) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      client.complete(input),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new LlmError("TIMEOUT")), input.timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
