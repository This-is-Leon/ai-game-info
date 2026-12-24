import type { Game, Card } from "./types";
export const root = import.meta.env.BASE_URL.replace(/\/$/, "") + "/";
export const gen = [
  "休闲",
  "竞速",
  "射击",
  "解谜",
  "策略",
  "模拟",
  "动作",
  "冒险",
  "体育",
];
export const cover = (g: Game) => root + "cover/" + g.id + ".svg";
export const href = (item: Card) =>
  root + (item.type === "game" ? "games/" : "prompts/") + item.id + "/";
export const prefix = "kaiwan:1:";
export function records(key: string): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(prefix + key) || "[]");
    return Array.isArray(list) ? list.filter((i) => typeof i === "string") : [];
  } catch {
    return [];
  }
}
export function write(key: string, ids: string[]) {
  try {
    localStorage.setItem(prefix + key, JSON.stringify(ids));
    window.dispatchEvent(new Event("collection"));
    return true;
  } catch {
    return false;
  }
}
export function matchText(i: Card, query: string) {
  const text = [
    i.title,
    i.author,
    i.model,
    i.summary,
    ...(i.type === "game"
      ? [i.shortTitle, i.genre, ...i.tags]
      : [i.kind, i.language, ...i.formats, i.searchText]),
  ]
    .join(" ")
    .normalize("NFKC")
    .toLowerCase();
  return query
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((t) => text.includes(t));
}
