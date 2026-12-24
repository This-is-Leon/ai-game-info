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
mkdirSync("data/cache", { recursive: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => {
    if (r.url().startsWith(site) && r.status() >= 400) errors.push(r.url());
  });
  await browser
    .defaultBrowserContext()
    .setPermission(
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
    await page.setViewport({ width, height: width > 800 ? 950 : 844 });
    await open();
    await fits();
    assert(await page.$(".hero"));
    await page.waitForFunction(() =>
      [
        ...document.querySelectorAll<HTMLImageElement>(
          ".hero img,.shelf:nth-child(2) img",
        ),
      ].every((i) => i.naturalWidth > 0),
    );
    if (width === 1440 || width === 390)
      await page.screenshot({
        path: width === 1440 ? "data/cache/wide.jpg" : "data/cache/phone.jpg",
        quality: 90,
      });
  }
  console.log("✓ responsive home, cover art");
  await page.setViewport({ width: 1280, height: 850 });
  await open("games/");
  await fits();
  await page.screenshot({ path: "data/cache/library.jpg", quality: 87 });
  assert.equal((await page.$$(".card")).length, 24);
  await page.click(".more");
  await page.waitForFunction(
    () => document.querySelectorAll(".game").length === 48,
  );
  await page.click(".filters .pills button:last-child");
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll(".badge")).every((n) =>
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
  await page.waitForSelector(".badge.opus");
  await open("about/");
  await fits();
  console.log(
    "✓ prompt filters, group and single copy, cross-library search and model URLs",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
