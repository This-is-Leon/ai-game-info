import {
  Heart,
  Play,
  FileText,
  ChevronRight,
  MessageSquareText,
  Layers,
  Sparkles,
  Asterisk,
} from "lucide-react";
import type { Card, Game, PromptCard, Model } from "../lib/types";
import { cover, href } from "../lib/view";
export function Badge({ model }: { model: Model }) {
  const isA = model.startsWith("GPT");
  return (
    <span className={"badge " + (isA ? "astra" : "opus")}>
      {isA ? <Sparkles size={13} /> : <Asterisk size={16} />}
      {model}
    </span>
  );
}
export function Save({ id, large = false }: { id: string; large?: boolean }) {
  return (
    <button
      type="button"
      className={"save " + (large ? "large" : "")}
      data-save={id}
      aria-label="加入收藏"
      aria-pressed="false"
    >
      <Heart size={large ? 22 : 18} strokeWidth={2.5} />
      {large && <span>收藏</span>}
    </button>
  );
}
export function GameCard({
  item: g,
  priority = false,
}: {
  item: Game;
  priority?: boolean;
}) {
  const title =
    g.shortTitle ||
    g.title.split("（")[0].replace(/ Made with (?:Claude )?Opus 5\.6$/i, "");
  const labels = [
    g.genre,
    ...g.tags.filter(
      (t) => t !== g.genre && t !== "独立游戏" && t !== "浏览器",
    ),
  ];
  return (
    <article className="card game">
      <a href={href(g)} className="cardLink" title={g.title}>
        <div className="shot">
          <img
            src={g.image || cover(g)}
            data-fallback={cover(g)}
            loading={priority ? "eager" : "lazy"}
            width="600"
            height="350"
            referrerPolicy="no-referrer"
            alt={g.image ? title + " 游戏截图" : ""}
          />
          <Badge model={g.model} />
        </div>
        <div className="cardBody">
          <h3>{title}</h3>
          <div className="tags">
            {labels.slice(0, g.promptIds.length ? 2 : 3).map((t) => (
              <span key={t}>{t}</span>
            ))}
            {g.status === "访问异常" && <span>访问异常</span>}
            {g.promptIds.length > 0 && (
              <span className="hasPrompt">
                <MessageSquareText size={13} />
                提示词
              </span>
            )}
          </div>
        </div>
      </a>
      <Save id={g.id} />
      <a
        href={g.url}
        className="quickPlay"
        target="_blank"
        rel="noopener noreferrer nofollow"
        title="立即试玩"
        aria-label={"立即试玩 " + title}
        data-visit={g.id}
      >
        <Play size={16} fill="currentColor" />
      </a>
    </article>
  );
}
export function PromptItem({ item: p }: { item: PromptCard }) {
  return (
    <article className="card prompt">
      <a className="cardLink" href={href(p)}>
        <div className="promptHead">
          <Badge model={p.model} />
          <small>{p.language}</small>
        </div>
        <h3>{p.title}</h3>
        <p>{p.summary}</p>
        <div className="footline">
          <span>
            <FileText size={15} />
            {p.kind}
          </span>
          <span>
            <Layers size={15} />
            {p.count} 条
          </span>
          {p.copyable ? (
            <span className="copyable">可复制</span>
          ) : (
            <span>{p.formats[0].includes("节选") ? "节选" : "原帖"}</span>
          )}
          <ChevronRight size={18} />
        </div>
      </a>
      <Save id={p.id} />
    </article>
  );
}
export function Grid({
  items,
  priority = false,
}: {
  items: Card[];
  priority?: boolean;
}) {
  return (
    <div
      className={
        "grid " + (items.every((i) => i.type === "prompt") ? "promptGrid" : "")
      }
    >
      {items.map((i) =>
        i.type === "game" ? (
          <GameCard key={i.id} item={i} priority={priority} />
        ) : (
          <PromptItem key={i.id} item={i} />
        ),
      )}
    </div>
  );
}
