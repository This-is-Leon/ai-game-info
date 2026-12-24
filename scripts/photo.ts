import sharp from "sharp";
import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";
import { safeLink } from "./common";
export type Shot = {
  url: string;
  attempted: string;
  status: "ready" | "review" | "failed";
  reason: string;
  taken?: string;
  score?: number;
};
export type Shots = Record<string, Shot>;
export function publicIP(address: string) {
  return (
    ipaddr.isValid(address) && ipaddr.process(address).range() === "unicast"
  );
}
const dns = new Map<string, Promise<boolean>>();
export function remote(url: string) {
  if (!safeLink(url)) return false;
  const host = new URL(url).hostname;
  if (!dns.has(host))
    dns.set(
      host,
      lookup(host, { all: true })
        .then((a) => a.length > 0 && a.every((x) => publicIP(x.address)))
        .catch(() => false),
    );
  return dns.get(host)!;
}
export const denied =
  /attention required|cloudflare ray id|verify (?:you are|that you)|checking your browser|just a moment\.\.\.|verify you're human|captcha challenge|access denied|forbidden|page not found|404: not found|sign in to continue|please log in to|human verification|无法访问此网站|安全验证|登录后继续|requires webgl|webgl (?:is )?(?:not supported|unavailable)|error creating webgl|application error: a client|failed to load game/i;
export const loading =
  /(?:^|\s)(?:loading|preparing|initializing|downloading|compiling shaders)\b|加载中|正在加载|正在载入|正在初始化|资源载入|ローディング|(?:loading|加载|载入).{0,35}\d+%/i;
// Pixel data is checked separately. Text can be absent in WebGL loaders.
export async function inspect(png: Buffer) {
  const raw = await sharp(png)
    .resize(144, 90, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer();
  const histogram = new Map<number, number>();
  let light = 0,
    sq = 0,
    edge = 0,
    black = 0,
    white = 0;
  const tiles = new Set<number>();
  for (let i = 0; i < raw.length; i += 3) {
    const r = raw[i],
      g = raw[i + 1],
      b = raw[i + 2],
      l = (r + 2 * g + b) / 4;
    if (l < 17) black++;
    if (l > 240) white++;
    const x = (i / 3) % 144,
      y = Math.floor(i / 432);
    if (x > 0 && Math.abs(g - raw[i - 2]) > 12)
      tiles.add(Math.floor(x / 24) + Math.floor(y / 18) * 6);
    light += l;
    sq += l * l;
    const v = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    histogram.set(v, (histogram.get(v) || 0) + 1);
    if (i > 0 && Math.abs(g - raw[i - 2]) > 14) edge++;
  }
  const n = raw.length / 3,
    stdev = Math.sqrt(sq / n - (light / n) ** 2),
    flat = Math.max(...histogram.values()) / n,
    detail = edge / n,
    colors = histogram.size;
  return {
    bad:
      flat > 0.88 ||
      stdev < 7 ||
      colors < 12 ||
      black / n > 0.91 ||
      white / n > 0.91 ||
      tiles.size < 3,
    weak:
      flat > 0.62 ||
      stdev < 18 ||
      detail < 0.018 ||
      colors < 46 ||
      black / n > 0.65 ||
      white / n > 0.68 ||
      tiles.size < 13,
    score: Math.round(
      80 * (1 - flat) + 45 * Math.min(0.28, detail) + Math.min(colors / 8, 17),
    ),
  };
}

// Dialog titles are often localized. Only flag strong name disagreements.
export function matchesTitle(title: string, actual: string) {
  const tokens = (s: string) =>
    s
      .normalize("NFKD")
      .toLowerCase()
      .match(/[a-z]{4,}/g)
      ?.filter(
        (word) =>
          ![
            "game",
            "play",
            "games",
            "browser",
            "with",
            "from",
            "made",
            "opus",
            "astra",
            "online",
          ].includes(word),
      ) || [];
  const a = tokens(title),
    b = tokens(actual);
  return a.length < 2 || b.length < 2 || a.some((x) => b.includes(x));
}
