import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { merge, validate, guard } from "../scripts/catalog";
import {
  canonical,
  playable,
  safeLink,
  read,
  addDates,
} from "../scripts/common";
import {
  parseArcade,
  fromRows,
  retainFailures,
} from "../scripts/sources/momozi";
import { parseCase } from "../scripts/sources/github";
import { models, type Feed } from "../src/lib/types";
const feeds = read<Feed[]>("data/feeds.json", []),
  c = merge(feeds),
  arc = feeds.find((f) => f.source === "arcade")!;
test("real snapshots cover both models and all links are reciprocal", () => {
  validate(c);
  for (const model of models) {
    assert(c.games.some((i) => i.model === model));
    assert(c.prompts.some((i) => i.model === model));
  }
  assert(c.games.some((i) => i.promptIds.length));
  assert(
    c.prompts.some(
      (p) => p.rounds.length > 1 && p.rounds.every((r) => !!r.text),
    ),
  );
});
test("repository and directory overlap without duplicate games or prompts", () => {
  assert.deepEqual(merge([...feeds, ...feeds]), c);
  assert.equal(
    new Set(c.games.map((g) => canonical(g.url))).size,
    c.games.length,
  );
  assert.equal(
    canonical("https://EXAMPLE.com/a/index.html?utm_medium=x&level=5"),
    canonical("https://example.com/a?level=5"),
  );
  assert.notEqual(
    canonical("https://example.com/#/a"),
    canonical("https://example.com/#/b"),
  );
});
test("blocks unsafe URLs, portals, redirects and file downloads", () => {
  for (const t of [
    "javascript:alert(1)",
    "file:///path",
    "https://127.0.0.1",
    "https://[::1]",
    "https://0x7f000001",
    "https://host.local/",
    "https://user:pass@example.com",
    "https://host.lan",
    "https://localhost./",
  ])
    assert(!safeLink(t));
  for (const v of [
    "https://apps.apple.com/a",
    "https://example.com/x.apk",
    "https://x.com/1",
    "https://github.com/org/repo",
  ])
    assert(!playable(v));
});
test("static JSON only, malformed/truncated or executable input fails closed", () => {
  const data = JSON.stringify({
    meta: { gameCount: 1, promptCount: 0 },
    games: [{}],
    prompts: [],
  });
  assert.equal(
    parseArcade("window.ARCADE_DATA = " + data + ";").games.length,
    1,
  );
  assert.throws(() =>
    parseArcade("window.ARCADE_DATA = " + data + "; alert(1)"),
  );
  assert.throws(() =>
    parseArcade(
      "window.ARCADE_DATA = " + data.replace('gameCount":1', 'gameCount":2'),
    ),
  );
});
test("empty sources and steep drops are rejected before replacement", () => {
  assert.throws(() => guard({ ...arc, games: [] }, arc));
  assert.throws(() => guard({ ...arc, prompts: arc.prompts.slice(0, 1) }, arc));
  assert.doesNotThrow(() => guard(arc, arc));
  assert.equal(
    addDates({ ...structuredClone(arc), checked: "2030-01-01" }, arc).games[0]
      .discovered,
    arc.games[0].discovered,
  );
});
test("a failed link stays marked and unrecognized models are dropped", () => {
  const g = arc.games[0];
  const row = {
    ...g,
    note: "",
    status: "HTTP 403",
    entryType: "external",
    available: false,
  };
  assert.equal(
    fromRows(
      [{ ...row, available: true, status: "可玩", model: "other" }],
      "arcade",
      arc.checked,
    ).length,
    0,
  );
  assert.equal(
    retainFailures([], [row], arc, arc.checked)[0].status,
    "访问异常",
  );
  assert.equal(retainFailures([], [], arc, arc.checked).length, 0);
});
test("source-only prompts keep a reference, never a made-up transcript", () => {
  for (const p of c.prompts)
    for (const r of p.rounds) assert.equal(Boolean(r.basis), Boolean(r.text));
  const edit = structuredClone(c);
  edit.games[0].promptIds.push("missing");
  assert.throws(() => validate(edit));
});
test("EvalCases requires matching model, original post, game category and actual play URL", () => {
  const doc = [
    "# Example game",
    "| Category | [Games](category) |",
    "| Model | [Claude Opus 5.6](link) |",
    "Playable demo",
    "[Output link](https://example.com/demo)",
    "[Original post](https://example.com/post) added to EvalCases on 2026-12-24",
  ].join(String.fromCharCode(10));
  assert(parseCase(doc, models[1], "demo", arc.checked));
  assert(!parseCase(doc, models[0], "demo", arc.checked));
  assert(
    !parseCase(
      doc.replace("Output link", "View"),
      "Claude Opus 5.6",
      "demo",
      arc.checked,
    ),
  );
});
test("public snapshot contains only display fields", () => {
  assert(
    !/"(prompt_text|model_evidence|source_archive|source_image_local)":/.test(
      readFileSync("data/catalog.json", "utf8"),
    ),
  );
});
