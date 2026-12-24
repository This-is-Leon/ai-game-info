import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { read } from "../scripts/common";
import {
  inspect,
  matchesTitle,
  loading,
  denied,
  publicIP,
  type Shots,
} from "../scripts/photo";
import { visibleSlots, recent, sortCards } from "../src/lib/selection";
import type { Catalog, Game } from "../src/lib/types";
import selection from "../data/manual/selection.json";
const games = read<Catalog>("data/catalog.json", null!).games;
const shots = read<Shots>("data/shots.json", {});
test("carousel shifts one position in either direction, including wrap and short pools", () => {
  assert.deepEqual(visibleSlots(10, 0), [0, 1, 2]);
  assert.deepEqual(visibleSlots(10, 1), [1, 2, 3]);
  assert.deepEqual(visibleSlots(10, 9), [9, 0, 1]);
  assert.deepEqual(visibleSlots(2, 1), [1, 0]);
  assert.deepEqual(visibleSlots(0, 0), []);
});
test("pinned editorial choices are distinct and use real screenshots", () => {
  const ids = [...selection.featured, ...Object.keys(selection.weekly)];
  assert.equal(new Set(ids).size, 13);
  for (const id of ids) {
    assert(shots[id].taken);
    assert(selection.pinned.includes(id));
  }
});
test("photo priority survives reverse date sort and daily variety respects chronology", () => {
  const game = games[0],
    dated = (day: string, id: string, model: Game["model"] = game.model) => ({
      ...game,
      id,
      added: day,
      model,
      image: "game.webp",
    });
  const other =
    game.model === "GPT-6.3 Astra" ? "Claude Opus 5.6" : "GPT-6.3 Astra";
  const list = [
    dated("2026-12-20", "a"),
    dated("2026-12-20", "b"),
    dated("2026-12-20", "c", other),
    dated("2026-12-19", "d", other),
    { ...dated("2026-12-24", "e"), image: undefined },
  ];
  assert.deepEqual(
    recent(list, new Set()).map((g) => g.id),
    ["a", "c", "b", "d"],
  );
  assert.deepEqual(
    recent(list, new Set(["a", "b"])).map((g) => g.id),
    ["c", "d"],
  );
  for (const old of [true, false])
    assert.equal(
      [...list].sort((a, b) => sortCards(a, b, old)).at(-1)?.id,
      "e",
    );
});
test("blank white, black, dim loaders and tiny status marks cannot become screenshots", async () => {
  for (const background of ["white", "black", "#111319", "#fafafa"]) {
    const img = await sharp({
      create: { width: 1440, height: 900, channels: 3, background },
    })
      .composite([
        {
          input: Buffer.from(
            '<svg width="60" height="5"><path d="M0 0h60v5H0Z" fill="orange"/></svg>',
          ),
        },
      ])
      .png()
      .toBuffer();
    assert((await inspect(img)).bad);
  }
  assert(loading.test("PREPARING FLIGHT"));
  assert(loading.test("正在加载资源"));
  assert(denied.test("Attention Required!"));
  assert(
    !matchesTitle("Morning Bridge Traffic Game", "Spider-Man – City Swing"),
  );
  assert(matchesTitle("Mossmere", "Mossmere · living miniature"));
});
test("capture requests reject non-public addresses", () => {
  for (const h of [
    "127.0.0.1",
    "::1",
    "169.254.169.254",
    "192.168.20.4",
    "10.0.0.4",
    "::ffff:127.0.0.1",
    "100.64.1.2",
  ])
    assert(!publicIP(h));
  assert(publicIP("1.1.1.1"));
});
