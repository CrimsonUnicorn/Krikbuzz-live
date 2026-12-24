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
