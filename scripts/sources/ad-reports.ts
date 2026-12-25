import { pool, safeLink } from "../common";
import type { Playable } from "../../src/lib/playables";

export const sources = {
  国内: "https://appgrowing.cn/report/",
  海外: "https://appgrowing.net/report/",
};
export type Market = keyof typeof sources;
export type Report = {
  market: Market;
  title: string;
  date: string;
  url: string;
};
const gaming =
  /游戏|手游|SLG|RPG|MMO|塔防|消除|模拟经营|卡牌|益智|试玩广告|可玩广告|射击|puzzle|sudoku|survival|playable ads?|mobile gam/i;
const exclude =
  /网赚|真金|博彩|赌场|娱乐场|slots|casino|演示|工作流|安装指南|客户版/i;

// Only accept cards with a publisher-issued slug. Do not follow arbitrary links in reports.
export function parseReports(html: string, market: Market, names: string[]) {
  const reports: Report[] = [];
  const seen = new Set<string>();
  let recognized = 0;
  for (const part of html.split(/<a\b/i).slice(1)) {
    const card = part.split("</a>", 1)[0];
    const slug = card
      .split(">", 1)[0]
      .match(/\bhref="s\/([A-Za-z0-9_-]{3,60})\/(?:\?[^"<>]*)?"/i)?.[1];
    const date = card.match(/class="g-ver">(\d{4}-\d{2}-\d{2})</)?.[1];
    const title = card
      .match(/<h3>([^<>]{1,180})<\/h3>/i)?.[1]
      .replaceAll("&amp;", "&")
      .replaceAll("&#43;", "+")
      .trim();
    if (
      !slug ||
      !date ||
      !title ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      continue;
    recognized++;
    if (
      exclude.test(title) ||
      seen.has(title) ||
      seen.has(slug) ||
      (!gaming.test(title) &&
        !names.some(
          (name) =>
            name.length >= 3 &&
            title.toLowerCase().includes(name.toLowerCase()),
        ))
    )
      continue;
    seen.add(title);
    seen.add(slug);
    reports.push({
      market,
      title,
      date,
      url: sources[market] + "s/" + slug + "/",
    });
  }
  if (!recognized) throw new Error("未识别报告目录");
  return reports.sort((a, b) => b.date.localeCompare(a.date));
}

export function materialLinks(html: string, market: Market) {
  const host =
    market === "国内"
      ? "appgrowing-cn.youcloud.com"
      : "appgrowing-global.youcloud.com";
  const urls = new Set<string>();
  for (const [, url] of html.matchAll(
    /\bhref=["'](https:\/\/appgrowing-(?:cn|global)\.youcloud\.com\/material\/[a-f0-9]{32}-20[123])["']/gi,
  )) {
    if (new URL(url).hostname === host) urls.add(url);
  }
  return [...urls];
}

export async function readReport(url: string) {
  if (
    !/^https:\/\/appgrowing\.(?:cn|net)\/report\/(?:s\/[a-zA-Z0-9_-]{3,60}\/)?$/.test(
      url,
    )
  )
    throw Error("非报告目录");
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(14000),
  });
  if (
    !response.ok ||
    !response.body ||
    !response.headers.get("content-type")?.includes("text/html")
  )
    throw Error("报告不可用");
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 4_000_000) throw Error("报告过大");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function discover(
  market: Market,
  names: string[],
  previous: Report[],
  load = readReport,
) {
  const saved = previous.filter((r) => r.market === market);
  try {
    const recent = parseReports(await load(sources[market]), market, names);
    if (!recent.length)
      return { market, state: "没有匹配", reports: saved, review: [] };
    const review = await pool(recent.slice(0, 8), 2, async (r) => {
      try {
        const links = materialLinks(await load(r.url), market);
        return { ...r, available: true, links };
      } catch {
        return { ...r, available: false, links: [] };
      }
    });
    const valid = review
      .filter((r) => r.available)
      .map(({ title, market, date, url }) => ({ title, market, date, url }));
    const reports = [
      ...valid,
      ...saved.filter(
        (old) => !valid.some((r) => r.url === old.url || r.title === old.title),
      ),
    ]
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);
    return {
      market,
      state: valid.length ? "正常" : "报告访问失败",
      reports,
      review,
    };
  } catch {
    return { market, state: "目录访问或解析失败", reports: saved, review: [] };
  }
}

const mediaHosts = new Set([
  "www.bilibili.com",
  "sp.dataideaglobal.com",
  "lf-tt4b.tiktokcdn.com",
  "f.sinaimg.cn",
]);
export async function checkMedia(
  { id, mediaUrl, media }: Pick<Playable, "id" | "mediaUrl" | "media">,
  request = fetch,
) {
  if (!safeLink(mediaUrl) || !mediaHosts.has(new URL(mediaUrl).hostname))
    return { id, status: "未核准域名" };
  try {
    const res = await request(mediaUrl, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    const mime = res.headers.get("content-type")?.split(";")[0];
    const match =
      media === "video"
        ? mime?.startsWith("video/")
        : media === "gif"
          ? mime === "image/gif"
          : mime === "text/html";
    const status =
      res.ok && match
        ? "可访问"
        : [404, 410].includes(res.status)
          ? "疑似失效"
          : "待复核";
    return { id, status, http: res.status };
  } catch {
    return { id, status: "请求失败" };
  }
}
