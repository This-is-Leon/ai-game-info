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
export const photo = (g: Game, hd = false) =>
  g.image?.startsWith("https://")
    ? g.image
    : root + "screens/" + g.id + (hd ? "" : "-sm") + ".webp";
export const titleOf = (g: Game) =>
  g.shortTitle ||
  g.title.split("（")[0].replace(/ Made with (?:Claude )?Opus 5\.6$/i, "");
export const subtitle = (g: Game) =>
  g.teaser || g.title.split("（")[1]?.replace("）", "") || "";
export const href = (item: Card) =>
  root + (item.type === "game" ? "games/" : "prompts/") + item.id + "/";
// Keep the existing browser storage namespace across brand changes.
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
      ? [i.shortTitle, i.description, i.teaser, i.genre, ...i.tags]
      : [i.kind, i.language, ...i.formats, i.searchText]),
  ].join(" ");
  return matches(text, query);
}
export function matches(value: string, query: string) {
  const text = value.normalize("NFKC").toLowerCase();
  return query
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((t) => text.includes(t));
}
