import { expect, it } from "vitest";
import { mergeMessages, type Message } from "./chat";
it("merges overlapping history, POST and socket messages by id in chronological order", () => {
  const make = (n: number): Message => ({
    id: String(n),
    createdAt: new Date(n).toISOString(),
    text: String(n),
    user: { id: "a", name: "A" },
    matchId: "demo",
  });
  expect(mergeMessages([make(3), make(2)], [make(1), make(2)])).toEqual([
    make(1),
    make(2),
    make(3),
  ]);
  expect(
    mergeMessages(
      [],
      Array.from({ length: 210 }, (_, i) => make(i)),
    )[0],
  ).toEqual(make(10));
});
