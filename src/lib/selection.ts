import type { Game } from "./types";
export function visibleSlots(length: number, index: number) {
  return Array.from(
    { length: Math.min(length, 3) },
    (_, i) => (index + i + length) % length,
  );
}
export function recent(rows: Game[], exclude: Set<string>, limit = 8) {
  const pool = rows
      .filter((g) => g.image && g.status !== "访问异常" && !exclude.has(g.id))
      .sort((a, b) => b.added.localeCompare(a.added)),
    out: Game[] = [];
  while (pool.length && out.length < limit) {
    const last = out.at(-1);
    const choices = pool.filter((g) => g.added === pool[0].added);
    const rank = (g: Game) =>
      Number(last?.model !== g.model) * 2 + Number(last?.genre !== g.genre);
    const g = choices.sort((a, b) => rank(b) - rank(a))[0];
    out.push(g);
    pool.splice(pool.indexOf(g), 1);
  }
  return out;
}
export function sortCards(
  a: { type: string; image?: string; added: string },
  b: { type: string; image?: string; added: string },
  old = false,
) {
  return (
    Number(a.type === "game" && !a.image) -
      Number(b.type === "game" && !b.image) ||
    (old ? 1 : -1) * a.added.localeCompare(b.added)
  );
}
