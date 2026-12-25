import { appendFileSync } from "node:fs";
import { read, pool, save } from "./common";
import { playables } from "../src/lib/playables";
import { checkMedia, discover, type Report } from "./sources/ad-reports";

const path = "data/ad-reports.json";
const previous = read<Report[]>(path, []);
const names = playables.map((ad) => ad.title);
const [markets, links] = await Promise.all([
  Promise.all([
    discover("国内", names, previous),
    discover("海外", names, previous),
  ]),
  pool(playables, 4, (ad) => checkMedia(ad)),
]);
const reports = markets.flatMap((m) => m.reports);
const known = new Set(previous.map((r) => r.url));
const media = new Set(markets.flatMap((m) => m.review.flatMap((r) => r.links)));
const problems = links.filter((l) => l.status !== "可访问");
const summary =
  [
    "### 广告素材巡检",
    ...markets.map(
      (m) =>
        "- " +
        m.market +
        "目录 · " +
        m.state +
        "，成功读取 " +
        m.review.filter((r) => r.available).length +
        " 份报告，新增 " +
        m.reports.filter((r) => !known.has(r.url)).length +
        " 个报告链接",
    ),
    "- 发现 " +
      media.size +
      " 条不重复的视频素材详情页线索，尚未核实播放权限和投放表现。",
    "- 检查 " +
      links.length +
      " 个已收录链接，" +
      problems.length +
      " 个需复核。保留原有案例。",
  ].join("\n") + "\n";
console.log(summary);
save("data/cache/ad-review.json", {
  at: new Date().toISOString(),
  markets,
  links,
});
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
if (!markets.some((m) => m.state === "正常"))
  throw Error("两地均无可用更新，保留旧报告");
save(path, reports);
