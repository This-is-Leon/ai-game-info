#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

const endpoint = new URL(
  process.argv[2] ||
    "https://this-is-leon.github.io/ai-game-info/api/v1/catalog.json",
);
const server = new McpServer({ name: "ai-game-atlas", version: "1.2.0" });
let cached,
  expires = 0;
async function load() {
  if (Date.now() < expires) return cached;
  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const data = await response.json();
  if (
    data.version !== 1 ||
    ![data.games, data.prompts, data.playableAds].every(Array.isArray)
  )
    throw new Error("Unsupported catalog");
  cached = data;
  expires = Date.now() + 300000;
  return data;
}

function tool(name, description, shape, run) {
  server.registerTool(
    name,
    {
      description,
      inputSchema: z.strictObject(shape),
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      let data;
      try {
        data = await load();
      } catch {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: "读取图鉴失败，请检查数据地址和网络后重试。",
            },
          ],
        };
      }
      const result = run(data, args);
      if (!result)
        return {
          isError: true,
          content: [{ type: "text", text: "未找到该 ID，请先查询列表。" }],
        };
      const structuredContent = { ...result, attribution: data.attribution };
      return {
        structuredContent,
        content: [{ type: "text", text: JSON.stringify(structuredContent) }],
      };
    },
  );
}
const query = z.string().trim().min(1).max(160).optional();
const normalize = (value) => value.normalize("NFKC").toLowerCase();
function list(name, description, collection, filters, keywords, summary) {
  tool(
    name,
    description,
    {
      q: query.describe("以空格分隔多个关键词，匹配全部关键词"),
      ...filters,
      offset: z.number().int().min(0).default(0),
      limit: z.number().int().min(1).max(50).default(10),
    },
    (data, { q = "", limit, offset, ...where }) => {
      const terms = normalize(q).split(/\s+/);
      const matches = (data[collection] ?? []).filter((item) => {
        if (!Object.entries(where).every(([key, v]) => item[key] === v))
          return false;
        const text = normalize([item.title, ...keywords(item)].join(" "));
        return terms.every((term) => text.includes(term));
      });
      return {
        total: matches.length,
        offset,
        nextOffset: offset + limit < matches.length ? offset + limit : null,
        items: matches.slice(offset, offset + limit).map(summary),
      };
    },
  );
}
list(
  "search_games",
  "搜索 AI 游戏。按玩法 genre、模型 model、有无可复制提示词 canCopy 精确筛选。",
  "games",
  { genre: query, model: query, canCopy: z.boolean().optional() },
  (g) => [g.shortTitle, g.author, g.model, g.genre, ...g.tags, g.description],
  ({
    id,
    title,
    shortTitle,
    model,
    genre,
    author,
    playUrl,
    pageUrl,
    promptIds,
    status,
  }) => ({
    id,
    title,
    shortTitle,
    model,
    genre,
    author,
    playUrl,
    pageUrl,
    promptIds,
    status,
  }),
);
list(
  "search_prompts",
  "搜索提示词组。通过 get_item 读取允许公开的正文和出处。",
  "prompts",
  {
    model: query,
    language: query,
    kind: query,
    copyable: z.boolean().optional(),
  },
  (p) => [
    p.author,
    p.kind,
    p.model,
    p.language,
    ...p.formats,
    ...p.rounds.flatMap((r) => [r.label, r.text]),
  ],
  ({
    id,
    title,
    author,
    model,
    kind,
    language,
    copyable,
    gameIds,
    pageUrl,
  }) => ({
    id,
    title,
    author,
    model,
    kind,
    language,
    copyable,
    gameIds,
    pageUrl,
  }),
);
list(
  "list_playable_ads",
  "按投放市场查询可玩广告游戏案例，含游戏截图 image、广告原链 mediaUrl、素材形式 media、投放数据和出处。不同口径请勿直接排名。",
  "playableAds",
  {
    market: z.enum(["国内", "海外"]).optional(),
    media: z.enum(["video", "bilibili", "gif"]).optional(),
  },
  (ad) => [
    ad.market,
    ad.scope,
    ad.genre,
    ad.source,
    ad.mediaSource,
    ad.platform,
    ad.metric,
    ad.context,
  ],
  (ad) => ad,
);
list(
  "list_ad_reports",
  "查找 AppGrowing 近期国内、海外游戏投放报告的标题、日期和原文链接。报告与已收录的游戏广告是两个独立列表。",
  "adReports",
  { market: z.enum(["国内", "海外"]).optional() },
  (report) => [report.market, report.date],
  (report) => report,
);
tool(
  "get_item",
  "按列表中的 ID 读取游戏、提示词组或广告案例的完整公开信息。",
  { id: z.string().min(1).max(160) },
  (data, { id }) => {
    const item = [...data.games, ...data.prompts, ...data.playableAds].find(
      (row) => row.id === id,
    );
    return item ? { item } : null;
  },
);
await server.connect(new StdioServerTransport());
