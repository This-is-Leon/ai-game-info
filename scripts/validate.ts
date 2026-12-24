import { read } from "./common";
import { merge, validate } from "./catalog";
import type { Feed, Catalog } from "../src/lib/types";
import { deepStrictEqual } from "node:assert";
const c = read<Catalog>("data/catalog.json", null!);
validate(c);
deepStrictEqual(
  JSON.parse(JSON.stringify(merge(read<Feed[]>("data/feeds.json", [])))),
  c,
);
console.log("已验证", c.games.length, "个游戏和", c.prompts.length, "组提示词");
