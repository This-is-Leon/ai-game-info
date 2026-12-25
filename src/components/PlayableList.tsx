import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Play, Search, X } from "lucide-react";
import type { Playable } from "../lib/playables";
import { matches, root } from "../lib/view";
import FilterSelect from "./FilterSelect";
import "../styles/playables.css";

const external = { target: "_blank", rel: "noopener noreferrer" };
const label = (ad: Playable) =>
  ad.media === "gif"
    ? "试玩动图"
    : ad.media === "bilibili"
      ? "B 站广告"
      : "广告视频";
function clock(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
export function matchesAd(ad: Playable, q: string) {
  return matches(
    [
      "可玩广告游戏 试玩广告",
      ad.title,
      ad.genre,
      ad.scope,
      ad.market,
      ad.metric,
      ad.source,
      ad.context,
      ad.platform,
      ad.mediaSource,
      label(ad),
    ].join(" "),
    q,
  );
}

function AdViewer({ ad, close }: { ad: Playable; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="ad-viewer"
      aria-labelledby="ad-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="ad-viewer-inner">
        <button className="ad-close" onClick={close} aria-label="关闭预览">
          <X size={20} />
        </button>
        <div className="ad-stage">
          {failed ? (
            <p>素材加载失败，请打开原链接查看。</p>
          ) : ad.media === "video" ? (
            <video
              controls
              playsInline
              autoPlay
              muted
              src={ad.mediaUrl}
              poster={root + ad.image}
              aria-label={ad.title + " 广告视频"}
              onError={() => setFailed(true)}
            />
          ) : ad.media === "gif" ? (
            <img
              src={ad.mediaUrl}
              alt={ad.title + " 试玩动图"}
              onError={() => setFailed(true)}
            />
          ) : (
            <a {...external} href={ad.mediaUrl}>
              <img src={root + ad.image} alt={ad.title + " 游戏画面"} />
              <span>
                <Play size={18} fill="currentColor" />去 B 站看广告
              </span>
            </a>
          )}
        </div>
        <section className="ad-details">
          <small>
            {ad.market} · {ad.genre} · {ad.scope}
          </small>
          <h2 id="ad-title">{ad.title}</h2>
          <div className="case-result">
            <strong>{ad.value}</strong>
            {ad.metric}
          </div>
          <p>{ad.context}</p>
          <small>{ad.period}</small>
          <a href={ad.sourceUrl} {...external}>
            {ad.source} · 数据来源 <ArrowUpRight size={14} />
          </a>
          {ad.mediaSourceUrl && ad.mediaSourceUrl !== ad.sourceUrl && (
            <p>
              上方为游戏样本统计。此条 {ad.platform} 广告由{" "}
              <a {...external} href={ad.mediaSourceUrl}>
                {ad.mediaSource}
              </a>{" "}
              收录，预估曝光 {ad.impressions?.toLocaleString("zh-CN")} 次。
              <small>
                {ad.firstSeen === ad.lastSeen
                  ? ad.firstSeen
                  : ad.firstSeen + " 至 " + ad.lastSeen}
              </small>
            </p>
          )}
          {ad.media === "bilibili" && (
            <p>视频为同款游戏的广告示例，投放数据来自单独的案例报告。</p>
          )}
          {ad.media === "gif" && <p>来源只公开了试玩过程动图。</p>}
          <a className="primary" {...external} href={ad.mediaUrl}>
            打开{label(ad)}原链接 <ArrowUpRight size={17} />
          </a>
          {ad.imageSource && (
            <a className="ad-credit" href={ad.imageSource} {...external}>
              游戏截图来源 <ArrowUpRight size={14} />
            </a>
          )}
        </section>
      </div>
    </dialog>
  );
}

export function PlayableRows({ items }: { items: Playable[] }) {
  const [selected, select] = useState<Playable>();
  return (
    <div className="case-list">
      {items.map((ad, i) => (
        <article className="case-row" id={ad.id} key={ad.id}>
          <a
            className="case-cover"
            href={ad.mediaUrl}
            {...external}
            aria-label={ad.title + " · 查看" + label(ad)}
            onClick={(e) => {
              if (
                ad.media === "bilibili" ||
                e.ctrlKey ||
                e.metaKey ||
                e.shiftKey ||
                e.altKey
              )
                return;
              e.preventDefault();
              select(ad);
            }}
          >
            <img
              width="560"
              height="400"
              loading={i < 4 ? "eager" : "lazy"}
              decoding="async"
              src={root + ad.image}
              alt={ad.title + " 游戏画面"}
            />
            <span className="case-watch">
              <Play fill="currentColor" size={14} />
              {ad.media === "video" ? "看广告" : label(ad)}
            </span>
            {ad.duration && (
              <span className="case-time">{clock(ad.duration)}</span>
            )}
          </a>
          <h3>
            <button onClick={() => select(ad)}>{ad.title}</button>
          </h3>
          <div className="case-meta">
            {ad.market} · {ad.genre} · {ad.scope}
          </div>
          <div className="case-result">
            <strong>{ad.value}</strong>
            {ad.metric}
          </div>
          <div className="case-links">
            <button
              onClick={() => select(ad)}
              aria-label={ad.title + " · 投放详情"}
            >
              投放详情
            </button>
            <a
              href={ad.mediaUrl}
              {...external}
              aria-label={ad.title + " · " + label(ad) + "原链接"}
            >
              {ad.media === "gif" ? "动图原链" : "视频原链"}{" "}
              <ArrowUpRight size={14} />
            </a>
          </div>
        </article>
      ))}
      {selected && <AdViewer ad={selected} close={() => select(undefined)} />}
    </div>
  );
}

export default function PlayableList({ items }: { items: Playable[] }) {
  const [{ market, q, format }, set] = useState({
    market: "",
    q: "",
    format: "",
  });
  useEffect(() => {
    const read = () => {
      const params = new URLSearchParams(location.search);
      const region = params.get("market"),
        type = params.get("format");
      set({
        market: region === "国内" || region === "海外" ? region : "",
        q: params.get("q") || "",
        format: type === "video" || type === "gif" ? type : "",
      });
    };
    read();
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  function filter(changes: { market?: string; q?: string; format?: string }) {
    const next = { market, q, format, ...changes };
    set(next);
    const params = new URLSearchParams(
      Object.entries(next).filter(([, v]) => v),
    );
    history.replaceState(
      null,
      "",
      location.pathname + (params.size ? "?" + params : ""),
    );
  }
  const results = items.filter((ad) => {
    const kind = ad.media === "gif" ? "gif" : "video";
    return (
      (!market || market === ad.market) &&
      (!format || format === kind) &&
      matchesAd(ad, q)
    );
  });
  return (
    <>
      <div className="filterRow case-controls">
        <label className="searchBox">
          <Search size={20} />
          <input
            type="search"
            value={q}
            placeholder="搜索游戏、玩法、平台或指标"
            aria-label="搜索可玩广告游戏"
            onChange={(e) => filter({ q: e.target.value })}
          />
        </label>
        <div className="pills">
          {["", "国内", "海外"].map((m) => (
            <button
              key={m}
              aria-pressed={market === m}
              onClick={() => filter({ market: m })}
            >
              {m || "全部市场"}
            </button>
          ))}
        </div>
        <FilterSelect
          label="素材形式"
          value={format}
          options={[
            ["", "全部素材"],
            ["video", "广告视频"],
            ["gif", "试玩动图"],
          ]}
          onChange={(v) => filter({ format: v })}
        />
        <span className="total" aria-live="polite">
          共 {results.length} 款游戏
        </span>
      </div>
      {results.length ? (
        <PlayableRows items={results} />
      ) : (
        <div className="empty">
          <h2>没有匹配的投放案例</h2>
          <button
            className="primary"
            onClick={() => filter({ q: "", market: "", format: "" })}
          >
            清除筛选
          </button>
        </div>
      )}
    </>
  );
}
