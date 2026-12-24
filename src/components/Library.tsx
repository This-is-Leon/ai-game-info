import { useEffect, useState } from "react";
import {
  Heart,
  History,
  Search,
  RotateCcw,
  Gamepad2,
  MessageSquareText,
} from "lucide-react";
import { sortCards } from "../lib/selection";
import { models, type Card } from "../lib/types";
import { matchText, records, root, write } from "../lib/view";
import { Grid } from "./Cards";
type Mode = "games" | "prompts" | "saved" | "search";
const initial = {
  q: "",
  model: "",
  genre: "",
  range: "",
  has: "",
  lang: "",
  kind: "",
  format: "",
  sort: "",
  tab: "",
  type: "",
};
type Filters = typeof initial;
function parse() {
  const p = new URLSearchParams(location.search);
  return {
    ...initial,
    ...Object.fromEntries(Object.keys(initial).map((k) => [k, p.get(k) || ""])),
  };
}
export default function Library({
  items,
  mode,
  today,
}: {
  items: Card[];
  mode: Mode;
  today: string;
}) {
  const [filters, set] = useState(initial),
    [n, count] = useState(24),
    [ids, choose] = useState<string[]>([]),
    [ready, start] = useState(false);
  const { q, model, genre, range, has, lang, kind, format, sort, tab, type } =
    filters;
  const saved = mode === "saved",
    historyView = tab === "recent",
    games = mode === "games",
    prompts = mode === "prompts";
  useEffect(() => {
    const load = () => {
      set(parse());
      start(true);
    };
    load();
    window.addEventListener("popstate", load);
    return () => window.removeEventListener("popstate", load);
  }, []);
  useEffect(() => {
    if (!saved) return;
    const read = () => choose(records(historyView ? "recent" : "saved"));
    read();
    window.addEventListener("collection", read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener("collection", read);
      window.removeEventListener("storage", read);
    };
  }, [historyView, saved]);
  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
    window.history.replaceState(
      null,
      "",
      location.pathname + (p.size ? "?" + p : ""),
    );
    const s = document.querySelector<HTMLInputElement>(".searchTop input");
    if (s && mode === "search") s.value = q;
  }, [filters, ready, mode, q]);
  function change(v: Partial<Filters>) {
    set({ ...filters, ...v });
    count(24);
  }
  const results = items.filter((i) => {
    if (
      (saved && !ids.includes(i.id)) ||
      (type && type !== i.type) ||
      (model && model !== i.model) ||
      !matchText(i, q)
    )
      return false;
    if (
      range &&
      Date.parse(today) - Date.parse(i.added) >= Number(range) * 86400000
    )
      return false;
    if (i.type === "game")
      return (
        (!genre || genre === i.genre) &&
        (!has ||
          (has === "可复制"
            ? i.canCopy
            : (has === "有提示词") === !!i.promptIds.length))
      );
    return (
      (!kind || kind === i.kind) &&
      (!lang || lang === i.language) &&
      (!format ||
        (format === "可复制"
          ? i.copyable
          : i.formats.some((f) => f.includes(format))))
    );
  });
  if (saved) results.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  else results.sort((a, b) => sortCards(a, b, sort === "最早收录"));
  const visible = results.slice(0, n);
  useEffect(() => {
    window.dispatchEvent(new Event("collection"));
  }, [n, filters, ids.length]);
  function select(field: keyof Filters, label: string, values: string[]) {
    return (
      <select
        aria-label={label}
        value={filters[field]}
        onChange={(e) => change({ [field]: e.target.value })}
      >
        <option value="">{label}</option>
        {values.map((v) => (
          <option value={v} key={v}>
            {field === "range" ? "近 " + v + " 天" : v}
          </option>
        ))}
      </select>
    );
  }
  const category = items.flatMap((i) => (i.type === "game" ? [i.genre] : []));
  const icon = games ? (
    <Gamepad2 />
  ) : prompts ? (
    <MessageSquareText />
  ) : saved ? (
    <Heart />
  ) : (
    <Search />
  );
  return (
    <div className="library">
      <header className="pageTitle">
        <h1>
          {icon}
          {games
            ? "游戏库"
            : prompts
              ? "提示词库"
              : saved
                ? "我的收藏"
                : "全站搜索"}
        </h1>
        {saved && (
          <div className="pills">
            <button
              aria-pressed={!historyView}
              onClick={() => change({ ...initial })}
            >
              已收藏
            </button>
            <button
              aria-pressed={historyView}
              onClick={() => change({ ...initial, tab: "recent" })}
            >
              <History size={16} />
              最近浏览
            </button>
          </div>
        )}
      </header>
      {prompts && (
        <aside className="prompt-guide">
          <img
            src={root + "art/lili-guide.webp"}
            alt="栗栗手持游戏机"
            width="93"
            height="152"
          />
          <div>
            <strong>想把点子做成游戏？</strong>
            <p>
              选一条「可复制」的提示词，试着把主角、场景和目标换成你的想法。
            </p>
          </div>
          <button
            type="button"
            aria-pressed={format === "可复制"}
            onClick={() =>
              change({ format: format === "可复制" ? "" : "可复制" })
            }
          >
            {format === "可复制" ? "显示全部形式" : "只看可复制"}
          </button>
        </aside>
      )}
      <div className="filters">
        <div className="filterRow">
          <label className="searchBox">
            <Search size={20} />
            <input
              type="search"
              aria-label="目录搜索"
              placeholder={
                games
                  ? "搜索游戏、作者、玩法"
                  : prompts
                    ? "搜索提示词、作者、关键词"
                    : "搜索游戏和提示词"
              }
              value={q}
              onChange={(e) => change({ q: e.target.value })}
            />
          </label>
          <div className="pills">
            {["", ...models].map((m) => (
              <button
                key={m}
                aria-pressed={m === model}
                onClick={() => change({ model: m })}
              >
                {m || "全部模型"}
              </button>
            ))}
          </div>
        </div>
        <div className="filterRow controls">
          {games && (
            <>
              {select("genre", "全部玩法", [...new Set(category)])}
              {select("range", "全部时间", ["1", "3", "7", "30"])}
              {select("has", "提示词状态", ["有提示词", "可复制", "无提示词"])}
            </>
          )}
          {prompts && (
            <>
              {select("kind", "全部用途", [
                "游戏制作",
                "开发流程",
                "追加指令",
                "复用模板",
              ])}
              {select("lang", "全部语言", [
                ...new Set(
                  items.flatMap((i) =>
                    i.type === "prompt" ? [i.language] : [],
                  ),
                ),
              ])}
              {select("format", "全部形式", [
                "可复制",
                "原文",
                "节选",
                "转录",
                "译版",
                "模板",
                "编辑版",
              ])}
            </>
          )}
          {!games && !prompts && (
            <select
              aria-label="内容类型"
              value={type}
              onChange={(e) => change({ type: e.target.value })}
            >
              <option value="">全部内容</option>
              <option value="game">游戏</option>
              <option value="prompt">提示词</option>
            </select>
          )}
          {!saved && select("sort", "最新收录", ["最早收录"])}
          <button className="plain" onClick={() => change({ ...initial, tab })}>
            <RotateCcw size={15} />
            重置
          </button>
          <span className="total" aria-live="polite">
            共 {results.length} {games ? "款游戏" : prompts ? "组提示词" : "项"}
          </span>
        </div>
      </div>
      {saved && historyView && ids.length > 0 && (
        <button className="plain clear" onClick={() => write("recent", [])}>
          清空浏览记录
        </button>
      )}
      {visible.length ? (
        <Grid items={visible} />
      ) : (
        <div className="empty">
          <img
            width="145"
            src={
              root +
              (saved && !ids.length
                ? historyView
                  ? "art/lili-play.webp"
                  : "art/lili-cake.webp"
                : "art/lili-search.webp")
            }
            alt="栗栗"
          />
          <h2>
            {saved && !ids.length
              ? historyView
                ? "还没开过一局？来看看最新游戏吧！"
                : "这里还空着呢。先去挑几款喜欢的游戏吧！"
              : "咦，这款我还没发现。换个关键词再找找？"}
          </h2>
          {saved && !ids.length ? (
            <a className="primary" href={root + "games/"}>
              去游戏库逛逛
            </a>
          ) : (
            <button
              className="primary"
              onClick={() => change({ ...initial, tab })}
            >
              清除筛选
            </button>
          )}
        </div>
      )}
      {results.length > n && (
        <button className="more" onClick={() => count(n + 24)}>
          加载更多
        </button>
      )}
    </div>
  );
}
