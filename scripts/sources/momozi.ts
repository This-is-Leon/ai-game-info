import { parse } from "yaml";
import {
  canonical,
  game,
  isModel,
  playable,
  safeLink,
  request,
  digest,
} from "../common";
import type { Feed, Game, Prompt, Source, Round } from "../../src/lib/types";
import policy from "../../data/manual/policy.json";
const repo = "momozi1996/awesome-gpt-6.3-astra-games";
const home = "https://momozi1996.github.io/ai-games/";
const issue = "https://github.com/" + repo;
export function parseArcade(text: string) {
  const m = text.trim().match(/^window\.ARCADE_DATA\s*=\s*(\{[\s\S]*\})\s*;?$/);
  if (!m) throw Error("非预期的数据格式");
  const d = JSON.parse(m[1]);
  if (
    !Array.isArray(d.games) ||
    !Array.isArray(d.prompts) ||
    d.games.length !== d.meta.gameCount ||
    d.prompts.length !== d.meta.promptCount
  )
    throw Error("来源条数异常");
  return d;
}
type Row = {
  id: string;
  model: string;
  modelFamily?: string;
  title: string;
  author?: string;
  source?: string;
  note: string;
  added: string;
  url: string;
  tags: string[];
  entryType?: string;
  available?: boolean;
  status: string;
  image?: string;
  published_utc?: string;
};
type Input = Row & {
  prompt_text: string;
  prompt_completeness: string;
  kind: string;
  language: string;
  gameIds: string[];
  game_url?: string;
  readmeUrl: string;
  content_source?: string;
};
export function fromRows(rows: Row[], source: Source, checked: string) {
  const result: Game[] = [];
  for (const g of rows) {
    if (!isModel(g.model) || !playable(g.url) || !/^c\d+-\d+$/.test(g.id))
      continue;
    if (source === "arcade" && (g.entryType !== "external" || !g.available))
      continue;
    if (
      !/^(可玩|页面可访问（未实际试玩）)$/.test(g.status) ||
      /合集|仅演示|小动画|概念图|艺术实验|纯展示|作品集|非游戏|非可玩|粒子特效|商店页|转的像素|抽卡演出|弹窗工具|AI 工具/.test(
        [g.title, ...g.tags].join(" "),
      )
    )
      continue;
    const links = [
      {
        source,
        url:
          source === "repository"
            ? issue + "/blob/main/games.yaml"
            : home + "#catalog",
      },
    ];
    if (safeLink(g.source)) links.unshift({ source, url: g.source });
    const cover =
      source === "arcade" &&
      policy.referenceCovers.includes(g.id) &&
      g.image === "./assets/screenshots/" + g.id + ".webp"
        ? home + g.image.slice(2)
        : undefined;
    result.push(
      game({
        id: g.id,
        title: g.title,
        author: g.author || "未署名",
        model: g.model,
        tags: g.tags,
        url: g.url,
        status: g.status === "可玩" ? "已确认可玩" : "页面可访问",
        summary: g.note || "",
        links,
        added: g.added,
        published: g.published_utc?.slice(0, 10),
        discovered: checked,
        checked,
        image: cover,
      }),
    );
  }
  return result;
}
export function buildPrompts(
  rows: Input[],
  games: Game[],
  checked: string,
  licensed = "",
) {
  const sets = new Map<string, Prompt>();
  const seen = new Set<string>();
  const index = new Map(games.map((g) => [g.id, g]));
  for (const p of rows) {
    const model = p.modelFamily || p.model;
    if (
      !isModel(model) ||
      !(p.kind === "游戏制作" || p.kind.startsWith("游戏开发工作流")) ||
      !safeLink(p.source) ||
      !p.prompt_text ||
      !p.title
    )
      continue;
    if (!/^(opus56-)?p\d+-\d+$/.test(p.id)) continue;
    const signature = digest(
      [model, p.author, p.prompt_text.trim().replace(/\s+/g, " ")].join("|"),
    );
    if (seen.has(signature)) continue;
    seen.add(signature);
    const ids = (p.gameIds || []).filter(
      (id) =>
        index.get(id)?.model === model &&
        (!safeLink(p.game_url) ||
          canonical(index.get(id)!.url) === canonical(p.game_url)),
    );
    if (!ids.length && playable(p.game_url)) {
      const found = games.find(
        (g) => g.model === model && canonical(g.url) === canonical(p.game_url!),
      );
      if (found) ids.push(found.id);
    }
    const number = p.title.match(/^(.+?)\s*·\s*第(\d+)[轮步]$/);
    const eat =
      p.content_source ===
        "https://github.com/AnasLakhani/eat-everything/blob/main/docs/prompts.md" &&
      p.id !== "p1-078";
    const series =
      number?.[1] ||
      (eat
        ? "Eat Everything"
        : /^p6-00[1-6]$/.test(p.id)
          ? "水浒点将录 · 六组开发模板"
          : /^p5-\d+$/.test(p.id)
            ? "独立游戏开发 · 50 条流程模板"
            : null);
    const key = series ? [model, p.author, series, p.language].join("|") : p.id;
    const format = p.prompt_completeness || p.status;
    const reuse =
      /作者公开复用模板/.test(format) ||
      (policy.reuseSeries.includes(p.id) && /模板/.test(format));
    const basis = reuse
      ? "作者公开复用模板"
      : eat && licensed.includes(p.prompt_text)
        ? "MIT · Eat Everything"
        : undefined;
    const kind =
      series === "Eat Everything" || /追加/.test(format)
        ? "追加指令"
        : reuse || /复用模板/.test(p.title)
          ? "复用模板"
          : p.kind === "游戏制作"
            ? "游戏制作"
            : "开发流程";
    const url = safeLink(p.content_source) ? p.content_source : p.source;
    const round: Round = {
      label: p.title,
      format,
      ref: p.id,
      url,
      ...(basis ? { basis, text: p.prompt_text } : {}),
    };
    const existing = sets.get(key);
    if (existing) {
      existing.rounds.push(round);
      existing.formats = [...new Set([...existing.formats, format])];
      existing.gameIds = [...new Set([...existing.gameIds, ...ids])];
      continue;
    }
    const links = [{ source: "arcade" as const, url: p.source }];
    if (safeLink(p.readmeUrl))
      links.push({ source: "arcade", url: p.readmeUrl });
    sets.set(key, {
      type: "prompt",
      id: series ? "series-" + digest(key) : p.id,
      model,
      author: p.author || "未署名",
      title: series || p.title,
      added: p.added,
      published: p.published_utc?.slice(0, 10),
      discovered: checked,
      checked,
      summary: p.note,
      gameIds: ids,
      links,
      rounds: [round],
      language:
        ({ zh: "中文", en: "英语", ja: "日语" } as Record<string, string>)[
          p.language
        ] || p.language,
      formats: [format],
      kind,
    });
  }
  for (const p of sets.values())
    p.rounds.sort((a, b) =>
      a.ref.localeCompare(b.ref, "en", { numeric: true }),
    );
  return [...sets.values()];
}
export function retainFailures(
  games: Game[],
  rows: Row[],
  prev: Feed | undefined,
  checked: string,
) {
  const previous = new Map(prev?.games.map((g) => [g.id, g]));
  for (const row of rows) {
    const g = previous.get(row.id);
    if (
      g &&
      g.url === row.url &&
      g.model === row.model &&
      /访问失败|HTTP 40[134]|页面异常|无法访问/.test(row.status) &&
      !games.some((i) => i.id === g.id)
    )
      games.push({ ...g, checked, status: "访问异常" });
  }
  return games;
}
export async function arcade(checked: string, prev?: Feed): Promise<Feed> {
  const data = parseArcade(await request(home + "data.js?v=3"));
  const licensed = await request(
    "https://raw.githubusercontent.com/AnasLakhani/eat-everything/main/docs/prompts.md",
  ).catch(() => "");
  const games = retainFailures(
    fromRows(data.games, "arcade", checked),
    data.games,
    prev,
    checked,
  );
  return {
    source: "arcade",
    revision: data.meta.commit,
    checked,
    games,
    prompts: buildPrompts(data.prompts, games, checked, licensed),
  };
}
export async function repository(checked: string, prev?: Feed): Promise<Feed> {
  const yaml = await request(
    "https://raw.githubusercontent.com/" + repo + "/main/games.yaml",
  );
  const rows = parse(yaml, { maxAliasCount: 0 });
  return {
    source: "repository",
    revision: digest(yaml),
    checked,
    games: retainFailures(
      fromRows(rows, "repository", checked),
      rows,
      prev,
      checked,
    ),
    prompts: [],
  };
}
