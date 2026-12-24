import { useState, useEffect, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ArrowUpRight,
} from "lucide-react";
import type { Game } from "../lib/types";
import { visibleSlots } from "../lib/selection";
import { href, photo, titleOf } from "../lib/view";
export default function FeaturedCarousel({ items }: { items: Game[] }) {
  const [first, move] = useState(0),
    [paused, pause] = useState(false),
    [over, hover] = useState(false),
    [hidden, hide] = useState(false),
    [failed, drop] = useState<string[]>([]);
  const start = useRef<[number, number] | null>(null),
    swiped = useRef(false),
    mouse = useRef(false);
  const slides = items.filter((g) => !failed.includes(g.id)),
    len = slides.length,
    at = first % Math.max(len, 1);
  const running = !paused && !over && !hidden && len > 1;
  function shift(diff: number) {
    move((x) => (x + len + diff) % len);
  }
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reduced = () => {
      if (media.matches) pause(true);
    };
    const visibility = () => hide(document.hidden);
    reduced();
    visibility();
    document.addEventListener("visibilitychange", visibility);
    media.addEventListener("change", reduced);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      media.removeEventListener("change", reduced);
    };
  }, []);
  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(() => move((i) => (i + 1) % len), 6000);
    return () => clearTimeout(id);
  }, [running, first, len]);
  if (!len) return null;
  const positions = visibleSlots(len, at);
  return (
    <section
      className="hero"
      aria-roledescription="轮播图"
      aria-label="精选游戏"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") hover(true);
      }}
      onPointerLeave={() => hover(false)}
      onPointerDown={() => {
        mouse.current = true;
      }}
      onPointerUp={() => (mouse.current = false)}
      onPointerCancel={() => (mouse.current = false)}
      onFocus={(e) => {
        if (!mouse.current && !e.currentTarget.contains(e.relatedTarget))
          pause(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          pause(true);
          shift(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
    >
      <div
        className="stage"
        aria-live={running ? "off" : "polite"}
        onMouseDown={() => {
          swiped.current = false;
        }}
        onTouchStart={(e) => {
          swiped.current = false;
          start.current = [e.touches[0].clientX, e.touches[0].clientY];
        }}
        onTouchEnd={(e) => {
          if (!start.current) return;
          const dx = e.changedTouches[0].clientX - start.current[0],
            dy = e.changedTouches[0].clientY - start.current[1];
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            swiped.current = true;
            shift(dx < 0 ? 1 : -1);
          }
          start.current = null;
        }}
        onClickCapture={(e) => {
          if (swiped.current && e.detail !== 0) {
            e.preventDefault();
            swiped.current = false;
          }
        }}
      >
        {slides.map((game, i) => {
          const pos = positions.indexOf(i),
            main = pos === 0,
            previous = (at + len - 1) % len === i;
          const title = titleOf(game);
          return (
            <article
              key={game.id}
              className={
                "feature " +
                (pos < 0 ? (previous ? "prev" : "future") : "slot" + pos)
              }
              aria-hidden={pos < 0}
              aria-label={title}
              aria-roledescription="精选作品"
              data-game={game.id}
            >
              <a
                href={href(game)}
                tabIndex={pos < 0 ? -1 : 0}
                className="featureLink"
              >
                <img
                  src={photo(game, true)}
                  alt=""
                  fetchPriority={main ? "high" : pos > 0 ? "auto" : "low"}
                  loading={pos < 0 ? "lazy" : "eager"}
                  style={{ objectPosition: game.focus }}
                  onError={() => drop((list) => [...list, game.id])}
                />
                <div className="shade" />
                <div className="featureCopy">
                  {main && (
                    <div className="featureMeta">
                      {game.genre}
                      <i />
                      {game.model}
                    </div>
                  )}
                  <h2>{title}</h2>
                  <p>
                    {main ? game.description : game.teaser || game.description}
                  </p>
                </div>
              </a>
              {main && (
                <a
                  className="primary heroPlay"
                  target="_blank"
                  href={game.url}
                  data-visit={game.id}
                  rel="noopener noreferrer nofollow"
                >
                  立即试玩 <ArrowUpRight size={19} />
                </a>
              )}
            </article>
          );
        })}
      </div>
      <div className="carouselControls">
        <button type="button" aria-label="上一款" onClick={() => shift(-1)}>
          <ChevronLeft size={18} />
        </button>
        <div className="markers">
          {slides.map((g, i) => (
            <button
              type="button"
              key={g.id}
              aria-label={"切换至 " + titleOf(g)}
              aria-current={i === at ? "true" : undefined}
              onClick={() => move(i)}
            >
              <span />
            </button>
          ))}
        </div>
        <button type="button" aria-label="下一款" onClick={() => shift(1)}>
          <ChevronRight size={18} />
        </button>
        <button
          className="toggle"
          type="button"
          aria-label={paused ? "播放轮播" : "暂停轮播"}
          onClick={() => pause(!paused)}
        >
          {paused ? (
            <Play size={13} fill="currentColor" />
          ) : (
            <Pause size={13} fill="currentColor" />
          )}
        </button>
      </div>
    </section>
  );
}
