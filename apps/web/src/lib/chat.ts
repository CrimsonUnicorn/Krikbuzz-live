import type { MatchEvent } from "@krikbuzz/shared";
export type Message = Omit<Extract<MatchEvent, { type: "chat" }>, "type">;
// A message may arrive via POST, the live socket and history in any order.
export function mergeMessages(existing: Message[], incoming: Message[]) {
  const byId = new Map(existing.map((m) => [m.id, m]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
    .slice(-200);
}
