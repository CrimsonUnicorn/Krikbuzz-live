import { it, expect, vi } from "vitest";
import { groqClient } from "../src/modules/llm/groq";
import { FakeLlmClient } from "../src/modules/llm/fake";
import { LlmError } from "../src/modules/llm/client";

const input = { system: "JSON only", user: "data", json: true, timeoutMs: 1000 };
it("scripts answers and failures without external requests", async () => {
  const client = new FakeLlmClient(["ok", new LlmError("BUSY")]);
  expect(await client.complete(input)).toBe("ok");
  await expect(client.complete(input)).rejects.toMatchObject({ code: "BUSY" });
  expect(client.calls).toEqual([input, input]);
});
it("retries transient server errors once and requests JSON mode", async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: "{}" } }] }));
  expect(await groqClient("unused", "test", request).complete(input)).toBe("{}");
  expect(request).toHaveBeenCalledTimes(2);
  expect(JSON.parse(String(request.mock.calls[0]![1]!.body))).toMatchObject({
    model: "test",
    response_format: { type: "json_object" },
  });
});
it("bounds concurrent calls, aborts requests and releases capacity", async () => {
  const client = groqClient(
    "unused",
    "test",
    async (_, init) =>
      new Promise((_, reject) =>
        init!.signal!.addEventListener("abort", () => reject(new Error("aborted"))),
      ),
  );
  const call = () => client.complete({ ...input, timeoutMs: 25 });
  const pending = Promise.allSettled(Array.from({ length: 4 }, call));
  await expect(call()).rejects.toMatchObject({ code: "BUSY" });
  for (const result of await pending)
    expect(result).toMatchObject({ status: "rejected", reason: { code: "TIMEOUT" } });
  await expect(call()).rejects.toMatchObject({ code: "TIMEOUT" });
});
it("does not expose provider failures", async () => {
  const client = groqClient("unused", "test", async () => {
    throw Error("private details");
  });
  await expect(client.complete(input)).rejects.toThrow(/^UNAVAILABLE$/);
});
