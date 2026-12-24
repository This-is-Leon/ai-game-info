import { Heart, ArrowUpRight, ChevronRight } from "lucide-react";
import type { Card, Game, PromptCard, Model } from "../lib/types";
import { photo, href, titleOf, subtitle } from "../lib/view";
export function Badge({ model }: { model: Model }) {
  return <span className="model">{model}</span>;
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
      <Heart size={large ? 20 : 18} strokeWidth={2} />
      {large && <span>收藏</span>}
    </button>
  );
}
export function GameCard({ item: g, reason }: { item: Game; reason?: string }) {
  const title = titleOf(g),
    sub = subtitle(g);
  return (
    <article
      className={
        "card game " +
        (g.image ? "visual" : "compact") +
        (reason ? " editorial" : "")
      }
    >
      <a href={href(g)} className="cardLink">
        {g.image && (
          <div className="shot">
            <img
              src={photo(g, !!reason)}
              data-shot="true"
              loading="lazy"
              alt=""
              width="640"
              height="360"
              style={{ objectPosition: g.focus }}
            />
          </div>
        )}
        <div className="cardBody">
          <h3>{title}</h3>
          <div className="meta">
            {sub && sub !== g.genre && <span>{sub}</span>}
            <span>{g.genre}</span>
            <Badge model={g.model} />
          </div>
          {g.promptIds.length > 0 && (
            <span className="hasPrompt">
              {g.canCopy ? "提示词可复制" : "查看提示词原帖"}
            </span>
          )}
          {reason && <p>{reason}</p>}
        </div>
      </a>
      <Save id={g.id} />
      <a
        className="quickPlay"
        href={g.url}
        target="_blank"
        rel="noopener noreferrer nofollow"
        aria-label={"立即试玩 " + title}
        data-visit={g.id}
      >
        <span>试玩</span>
        <ArrowUpRight size={19} />
      </a>
    </article>
  );
}
export function PromptItem({ item: p }: { item: PromptCard }) {
  return (
    <article className="card prompt">
      <a className="cardLink" href={href(p)}>
        <div className="meta">
          <Badge model={p.model} />
          <span>{p.language}</span>
        </div>
        <h3>{p.title}</h3>
        <p>{p.excerpt}</p>
        <div className="footline">
          <span>{p.kind}</span>
          <span>{p.count} 条</span>
          <span className={p.copyable ? "copyable" : ""}>
            {p.copyable ? "可复制" : "查看原帖"}
          </span>
          <ChevronRight size={16} />
        </div>
      </a>
      <Save id={p.id} />
    </article>
  );
}
export function Grid({ items }: { items: Card[] }) {
  return (
    <div
      className={
        "grid " + (items.every((i) => i.type === "prompt") ? "promptGrid" : "")
      }
    >
      {items.map((i) =>
        i.type === "game" ? (
          <GameCard key={i.id} item={i} />
        ) : (
          <PromptItem key={i.id} item={i} />
        ),
      )}
    </div>
  );
}
