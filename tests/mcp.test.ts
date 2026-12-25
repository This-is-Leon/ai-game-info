import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import sharp from "sharp";
import { once } from "node:events";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import adReports from "../data/ad-reports.json";
import { playables } from "../src/lib/playables";
import { read } from "../scripts/common";
import type { Catalog } from "../src/lib/types";

const catalog = read<Catalog>("data/catalog.json", null!);
test("public record IDs are unambiguous and ad sources include scope and time", () => {
  const all = [...catalog.games, ...catalog.prompts, ...playables];
  assert.equal(new Set(all.map((item) => item.id)).size, all.length);
  assert.deepEqual(
    new Set(playables.map((ad) => ad.market)),
    new Set(["国内", "海外"]),
  );
  for (const ad of playables) {
    assert.equal(new URL(ad.sourceUrl).protocol, "https:");
    assert(ad.metric && ad.period && ad.scope && ad.source && ad.value);
  }
});

test("ad samples have distinct local gameplay covers, valid media links and performance data", async () => {
  assert(playables.length >= 40);
  assert.equal(
    new Set(playables.map((a) => a.mediaUrl)).size,
    playables.length,
  );
  const covers = new Set<string>();
  for (const ad of playables) {
    assert.equal(new URL(ad.mediaUrl).protocol, "https:");
    assert.notEqual(ad.sourceUrl, ad.mediaUrl);
    if (ad.media === "video") assert(ad.duration && ad.duration > 0);
    if (ad.media === "bilibili")
      assert.match(ad.mediaUrl, /^https:\/\/www\.bilibili\.com\/video\/BV/);
    if (ad.media === "gif") assert(ad.mediaUrl.endsWith(".gif"));
    if (ad.impressions)
      assert(
        ad.impressions >= 1000000 &&
          ad.firstSeen &&
          ad.lastSeen &&
          ad.firstSeen <= ad.lastSeen,
      );
    const shot = sharp("public/" + ad.image);
    const meta = await shot.metadata();
    assert.deepEqual(
      [meta.format, meta.width, meta.height],
      ["webp", 560, 400],
    );
    covers.add((await shot.resize(12, 8).raw().toBuffer()).toString("base64"));
  }
  assert.equal(covers.size, playables.length);
});

test("stdio MCP handles errors, caching, filters, pagination, and detail lookups", async () => {
  let requests = 0;
  const server = createServer((req, res) => {
    assert.equal(req.url, "/api/v1/catalog.json");
    if (++requests === 1) {
      res.writeHead(503);
      res.end();
      return;
    }
    res.end(
      JSON.stringify({
        version: 1,
        games: catalog.games,
        prompts: catalog.prompts.map((p) => ({
          ...p,
          copyable: p.rounds.some((r) => r.text),
        })),
        playableAds: playables,
        adReports,
      }),
    );
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const client = new Client({ name: "atlas-test", version: "1.0.0" });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [
          "mcp/server.mjs",
          "http://127.0.0.1:" + address.port + "/api/v1/catalog.json",
        ],
      }),
    );
    const { tools } = await client.listTools();
    assert.equal(tools.length, 5);
    assert(tools.every((t) => t.annotations?.readOnlyHint));
    const call = (name: string, args: Record<string, unknown>) =>
      client.callTool({ name, arguments: args });
    const lookup = async (name: string, args: Record<string, unknown>) => {
      const result = await call(name, args);
      assert(
        !result.isError &&
          result.structuredContent &&
          typeof result.structuredContent === "object",
      );
      return result.structuredContent as Record<string, unknown>;
    };
    assert.equal((await call("search_games", {})).isError, true);
    const games = await lookup("search_games", {
      q: "mossmere",
      genre: "模拟",
    });
    assert.equal(games?.total, 1);
    const prompts = await lookup("search_prompts", {
      copyable: true,
      limit: 1,
    });
    assert.equal(prompts?.nextOffset, 1);
    const result = await lookup("list_playable_ads", {
      market: "国内",
      q: "消除",
    });
    assert.equal(result?.total, 1);
    const reports = await lookup("list_ad_reports", { market: "国内" });
    assert.deepEqual(
      reports.items,
      adReports.filter((r) => r.market === "国内"),
    );
    const samples = await lookup("list_playable_ads", {
      media: "video",
      market: "海外",
      q: "Whiteout",
    });
    assert.deepEqual(samples.items, [
      playables.find((a) => a.id === "ad-whiteout"),
    ]);
    const detail = await lookup("get_item", { id: "ad-blocks" });
    assert.deepEqual(
      detail?.item,
      playables.find((ad) => ad.id === "ad-blocks"),
    );
    assert.equal((await call("get_item", { id: "missing-id" })).isError, true);
    assert.equal(requests, 2);
  } finally {
    await client.close();
    server.close();
  }
});
