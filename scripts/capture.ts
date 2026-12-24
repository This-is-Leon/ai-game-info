import puppeteer, { type Page, type Browser } from "puppeteer-core";
import sharp from "sharp";
import { existsSync, mkdirSync, renameSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { read, save, playable } from "./common";
import {
  remote,
  denied,
  loading,
  inspect,
  matchesTitle,
  type Shots,
  type Shot,
} from "./photo";
import type { Catalog, Game } from "../src/lib/types";
const games = read<Catalog>("data/catalog.json", null!).games,
  db = read<Shots>("data/shots.json", {}),
  cache = "data/cache/photos",
  out = "public/screens";
const args = process.argv.slice(2),
  option = (k: string) =>
    args.find((a) => a.startsWith("--" + k + "="))?.split("=")[1];
const ids = option("ids")?.split(","),
  force = args.includes("--all"),
  slow = args.includes("--slow"),
  daily = args.includes("--daily");
const pinned = read<{ pinned: string[] }>("data/manual/selection.json", {
  pinned: [],
}).pinned;
const list = games
  .filter((g) => {
    if (!/^[a-z\d-]+$/.test(g.id) || !playable(g.url)) return false;
    const row = db[g.id];
    if (ids) return ids.includes(g.id);
    if (daily && row?.url === g.url && row.reason === "editor-check")
      return false;
    if (
      row?.taken &&
      row.url === g.url &&
      (!existsSync(out + "/" + g.id + ".webp") ||
        !existsSync(out + "/" + g.id + "-sm.webp"))
    )
      return true;
    if (row?.url === g.url && row.taken && pinned.includes(g.id)) return false;
    if (!row || row.url !== g.url || force) return true;

    if (row.status === "ready") return false;
    return (
      args.includes("--retry") ||
      (daily && Date.now() - Date.parse(row.attempted) > 3 * 86400000)
    );
  })
  .sort(
    (a, b) =>
      Number(!!db[a.id]) - Number(!!db[b.id]) ||
      (daily
        ? (db[a.id]?.attempted || "").localeCompare(db[b.id]?.attempted || "")
        : Number(!!b.image) - Number(!!a.image)),
  )
  .slice(0, Number(option("limit") || Infinity));
const executablePath = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => p && existsSync(p));
if (!executablePath) throw Error("请配置 CHROME_PATH");
for (const dir of [cache, out]) mkdirSync(dir, { recursive: true });
let next = 0,
  done = 0,
  stopping = false;
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.on(signal, () => {
    stopping = true;
  });
const start = Date.now();
const limit = Number(option("minutes") || 60) * 60000;
async function startButton(p: Page) {
  return p.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll<HTMLElement>(
        "button,[role=button],input[type=button]",
      ),
    );
    const node = nodes.find((b) => {
      if (b.closest("form,a") || b.matches("[disabled]")) return false;
      const rect = b.getBoundingClientRect();
      const label = (
        b.innerText ||
        b.getAttribute("aria-label") ||
        b.getAttribute("value") ||
        ""
      )
        .trim()
        .replace(/[▶►→🎮!！\s]/gu, "");
      return (
        rect.width > 20 &&
        rect.height > 14 &&
        rect.y >= 0 &&
        rect.bottom <= innerHeight &&
        /^(start|startgame|play|playnow|playgame|newgame|startplaying|singl[e]player|开始|开始游戏|开始体验|开始比赛|进入游戏|出发|スタート|ゲーム開始)$/i.test(
          label,
        ) &&
        b.contains(
          document.elementFromPoint(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
          ),
        )
      );
    });
    if (!node) return false;
    node.click();
    return true;
  });
}
async function shoot(browser: Browser, g: Game) {
  const ctx = await browser.createBrowserContext({
    downloadBehavior: { policy: "deny" },
  });
  const timeout = setTimeout(
    () => void ctx.close().catch(() => {}),
    slow ? 110000 : 69000,
  );
  try {
    const p = await ctx.newPage();
    p.setDefaultTimeout(9500);
    await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await p.setBypassServiceWorker(true);
    p.on("dialog", (d) => void d.dismiss().catch(() => {}));
    p.on("popup", (q) => void q?.close().catch(() => {}));
    await p.setRequestInterception(true);
    p.on("request", async (r) => {
      try {
        const u = r.url(),
          ok =
            /^(data|blob):/.test(u) ||
            (["GET", "HEAD", "OPTIONS"].includes(r.method()) &&
              !["media", "eventsource"].includes(r.resourceType()) &&
              (await remote(u)));
        if (!r.isInterceptResolutionHandled())
          await (ok ? r.continue() : r.abort());
      } catch {
        await r.abort().catch(() => {});
      }
    });
    const res = await p
      .goto(g.url, {
        waitUntil: "domcontentloaded",
        timeout: slow ? 49000 : 28000,
      })
      .catch(() => null);
    if (res && res.status() >= 400) throw Error("HTTP " + res.status());
    if (!playable(p.url())) throw Error("unreachable");
    let best:
        { png: Buffer; score: number; weak: boolean; idx: number } | undefined,
      clicked = false,
      alert = "";
    let consecutive = 0;
    const steps = slow
      ? [4500, 4600, 6200, 7200, 8000, 10000, 12000, 13000]
      : [2700, 3300, 4400, 5500, 6800, 8500, 10000];
    for (let idx = 0; idx < steps.length; idx++) {
      await wait(steps[idx]);
      const info = await p.evaluate(() => ({
        title: document.title,
        text: document.body?.innerText.trim().slice(0, 950) || "",
        busy: Array.from(
          document.querySelectorAll(
            "progress,[aria-busy=true],[role=progressbar]",
          ),
        ).some((e) => e.getBoundingClientRect().width > 0),
        complete: document.readyState === "complete",
        canvas: Array.from(
          document.querySelectorAll("canvas,iframe,svg[viewBox]"),
        ).some((e) => e.getBoundingClientRect().width > 310),
        password: !!document.querySelector("input[type=password]"),
      }));
      if (info.password || denied.test(info.title + " " + info.text))
        throw Error("blocked");
      if (
        !playable(p.url()) ||
        new URL(p.url()).hostname !== new URL(g.url).hostname
      )
        alert = "redirect";
      if (!matchesTitle(g.title, info.title)) alert = "mismatch";
      const png = Buffer.from(
        await p.screenshot({ type: "jpeg", quality: 91 }),
      );
      const stat = await inspect(png);
      const isLoading = loading.test(info.text) || info.busy || !info.complete;
      if (!daily) writeFileSync(cache + "/" + g.id + "-" + idx + ".jpg", png);
      const score =
        stat.score + (idx > 0 ? (clicked ? 25 : 5) : 0) - (stat.weak ? 50 : 0);
      if (!stat.bad && !isLoading && (!best || score >= best.score - 2))
        best = { png, score, weak: stat.weak || !info.canvas, idx };
      if (!clicked && !isLoading && !alert && idx < steps.length - 2) {
        clicked = await startButton(p).catch(() => false);
        if (clicked) {
          consecutive = 0;
          continue;
        }
      }
      if (!isLoading && !stat.bad && !stat.weak) consecutive++;
      else consecutive = 0;
      if (consecutive >= 2 && idx >= (slow ? 2 : 1)) break;
    }
    if (!best) throw Error("blank-or-loading");
    const review = alert || (best.weak || consecutive < 2 ? "quality" : "");
    const path =
      review ||
      (db[g.id]?.taken &&
        db[g.id].url === g.url &&
        existsSync(out + "/" + g.id + ".webp") &&
        existsSync(out + "/" + g.id + "-sm.webp"))
        ? cache + "/" + g.id
        : out + "/" + g.id;
    await sharp(best.png)
      .webp({ quality: 84 })
      .toFile(path + ".tmp");
    renameSync(path + ".tmp", path + ".webp");
    await sharp(best.png)
      .resize(640, 360)
      .webp({ quality: 81 })
      .toFile(path + "-sm.tmp");
    renameSync(path + "-sm.tmp", path + "-sm.webp");
    return {
      score: best.score,
      reason: review || "frame-" + best.idx,
      status: review ? "review" : "ready",
      staged: path.startsWith(cache),
    } as const;
  } finally {
    clearTimeout(timeout);
    await ctx.close().catch(() => {});
  }
}
function record(g: Game, result: Partial<Shot>) {
  const now = new Date().toISOString(),
    old = db[g.id];
  db[g.id] = {
    url: g.url,
    attempted: now,
    status: "failed",
    reason: "error",
    ...result,
  };
  if (
    old?.url === g.url &&
    old.taken &&
    result.status !== "ready" &&
    existsSync(out + "/" + g.id + ".webp") &&
    existsSync(out + "/" + g.id + "-sm.webp")
  )
    db[g.id].taken = old.taken;
  else if (result.status === "ready") db[g.id].taken = now;
  save("data/shots.json", db);
  console.log(
    ++done + "/" + list.length,
    g.id,
    db[g.id].status,
    db[g.id].reason,
    Math.round((Date.now() - start) / 1000) + "s",
  );
}
async function worker() {
  let b: Browser | undefined;
  try {
    while (!stopping && next < list.length && Date.now() - start < limit) {
      const g = list[next++];
      try {
        if (!b?.connected)
          b = await puppeteer.launch({
            executablePath,
            headless: true,
            pipe: true,
            protocolTimeout: 50000,
            env: {
              PATH: process.env.PATH,
              HOME: process.env.HOME,
              LANG: "en_US.UTF-8",
              TMPDIR: process.env.TMPDIR,
            },
            args: [
              "--mute-audio",
              "--disable-notifications",
              "--disable-background-networking",
              "--disable-sync",
              "--disable-extensions",
              "--disable-quic",
              "--no-first-run",
            ],
          });
        const { staged, ...result } = await shoot(b, g);
        if (staged && result.status === "ready") {
          record(g, {
            status: "review",
            reason: "replacement",
            score: result.score,
          });
        } else record(g, result);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        record(g, {
          reason: /^(HTTP \d{3}|blocked|unreachable|blank-or-loading)$/.test(
            msg,
          )
            ? msg
            : "timeout-or-browser",
        });
        if (!daily) console.error(g.id, msg.slice(0, 100));
      }
    }
  } finally {
    await b?.close().catch(() => {});
  }
}
console.log("capture queue", list.length);
await Promise.all(
  Array.from(
    { length: Math.max(1, Math.min(6, Number(option("workers") || 3))) },
    worker,
  ),
);
console.log(
  "results",
  Object.values(db).reduce<Record<string, number>>(
    (o, r) => ((o[r.status] = (o[r.status] || 0) + 1), o),
    {},
  ),
);

// A remote game may keep a request alive beyond Chromium shutdown.
if (!next || done === next) process.exit(0);
