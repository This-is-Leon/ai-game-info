import puppeteer from "puppeteer-core";
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { read } from "../scripts/common";
import { playables } from "../src/lib/playables";
import type { Catalog } from "../src/lib/types";
const site = process.env.TEST_SITE || "http://127.0.0.1:4321/ai-game-info/";
const chrome = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => p && existsSync(p));
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
});
const c = read<Catalog>("data/catalog.json", null!);
const errors: string[] = [];
const selection = read<{ featured: string[] }>(
  "data/manual/selection.json",
  null!,
);
mkdirSync("data/cache", { recursive: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => {
    if (r.url().startsWith(site) && r.status() >= 400) errors.push(r.url());
  });
  await browser.defaultBrowserContext().setPermission(
    new URL(site).origin,
    { permission: { name: "clipboard-read" }, state: "granted" },
    {
      permission: { name: "clipboard-write", allowWithoutSanitization: true },
      state: "granted",
    },
    {
      permission: {
        name: "clipboard-write",
        allowWithoutSanitization: false,
      },
      state: "granted",
    },
  );
  async function open(path = "") {
    const response = await page.goto(site + path, {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });
    assert(response && response.status() < 400, path);
    if (await page.$("astro-island"))
      await page.waitForSelector("astro-island:not([ssr])");
    await page.evaluate(
      () =>
        new Promise((v) =>
          requestAnimationFrame(() => requestAnimationFrame(v)),
        ),
    );
  }
  async function selectFilter(label: string, option: string) {
    await page.click('.filter-select[aria-label="' + label + '"]');
    await page.waitForSelector(".filter-option");
    const target = await page.$$(".filter-option");
    for (const item of target) {
      if ((await item.evaluate((el) => el.textContent)) === option) {
        await item.click();
        await page.waitForSelector(".filter-menu", { hidden: true });
        return;
      }
    }
    assert.fail(option);
  }
  async function fits() {
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      page.url(),
    );
  }
  for (const width of [1440, 390, 320, 768]) {
    await page.setViewport({
      width,
      height: width > 800 ? 950 : 844,
      hasTouch: width < 500,
    });
    await open();
    await fits();
    assert(await page.$(".hero"));
    assert(await page.$('nav a[href$="/playable-ads/"]'));
    assert(
      !(await page.$eval("footer", (el) =>
        /更新于|关于与致谢/.test(el.textContent || ""),
      )),
    );
    assert(await page.$('footer a[href$="/issues/new"]'));
    assert((await page.title()).includes("AI 游戏图鉴"));
    assert.equal(
      await page.$eval(".top .wordmark", (el) => el.textContent?.trim()),
      "AI 游戏图鉴",
    );
    assert.equal(
      await page.$eval(".picks-copy h2", (el) => el.textContent),
      "栗栗推荐",
    );
    await page.$eval(".picks-banner img", async (el) => {
      await (el as HTMLImageElement).decode();
    });
    assert.equal(
      await page.$eval(".picks-banner img", (el) =>
        (el as HTMLImageElement).currentSrc.includes("-mobile"),
      ),
      width <= 640,
    );
    assert(
      await page.$eval(
        ".top .brand img",
        (el) => (el as HTMLImageElement).naturalWidth > 0,
      ),
    );
    const slots = () =>
      page.evaluate(() =>
        ["slot0", "slot1", "slot2"].map(
          (k) => document.querySelector<HTMLElement>("." + k)?.dataset.game,
        ),
      );
    assert.deepEqual(await slots(), selection.featured.slice(0, 3));
    assert.equal((await page.$$(".latest .visual")).length, 8);
    assert.equal((await page.$$(".weekly .visual")).length, 3);
    assert.equal(
      await page.evaluate(
        () =>
          document.querySelectorAll(
            'img[src*="genre-"],img[src*="/cover/"],.hero .sources',
          ).length,
      ),
      0,
    );
    await page.waitForFunction(() =>
      [
        ...document.querySelectorAll<HTMLImageElement>(
          ".hero [aria-hidden=false] img,.latest img",
        ),
      ].every((i) => i.naturalWidth > 0),
    );
    if (width === 1440 || width === 390)
      await page.screenshot({
        path: width === 1440 ? "data/cache/wide.jpg" : "data/cache/phone.jpg",
        quality: 90,
      });
    if (width === 1440) {
      await page.click('button[aria-label="下一款"]');
      assert.deepEqual(await slots(), selection.featured.slice(1, 4));
      await page.keyboard.press("ArrowRight");
      assert.deepEqual(await slots(), selection.featured.slice(2, 5));
      await page.click(".markers button:last-child");
      assert.deepEqual(await slots(), [
        selection.featured.at(-1),
        ...selection.featured.slice(0, 2),
      ]);
      await page.click('button[aria-label="下一款"]');
      assert.deepEqual(await slots(), selection.featured.slice(0, 3));
      await page.waitForSelector('[aria-label="播放轮播"]');
      await page.click(".toggle");
      await page.mouse.move(2, 2);
      await page.waitForFunction(
        (id) =>
          document.querySelector<HTMLElement>(".slot0")?.dataset.game === id,
        { timeout: 8500 },
        selection.featured[1],
      );
      await page.hover(".slot0");
      await new Promise((resolve) => setTimeout(resolve, 6300));
      assert.deepEqual(await slots(), selection.featured.slice(1, 4));
      await page.click('[aria-label="暂停轮播"]');
      await page.mouse.move(2, 2);
      await new Promise((resolve) => setTimeout(resolve, 6100));
      assert.deepEqual(await slots(), selection.featured.slice(1, 4));
    }
    if (width === 390) {
      await page.touchscreen.touchStart(310, 210);
      await page.touchscreen.touchMove(90, 210);
      await page.touchscreen.touchEnd();
      await page.waitForFunction(
        (id) =>
          document.querySelector<HTMLElement>(".slot0")?.dataset.game === id,
        {},
        selection.featured[1],
      );
      assert.deepEqual(await slots(), selection.featured.slice(1, 4));
    }
  }
  console.log(
    "✓ desktop, tablet, phone, automatic cycle, pause, hover, keyboard, wrapping and swipe",
  );
  await page.setViewport({ width: 1280, height: 850 });
  await open("saved/");
  await page.waitForSelector('.empty img[src$="lili-cake.webp"]');
  await page.click(".pageTitle .pills button:last-child");
  await page.waitForSelector('.empty img[src$="lili-play.webp"]');
  await open("search/?q=xxxzzzznonmatching123");
  await page.waitForSelector('.empty img[src$="lili-search.webp"]');
  await open("games/c19-015/");
  assert(await page.$('.lili-choice img[src$="lili-star.webp"]'));
  await page.evaluate(() => localStorage.removeItem("kaiwan:1:recent"));
  await open("games/");
  await fits();
  await page.screenshot({ path: "data/cache/library.jpg", quality: 87 });
  assert.equal((await page.$$(".card")).length, 24);
  await page.click(".more");
  await page.waitForFunction(
    () => document.querySelectorAll(".game").length === 48,
  );
  await page.click(".filters .pills button:last-child");
  await page.waitForFunction(
    () =>
      document.querySelectorAll(".card .model").length > 0 &&
      Array.from(document.querySelectorAll(".card .model")).every((n) =>
        n.textContent?.includes("Opus"),
      ),
  );
  assert((await page.$$(".game")).length > 0);
  await page.click(".controls .plain");
  await page.focus('.filter-select[aria-label="全部玩法"]');
  await page.keyboard.press("Enter");
  await page.waitForSelector(".filter-option[data-state=checked]:focus");
  await page.keyboard.press("ArrowDown");
  await page.waitForSelector(".filter-option[data-state=unchecked]:focus");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() =>
    new URLSearchParams(location.search).has("genre"),
  );
  await page.click(".controls .plain");
  await selectFilter("提示词状态", "有提示词");
  await page.waitForFunction(
    () =>
      document.querySelectorAll(".game").length ===
      document.querySelectorAll(".hasPrompt").length,
  );
  await page.type(".searchBox input", "Mossmere");
  await page.waitForFunction(
    () => document.querySelectorAll(".game").length === 1,
  );
  const play = await page.$eval(".quickPlay", (a) => [
    a.getAttribute("target"),
    a.getAttribute("rel"),
    a.getAttribute("href"),
  ]);
  assert.equal(play[0], "_blank");
  assert(play[1]?.includes("noopener"));
  assert(play[2]?.startsWith("https://"));
  await page.click(".save");
  await page.waitForSelector('[aria-pressed="true"].save');
  await page.waitForSelector(
    '#notice.visible img[src$="lili-like.webp"]:not([hidden])',
  );
  assert(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("kaiwan:1:saved") || "[]").includes(
        "c1-002",
      ),
    ),
  );
  await page.click(".game .cardLink");
  await page.waitForSelector(".gameDetail");
  assert(await page.$(".prompt a"));
  await open("saved/");
  await page.waitForSelector(".game");
  await page.click(".pageTitle .pills button:last-child");
  await page.waitForSelector(".game");
  console.log(
    "✓ game search, filters, load more, external target, saved and recent",
  );
  const group = c.prompts.find(
    (p) =>
      p.rounds.length > 1 && p.rounds.every((r) => r.text) && p.gameIds.length,
  )!;
  await open("prompts/" + group.id + "/");
  assert(await page.$(".game"));
  await page.bringToFront();
  await page.click('[data-copy=".promptText"]');
  await page.waitForSelector("#notice.visible");
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    group.rounds.map((r) => r.text).join(String.fromCharCode(10, 10)),
  );
  await page.click(".round .copy");
  await page.waitForFunction(
    (txt) => navigator.clipboard.readText().then((v) => v === txt),
    {},
    group.rounds[0].text,
  );
  await page.setViewport({ width: 375, height: 812 });
  await fits();
  await open("prompts/");
  await fits();
  await selectFilter("全部形式", "可复制");
  await page.waitForSelector(".copyable");
  await open("search/?q=Mossmere");
  await page.waitForSelector(".prompt");
  assert(await page.$(".game"));
  await fits();
  await open("games/?model=Claude%20Opus%205.6");
  await fits();
  await page.waitForFunction(() =>
    document.querySelector(".card .model")?.textContent?.includes("Opus"),
  );
  await open("games/c6-003/");
  await fits();
  assert(!(await page.$(".sources,.quiet,.poster small,.desc small")));
  assert.equal((await page.$$(".shelf")).length, 1);
  assert(
    !(await page.evaluate(() =>
      document.querySelector("main")?.textContent?.includes("来源检查"),
    )),
  );
  await open("games/");
  while (await page.$(".more")) {
    await page.$eval(".more", (b) => (b as HTMLButtonElement).click());
    await new Promise((r) => setTimeout(r, 70));
  }
  const sorted = await page.evaluate(() =>
    [...document.querySelectorAll(".card.game")].map((el) =>
      el.classList.contains("compact"),
    ),
  );
  const first = sorted.indexOf(true);
  assert(first > 0 && sorted.slice(first).every(Boolean));
  assert(sorted.length >= 300);
  await fits();
  console.log(
    "✓ clean details, text-only entries at end",
    sorted.length - first,
  );
  await open("prompts/");
  await page.click(".prompt-guide button");
  await page.waitForSelector(".prompt-guide button[aria-pressed=true]");
  assert((await page.$$(".prompt")).length > 0);
  assert.equal(
    (await page.$$(".copyable")).length,
    (await page.$$(".prompt")).length,
  );
  await open("playable-ads/");
  await fits();
  await page.click(".ad-reports summary");
  await page.waitForSelector(".ad-reports[open] a");
  await fits();
  await page.click(".ad-reports summary");
  assert.equal((await page.$$(".case-row")).length, playables.length);
  assert.equal((await page.$$(".case-cover img")).length, playables.length);
  const media = playables.find((ad) => ad.id === "ad-whiteout")!;
  assert.equal(
    await page.$eval("#ad-whiteout .case-links a", (el) =>
      el.getAttribute("href"),
    ),
    media.mediaUrl,
  );
  await page.click("#ad-whiteout .case-cover");
  await page.waitForSelector("dialog[open] video");
  assert.equal(
    await page.$eval("dialog video", (el) => el.getAttribute("src")),
    media.mediaUrl,
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog", { hidden: true });
  await page.click("#ad-pixel-city .case-links button");
  await page.waitForSelector('dialog[open] a[href*="bilibili.com/video/"]');
  await page.click(".ad-close");
  await selectFilter("素材形式", "试玩动图");
  assert.equal(
    (await page.$$(".case-row")).length,
    playables.filter((a) => a.media === "gif").length,
  );
  await selectFilter("素材形式", "全部素材");
  await page.click(".case-controls .pills button:last-child");
  await page.waitForFunction(
    () => new URLSearchParams(location.search).get("market") === "海外",
  );
  assert.equal(
    (await page.$$(".case-row")).length,
    playables.filter((a) => a.market === "海外").length,
  );
  await page.type(".case-controls input", "Whiteout");
  await page.waitForFunction(
    () => document.querySelectorAll(".case-row").length === 1,
  );
  await page.click(".case-controls .pills button:nth-child(2)");
  await page.waitForSelector(".empty button");
  await page.click(".empty button");
  await page.waitForSelector(".case-row");
  await open("search/?q=Whiteout");
  await page.waitForSelector("#ad-whiteout");
  await selectFilter("内容类型", "可玩广告游戏");
  await fits();
  assert.equal((await page.$$(".case-row")).length, 1);
  await open("mcp/");
  await fits();
  await page.click(".copy");
  await page.waitForSelector("#notice.visible");
  const config = JSON.parse(
    await page.evaluate(() => navigator.clipboard.readText()),
  ).mcpServers["ai-game-atlas"];
  assert.equal(config.command, "npx");
  const paths = config.args.slice(1).map((s: string) => new URL(s).pathname);
  assert.equal(paths[1], new URL("api/v1/catalog.json", site).pathname);
  const archive = await fetch(new URL(paths[0], site));
  assert.equal(archive.status, 200);
  assert.equal(Buffer.from(await archive.arrayBuffer()).readUInt16BE(), 0x1f8b);
  const api = await (await fetch(new URL(paths[1], site))).json();
  assert.equal(api.games.length, c.games.length);
  assert.equal(api.prompts.length, c.prompts.length);
  assert.equal(api.playableAds.length, playables.length);
  for (const [i, ad] of playables.entries()) {
    assert.equal(api.playableAds[i].mediaUrl, ad.mediaUrl);
    assert.equal(
      new URL(api.playableAds[i].image).pathname,
      new URL(ad.image, site).pathname,
    );
  }
  console.log(
    "✓ playable ad search, market filter, MCP configuration, package and public data",
  );
  await open("about/");
  assert(await page.$('.meet-lili img[src$="lili-portrait.webp"]'));
  await fits();
  console.log(
    "✓ prompt filters, group and single copy, cross-library search and model URLs",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
