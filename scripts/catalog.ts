import type { Catalog, Feed, Game, Prompt } from "../src/lib/types";
import { safeLink, canonical, playable, isModel, digest } from "./common";
import captions from "../data/manual/captions.json";
import policy from "../data/manual/policy.json";
export function merge(feeds: Feed[]): Catalog {
  const games: Game[] = [],
    prompts: Prompt[] = [];
  const urls = new Map<string, Game>();
  const ids = new Map<string, Game>();
  const byAuthor = new Map<string, Game>();
  const seen = new Set<string>();
  const blocked: string[] = policy.blockedIds;
  const denied = new Set((policy.blockedUrls as string[]).map(canonical));
  for (const feed of feeds)
    for (const item of feed.games) {
      const k = canonical(item.url);
      if (blocked.includes(item.id) || denied.has(k)) continue;
      const authors =
        item.author.toLowerCase().replace(/[\s@]+/g, "") +
        "|" +
        item.model +
        "|" +
        item.title.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
      const sig =
        item.author !== "未署名" ? authors + "|" + item.links[0].url : k;
      const existing = urls.get(k) || byAuthor.get(sig);
      if (existing) {
        if (existing.model === item.model) {
          ids.set(item.id, existing);
          for (const link of item.links)
            if (!existing.links.some((l) => l.url === link.url))
              existing.links.push(link);
          if (item.published) existing.published ??= item.published;
          if (item.image) existing.image ??= item.image;
          if (existing.author === "未署名") existing.author = item.author;
        }
        continue;
      }
      if (ids.has(item.id)) throw Error("来源编号冲突 " + item.id);
      const g = structuredClone(item);
      g.promptIds = [];
      const cap = captions[g.id as keyof typeof captions];
      if (cap) {
        g.shortTitle = cap[0];
        g.genre = cap[1];
        g.tags = [cap[1], cap[2]];
        g.summary = cap[3];
      }
      games.push(g);
      ids.set(g.id, g);
      urls.set(k, g);
      byAuthor.set(sig, g);
    }
  for (const f of feeds)
    for (const row of f.prompts) {
      if (
        blocked.includes(row.id) ||
        row.rounds.some((r) => blocked.includes(r.ref))
      )
        continue;
      const key = digest(
        [
          row.author,
          row.model,
          row.title,
          ...row.rounds.map((r) => r.text || r.url),
        ].join("|"),
      );
      if (seen.has(key)) continue;
      seen.add(key);
      const p = structuredClone(row);
      p.gameIds = [
        ...new Set(
          row.gameIds.flatMap((id) => {
            const g = ids.get(id);
            return g?.model === p.model ? [g.id] : [];
          }),
        ),
      ];
      for (const id of p.gameIds) ids.get(id)!.promptIds.push(p.id);
      prompts.push(p);
    }
  const sort = (a: Game | Prompt, b: Game | Prompt) =>
    b.added.localeCompare(a.added) ||
    b.id.localeCompare(a.id, "en", { numeric: true });
  return {
    games: games.sort(sort),
    prompts: prompts.sort(sort),
    updated:
      feeds
        .filter((f) => f.source !== "github")
        .map((f) => f.checked)
        .sort()
        .at(-1) || "",
  };
}
export function validate(c: Catalog, partial = false) {
  if (
    !c.games.length ||
    (!partial && (!c.prompts.length || !Date.parse(c.updated)))
  )
    throw Error("目录缺失");
  const ids = new Set<string>();
  const urls = new Set<string>();
  for (const item of [...c.games, ...c.prompts]) {
    if (
      !item.title.trim() ||
      !isModel(item.model) ||
      !/^[-a-z0-9]+$/.test(item.id) ||
      ids.has(item.id) ||
      !item.links.length ||
      !item.links.every((l) => safeLink(l.url)) ||
      ![item.added, item.checked, item.discovered].every((t) =>
        Number.isFinite(Date.parse(t)),
      )
    )
      throw Error("条目无效 " + item.id);
    ids.add(item.id);
    if (item.type === "game") {
      if (
        !playable(item.url) ||
        urls.has(canonical(item.url)) ||
        (item.image &&
          item.image !==
            "https://momozi1996.github.io/ai-games/assets/screenshots/" +
              item.id +
              ".webp")
      )
        throw Error("入口异常 " + item.id);
      urls.add(canonical(item.url));
      for (const p of item.promptIds)
        if (
          !c.prompts.some(
            (x) =>
              x.id === p &&
              x.gameIds.includes(item.id) &&
              item.model === x.model,
          )
        )
          throw Error("提示词关联错误 " + p);
    } else {
      if (
        !item.rounds.length ||
        item.rounds.some((r) => !safeLink(r.url) || !!r.text !== !!r.basis)
      )
        throw Error("提示词来源异常 " + item.id);
      for (const g of item.gameIds)
        if (
          !c.games.some(
            (x) =>
              x.id === g &&
              x.promptIds.includes(item.id) &&
              x.model === item.model,
          )
        )
          throw Error("游戏关联错误 " + g);
    }
  }
}
export function guard(next: Feed, old?: Feed) {
  if (
    (!next.games.length && next.source !== "github") ||
    (next.source === "arcade" && !next.prompts.length)
  )
    throw Error("空结果");
  if (
    old &&
    (next.games.length < old.games.length * 0.7 ||
      next.prompts.length < old.prompts.length * 0.7 ||
      next.prompts.flatMap((p) => p.rounds).filter((r) => r.text).length <
        old.prompts.flatMap((p) => p.rounds).filter((r) => r.text).length * 0.7)
  )
    throw Error("条目数异常下降");
}
