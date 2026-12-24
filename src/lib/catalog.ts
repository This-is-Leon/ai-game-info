import data from "../../data/catalog.json";
import shots from "../../data/shots.json";
import notes from "../../data/manual/descriptions.json";
import selection from "../../data/manual/selection.json";
import type { Catalog, Prompt, PromptCard, Game } from "./types";
import type { Shots } from "../../scripts/photo";
import { recent } from "./selection";
export const { prompts, updated } = data as Catalog;
const map = new Map(prompts.map((p) => [p.id, p]));
export const games: Game[] = (data as Catalog).games.map((g) => {
  const shot = (shots as Shots)[g.id],
    valid = shot?.url === g.url,
    ready = valid && shot.taken;
  const [teaser, description] = notes[g.id as keyof typeof notes] || [];
  return {
    ...g,
    image: ready
      ? "screens/" + g.id + ".webp"
      : valid && selection.previous.includes(g.id)
        ? g.image
        : undefined,
    capturedAt: ready ? shot.taken : undefined,
    captureStatus: valid ? shot.status : "pending",
    teaser,
    description:
      description ||
      g.title.match(/（(.+?)）/)?.[1] ||
      g.tags.slice(0, 2).join(" · "),
    focus: selection.focus[g.id as keyof typeof selection.focus] || "50% 50%",
    recommendation: selection.weekly[g.id as keyof typeof selection.weekly],
    canCopy: g.promptIds.some((id) => map.get(id)?.rounds.some((r) => r.text)),
  };
});
export const curated = (ids: string[]) =>
  [...new Set(ids)].flatMap(
    (id) =>
      games.find((g) => g.id === id && g.image && g.status !== "访问异常") ||
      [],
  );
export const picks = curated(selection.featured).slice(0, 10);
export const weekly = curated(Object.keys(selection.weekly))
  .filter((g) => !picks.includes(g))
  .slice(0, 3);
export const newest = recent(
  games,
  new Set([...picks, ...weekly].map((g) => g.id)),
);
const intro: Record<string, string> = {
  "p4-013":
    "用一个 HTML 文件搭起 Three.js 游戏，把场景、操作和目标写进同一份需求。",
  "series-88ab5727bed12770":
    "从原型迭代到数值平衡，拆解策略游戏的六个开发环节。",
  "p4-006": "用四对四的街机足球做例子，整理场上角色与比赛规则。",
  "series-e70b3f6a20708061": "从第一份简报到圣诞关卡，按时间读完九轮修改。",
  "p4-003": "将 Blender 里的模型变成可以操作的游戏场景。",
  "p4-002": "把策划、开发与试玩分成几步，独自完成一款小游戏。",
  "p4-001": "用英语描述一人工作室从构思到试玩的开发流程。",
  "p1-078": "把多轮修改浓缩成一份可以换主题使用的游戏简报。",
};
export const promptIntro = (p: Prompt) =>
  intro[p.id] ||
  [
    p.formats[0],
    p.rounds.length > 1
      ? p.rounds
          .slice(0, 2)
          .map((r) => r.label.split("·").at(-1)?.trim())
          .join("、")
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
export const asCard = (row: Prompt): PromptCard => {
  const { rounds, ...p } = row;
  return {
    ...p,
    count: rounds.length,
    excerpt: promptIntro(row),
    copyable: rounds.some((r) => !!r.text),
    searchText: rounds.map((r) => r.label + " " + (r.text || "")).join(" "),
  };
};
export const promptCards = prompts.map(asCard);
export const toPublic = (path = "") =>
  import.meta.env.BASE_URL.replace(/\/$/, "") + "/" + path;
