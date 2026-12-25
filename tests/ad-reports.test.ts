import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseReports,
  materialLinks,
  discover,
  checkMedia,
  sources,
} from "../scripts/sources/ad-reports";
import reports from "../data/ad-reports.json";
const card = (slug: string, title: string) =>
  '<a href="s/' +
  slug +
  '/?utm_source=abc"><span class="g-ver">2026-12-24</span><h3>' +
  title +
  "</h3></a>";
const html =
  card("Abc", "小游戏素材") +
  card("Def", "美妆") +
  card("xxx", "小游戏素材") +
  card("xyz", "赌场游戏") +
  card("../../bad", "游戏") +
  card("xYz", "Whiteout 分析");
test("only distinct game report links from official hosts are published", () => {
  const fresh = parseReports(html, "海外", ["Whiteout"]);
  assert.deepEqual(
    fresh.map((r) => r.url),
    [
      "https://appgrowing.net/report/s/Abc/",
      "https://appgrowing.net/report/s/xYz/",
    ],
  );
  assert.throws(() => parseReports("login", "国内", []));
  for (const r of reports) {
    assert(r.url.startsWith(r.market === "国内" ? sources.国内 : sources.海外));
    assert.match(r.url, /\/report\/s\/[a-zA-Z0-9_-]+\/$/);
    assert.deepEqual(Object.keys(r).sort(), ["date", "market", "title", "url"]);
  }
});
test("only market-matched video reference pages are kept, no signed paths or script execution", () => {
  const url =
    "https://appgrowing-cn.youcloud.com/material/" + "2".repeat(32) + "-201";
  const link = (href: string) => '<a href="' + href + '">';
  const page =
    link(url).repeat(2) +
    link(url + "?auth_key=hidden") +
    link(url.replace("201", "102")) +
    link(url.replace("cn.", "global."));
  assert.deepEqual(materialLinks(page, "国内"), [url]);
});
test("failed reports do not replace good snapshots, including partial failure", async () => {
  const before = parseReports(card("old", "小游戏报告"), "国内", []);
  for (const page of ["Access denied", html]) {
    const failed = await discover("国内", [], before, async (u) => {
      if (u === sources.国内) return page;
      throw Error();
    });
    assert.deepEqual(failed.reports, before);
  }
  const partial = await discover("国内", ["Whiteout"], before, async (u) => {
    if (u.endsWith("xYz/")) throw Error();
    return u === sources.国内 ? html : "<h1>游戏广告</h1>";
  });
  assert.deepEqual(
    partial.reports.map((r) => r.title),
    ["小游戏素材", "小游戏报告"],
  );
});
test("media checks only request headers and distinguish missing media, blocked previews and HTML interstitials", async () => {
  const ad = {
    id: "example",
    media: "video" as const,
    mediaUrl: "https://sp.dataideaglobal.com/a.mp4",
  };
  for (const [status, type, expected] of [
    [200, "video/mp4", "可访问"],
    [200, "text/html", "待复核"],
    [403, "text/html", "待复核"],
    [410, "text/html", "疑似失效"],
  ] as const) {
    const result = await checkMedia(ad, async (_, init) => {
      assert.equal(init?.method, "HEAD");
      assert.equal(init?.redirect, "manual");
      return new Response(null, { status, headers: { "content-type": type } });
    });
    assert.equal(result.status, expected);
  }
  assert.equal(
    (await checkMedia({ ...ad, mediaUrl: "https://127.0.0.1/" })).status,
    "未核准域名",
  );
});
