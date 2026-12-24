import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { type LlmClient, LlmError } from "./client";

const response = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().trim().min(1) }) }))
    .nonempty(),
});

export function groqClient(key: string, model: string, request: typeof fetch = fetch): LlmClient {
  let active = 0;
  return {
    async complete({ system, user, json, timeoutMs }) {
      if (active >= 4) throw new LlmError("BUSY");
      const signal = AbortSignal.timeout(timeoutMs);
      active++;
      try {
        for (let attempt = 0; ; attempt++) {
          const res = await request("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            signal,
            redirect: "error",
            headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
            body: JSON.stringify({
              model,
              messages: [
                { role: "system", content: system },
                { role: "user", content: user },
              ],
              response_format: json ? { type: "json_object" } : undefined,
            }),
          });
          if (!res.ok) {
            await res.body?.cancel();
            if (res.status >= 500 && attempt === 0) {
              await delay(100, undefined, { signal });
              continue;
            }
            throw new LlmError(res.status === 429 ? "BUSY" : "UNAVAILABLE");
          }
          const parsed = response.safeParse(await res.json());
          if (!parsed.success) throw new LlmError("INVALID_RESPONSE");
          return parsed.data.choices[0]!.message.content;
        }
      } catch (error) {
        if (signal.aborted) throw new LlmError("TIMEOUT");
        if (error instanceof LlmError) throw error;
        throw new LlmError("UNAVAILABLE");
      } finally {
        active--;
      }
    },
  };
}
