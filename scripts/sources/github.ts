import {
  request,
  playable,
  safeLink,
  game,
  save,
  canonical,
  digest,
  pool,
} from "../common";
import { models, type Game, type Feed, type Model } from "../../src/lib/types";
import policy from "../../data/manual/policy.json";
export function parseCase(
  doc: string,
  model: Model,
  slug: string,
  checked: string,
): Game | undefined {
  const url = doc.match(/\[Output link\]\((https:\/\/[^)]+)\)/)?.[1];
  const original = doc.match(/\[Original post\]\((https:\/\/[^)]+)\)/)?.[1];
  const title = doc.match(/^# ([^\n]+)/m)?.[1]?.trim();
  const added = doc.match(/added to EvalCases on (\d{4}-\d\d-\d\d)/)?.[1];
  if (
    !title ||
    !added ||
    !safeLink(original) ||
    !playable(url) ||
    !doc.includes("| Category | [Games]") ||
    !doc.includes("| Model | [" + model + "]") ||
    !/playable|play link|play here|play online|play the game|try (?:it|the game)|browser game|browser-based/i.test(
      doc,
    )
  )
    return;
  if (
    /not playable|not a game|no playable|no play link|unavailable|dead link|login required|no longer accessible/i.test(
      doc,
    )
  )
    return;
  const author = doc.match(/\| Author \| \[([^\]]+)\]/)?.[1] || "未署名";
  const source = model === models[0] ? "eval-astra" : "eval-opus";
  const item = game({
    id: source + "-" + digest(slug),
    title,
    model,
    author,
    added,
    checked,
    discovered: checked,
    url,
    tags: ["浏览器"],
    summary: "",
    status: /HTTP 200/i.test(doc) ? "页面可访问" : "待核验",
    links: [
      { source, url: original },
      { source, url: "https://www.evalcases.com/cases/" + slug },
    ],
  });
  item.summary =
    author + " 使用 " + model + " 制作的浏览器游戏。玩法与操作见作者原帖。";
  return item;
}
export async function evalcases(
  model: Model,
  checked: string,
  prev?: Feed,
): Promise<Feed> {
  const astra = model === models[0],
    source = astra ? "eval-astra" : "eval-opus",
    name =
      "evalcases/awesome-" +
      (astra ? "gpt-6-3-astra" : "claude-opus-5-6") +
      "-cases";
  const tree = JSON.parse(
    await request(
      "https://api.github.com/repos/" + name + "/git/trees/main?recursive=1",
    ),
  );
  if (tree.truncated || !Array.isArray(tree.tree)) throw Error("索引不完整");
  type Entry = { path: string; sha: string };
  const entries: Entry[] = tree.tree.filter(
    (i: Entry) =>
      /^cases\/[\w-]+\.md$/.test(i.path) &&
      /game|battl|surviv|playable|arcade|arena|racer|platformer|hockey|soccer|shooter|roguelike|rpg|racing|fps|puzzle|dungeon|runner|simulator|skate|drift|basketball|defense|flight-sim|golf|kart|maze/.test(
        i.path,
      ),
  );
  const blobs: Record<string, string> = {};
  let failed = 0;
  const old = new Map(prev?.games.map((g) => [g.id, g]));
  const rows = await pool(entries, 4, async (e) => {
    const slug = e.path.slice(6, -3),
      cached = old.get(source + "-" + digest(slug));
    if (prev?.blobs?.[slug] === e.sha) {
      blobs[slug] = e.sha;
      return cached ? { ...cached, checked } : undefined;
    }
    try {
      const doc = await request(
        "https://raw.githubusercontent.com/" +
          name +
          "/" +
          tree.sha +
          "/" +
          e.path,
      );
      blobs[slug] = e.sha;
      return parseCase(doc, model, slug, checked);
    } catch {
      failed++;
      return cached;
    }
  });
  if (failed > Math.max(2, entries.length / 4)) throw Error("案例文件下载异常");
  return {
    source,
    checked,
    revision: tree.sha,
    blobs,
    games: rows.filter((g): g is Game => !!g),
    prompts: [],
  };
}
export async function github(checked: string): Promise<Feed> {
  const games: Game[] = [];
  const candidates = [];
  const approved: string[] = policy.approvedRepositories;
  for (const model of models) {
    const q =
      '"' +
      model +
      '" game in:name,description,readme fork:false archived:false';
    const result = JSON.parse(
      await request(
        "https://api.github.com/search/repositories?q=" +
          encodeURIComponent(q) +
          "&per_page=50&sort=updated",
      ),
    );
    if (!result.items?.length) throw Error("GitHub 搜索无数据");
    for (const r of result.items) {
      if (
        !playable(r.homepage) ||
        !safeLink(r.html_url) ||
        !r.description ||
        !/(game|playable|游戏)/i.test(r.description) ||
        /awesome|list of|collection|benchmark/i.test(r.description)
      )
        continue;
      const explicit = r.description
        .toLowerCase()
        .includes(model.toLowerCase());
      candidates.push({
        model,
        explicit,
        repo: r.full_name,
        title: r.name,
        url: r.homepage,
        description: r.description,
      });
      if (!explicit || !approved.includes(r.full_name)) continue;
      games.push(
        game({
          id: "github-" + digest(canonical(r.homepage)),
          model,
          title: r.name,
          author: r.owner.login,
          summary: r.description,
          discovered: checked,
          checked,
          added: checked.slice(0, 10),
          published: r.created_at.slice(0, 10),
          tags: ["开源"],
          status: "待核验",
          url: r.homepage,
          links: [{ source: "github", url: r.html_url }],
        }),
      );
    }
  }
  save("data/cache/candidates.json", candidates);
  return { source: "github", checked, games, prompts: [] };
}
