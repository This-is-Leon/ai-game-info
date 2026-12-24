import { read, save, addDates } from "./common";
import { arcade, repository } from "./sources/momozi";
import { evalcases, github } from "./sources/github";
import { guard, merge, validate } from "./catalog";
import { models, type Feed, type Source } from "../src/lib/types";
const at = new Date().toISOString(),
  last = read<Feed[]>("data/feeds.json", []);
const jobs: [Source, (t: string, before?: Feed) => Promise<Feed>][] = [
  ["arcade", arcade],
  ["repository", repository],
  ["eval-astra", (t, p) => evalcases(models[0], t, p)],
  ["eval-opus", (t, p) => evalcases(models[1], t, p)],
  ["github", github],
];
const report: { source: string; state: string; note: string }[] = [];
const values = await Promise.all(
  jobs.map(async ([source, run]) => {
    const before = last.find((f) => f.source === source);
    try {
      const f = addDates(await run(at, before), before);
      guard(f, before);
      if (f.games.length) validate(merge([f]), true);
      console.log(source, f.games.length, "games", f.prompts.length, "groups");
      report.push({ source, state: "ok", note: "" });
      return f;
    } catch (error) {
      const note = error instanceof Error ? error.message : "请求失败";
      console.warn(source, note, "使用上次快照");
      report.push({ source, state: before ? "stale" : "missing", note });
      return before;
    }
  }),
);
save("data/cache/last-run.json", { at, report });
const feeds = values.filter((f): f is Feed => !!f);
const catalog = merge(feeds);
validate(catalog);
if (!feeds.some((f) => f.checked === at && f.source !== "github"))
  throw Error("所有内容来源均不可用，保留上次构建");
save("data/feeds.json", feeds);
save("data/catalog.json", catalog);
console.log(
  "发布",
  catalog.games.length,
  "款游戏",
  catalog.prompts.length,
  "组提示词",
  catalog.prompts.flatMap((p) => p.rounds).length,
  "条指令",
);
