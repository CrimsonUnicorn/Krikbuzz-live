import type { Completion, LlmClient } from "./client";
export class FakeLlmClient implements LlmClient {
  readonly calls: Completion[] = [];
  constructor(private readonly script: (string | Error)[]) {}
  async complete(input: Completion) {
    this.calls.push(input);
    const next = this.script.shift();
    if (next === undefined) throw new Error("Missing scripted response");
    if (next instanceof Error) throw next;
    return next;
  }
}
