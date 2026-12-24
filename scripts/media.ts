import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  lstatSync,
} from "node:fs";
import sharp from "sharp";
import { read, save } from "./common";
import { inspect, type Shots, type Shot } from "./photo";
import type { Catalog } from "../src/lib/types";
import { execFileSync } from "node:child_process";
import { strict as assert } from "node:assert";
const games = read<Catalog>("data/catalog.json", null!).games;
const shots = read<Shots>("data/shots.json", {});
const path = "public/screens/",
  incoming = "data/cache/incoming/";
const mode = process.argv[2] || "validate";
const reasons =
  /^(?:HTTP [1-5][0-9][0-9]|unreachable|timeout-or-browser|blocked|quality|blank-or-loading|mismatch|redirect|replacement|frame-[0-9]+)$/;
function matches(g: { id: string; url: string }, record: Shot) {
  return (
    /^[a-z0-9-]+$/.test(g.id) &&
    record.url === g.url &&
    ["ready", "failed", "review"].includes(record.status) &&
    Number.isFinite(Date.parse(record.attempted))
  );
}
async function verify(dir: string, id: string, strict = false) {
  for (const suffix of [".webp", "-sm.webp"]) {
    const name = dir + id + suffix;
    const stats = lstatSync(name);
    assert(stats.isFile() && stats.size < 4_000_000, "invalid shot " + id);
    const bytes = readFileSync(name);
    const meta = await sharp(bytes, {
      limitInputPixels: 1440 * 900,
    }).metadata();
    const small = suffix.startsWith("-");
    assert(
      meta.format === "webp" &&
        meta.width === (small ? 640 : 1440) &&
        meta.height === (small ? 360 : 900) &&
        !meta.hasAlpha &&
        !meta.pages,
      "invalid format " + id,
    );
    const quality = await inspect(bytes);
    assert(
      !quality.bad && (!strict || small || !quality.weak),
      "empty frame " + id,
    );
  }
}
if (mode === "package") {
  const previous: Shots = JSON.parse(
    execFileSync("git", ["show", "HEAD:data/shots.json"], { encoding: "utf8" }),
  );
  mkdirSync(incoming, { recursive: true });
  const delta: Shots = {};
  for (const g of games) {
    const r = shots[g.id];
    if (!r || !matches(g, r) || r.attempted === previous[g.id]?.attempted)
      continue;
    if (r.status === "ready" && r.taken) {
      await verify(path, g.id);
      for (const suffix of [".webp", "-sm.webp"])
        copyFileSync(path + g.id + suffix, incoming + g.id + suffix);
    }
    delta[g.id] = r;
  }
  save(incoming + "result.json", delta);
  console.log("更新截图记录", Object.keys(delta).length);
} else if (mode === "import") {
  const incomingShots = read<Shots>(incoming + "result.json", {});
  const pinned = new Set(
    read<{ pinned: string[] }>("data/manual/selection.json", { pinned: [] })
      .pinned,
  );
  for (const g of games) {
    const r = incomingShots[g.id],
      old = shots[g.id];
    if (
      !r ||
      !matches(g, r) ||
      (old?.taken && old.url === g.url) ||
      (pinned.has(g.id) && old?.url === g.url) ||
      !reasons.test(r.reason) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(r.attempted)
    )
      continue;
    const row: Shot = {
      url: g.url,
      attempted: r.attempted,
      status: r.status,
      reason: r.reason,
    };
    if (row.status === "ready") {
      try {
        await verify(incoming, g.id, true);
        for (const suffix of [".webp", "-sm.webp"])
          copyFileSync(incoming + g.id + suffix, path + g.id + suffix);
        row.taken = r.attempted;
      } catch {
        row.status = "review";
        row.reason = "quality";
      }
    }
    shots[g.id] = row;
  }
  save("data/shots.json", shots);
} else if (mode === "approve") {
  const [id, file] = process.argv.slice(3),
    game = games.find((g) => g.id === id);
  assert(
    game && /^[a-z0-9-]+$/.test(id) && file,
    "approve requires game ID and local frame",
  );
  const buf = readFileSync(file);
  const frame = sharp(buf).resize(1440, 900);
  const full = await frame.clone().webp({ quality: 86 }).toBuffer();
  assert(!(await inspect(full)).bad, "不可使用空白画面");
  const small = await frame
    .clone()
    .resize(640, 360)
    .webp({ quality: 82 })
    .toBuffer();
  writeFileSync(path + id + ".webp", full);
  writeFileSync(path + id + "-sm.webp", small);
  const now = new Date().toISOString();
  shots[id] = {
    url: game.url,
    status: "ready",
    reason: "checked",
    attempted: now,
    taken: now,
  };
  save("data/shots.json", shots);
} else if (mode === "validate") {
  const summary: Record<string, number> = {
    ready: 0,
    failed: 0,
    review: 0,
    pending: 0,
  };
  let shown = 0;
  for (const g of games) {
    const r = shots[g.id];
    if (!r || r.url !== g.url) {
      summary.pending++;
      continue;
    }
    assert(matches(g, r));
    summary[r.status]++;
    if (r.status === "ready") assert(r.taken, "缺少截图日期 " + g.id);
    if (r.taken) {
      assert(Date.parse(r.taken));
      await verify(path, g.id);
      shown++;
    }
  }
  console.log("截图检查", summary, "本地实图", shown);
} else throw Error("unknown media command");
