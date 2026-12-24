import puppeteer from "puppeteer-core";
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { read } from "../scripts/common";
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
  await page.select('select[aria-label="提示词状态"]', "有提示词");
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
  await page.select('select[aria-label="全部形式"]', "可复制");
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
