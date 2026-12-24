import { createHash } from "node:crypto";
import { isIP } from "node:net";
import {
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  mkdirSync,
} from "node:fs";
import { models, type Game, type Model, type Feed } from "../src/lib/types";
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex").slice(0, 16);
export const isModel = (s: string): s is Model => models.some((m) => m === s);
export function safeLink(s: unknown): s is string {
  if (
    typeof s !== "string" ||
    !/^https:\/\//i.test(s) ||
    s.length > 2300 ||
    /[\s\\]/.test(s)
  )
    return false;
  try {
    const u = new URL(s),
      h = u.hostname.toLowerCase().replace(/\.$/, "");
    return (
      !u.username &&
      !u.password &&
      !u.port &&
      h.includes(".") &&
      !isIP(h) &&
      !h.includes(":") &&
      !/(^|\.)(local|localhost|internal|test|invalid|onion|lan|localdomain|arpa|nip\.io|sslip\.io)$/.test(
        h,
      )
    );
  } catch {
    return false;
  }
}
export function playable(s: unknown): s is string {
  return (
    safeLink(s) &&
    !/(^|\.)(github\.com|x\.com|twitter\.com|youtube\.com|youtu\.be|tiktok\.com|evalcases\.com|apps\.apple\.com|steampowered\.com|play\.google\.com|t\.co|bit\.ly|discord\.gg|drive\.google\.com|reddit\.com)$/i.test(
      new URL(s).hostname,
    ) &&
    !/[.](zip|dmg|exe|apk|mp4|gif|png|pdf|webp|jpg)(\?|$)/i.test(s)
  );
}
export function canonical(s: string) {
  const u = new URL(s);
  for (const k of [...u.searchParams.keys()])
    if (/^(utm_.+|fbclid|gclid|ref_src)$/i.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  u.pathname = u.pathname.replace(/\/index\.html?$/i, "/");
  return u.href.replace(/\/(?=[?#]|$)/, "");
}
export function genre(s: string) {
  return (
    (
      [
        [
          "竞速",
          "竞速|漂移|驾驶|赛车|速降|摩托|滑雪|滑板|rac(e|ing)|drive|drift",
        ],
        ["射击", "射击|枪战|弹幕|FPS|shooter"],
        ["解谜", "解谜|益智|迷宫|找规律|puzzle|maze"],
        [
          "策略",
          "卡牌|塔防|棋牌|策略|回合|战棋|防守|塔防|tower defense|围棋|跳棋|井字棋|五子棋|四子连|黑白棋|点格棋|moba|rts",
        ],
        [
          "模拟",
          "模拟|经营|放置|建造|钓鱼|小镇|农场|养成|模拟器|simulation|simulator|fishing|parking",
        ],
        [
          "动作",
          "动作|格斗|战斗|竞技|跑酷|生存|恐怖|闯关|boss|arena|fighter|action|survival|dungeon|platformer|平台游戏",
        ],
        [
          "冒险",
          "冒险|探索|飞行|RPG|世界|adventure|flight|flying|ruins|登山|剧情",
        ],
        [
          "体育",
          "体育|足球|篮球|棒球|高尔夫|hockey|soccer|skate|hockey|tennis|bmx|网球|dunk",
        ],
      ] as const
    ).find(([, match]) => new RegExp(match, "i").test(s))?.[0] || "休闲"
  );
}
export function role(s: string) {
  return /旧作|原作修复|旧项目|remaster|remake/i.test(s)
    ? "旧作改造"
    : /多模型|模型协作|人机协作|配合.*(模型|开发)|共同制作|联合完成|混用|共同开发/i.test(
          s,
        )
      ? "协作制作"
      : /独立制作|全程仅|独立完成|单模型完成|entirely made/i.test(s)
        ? "独立制作"
        : "参与制作";
}
export function game(
  input: Omit<Game, "role" | "genre" | "type" | "promptIds">,
): Game {
  const s = [input.title, ...input.tags].join(" ");
  return {
    ...input,
    type: "game",
    genre: genre(s),
    role: role(s + " " + input.summary),
    promptIds: [],
  };
}
export function read<T>(path: string, fallback: T): T {
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback;
}
export function save(path: string, v: unknown) {
  mkdirSync(path.substring(0, path.lastIndexOf("/")), { recursive: true });
  writeFileSync(
    path + ".tmp",
    JSON.stringify(v, null, 2) + String.fromCharCode(10),
  );
  renameSync(path + ".tmp", path);
}
export function addDates(next: Feed, previous?: Feed) {
  const before = new Map(
    [...(previous?.games || []), ...(previous?.prompts || [])].map((i) => [
      i.id,
      i.discovered,
    ]),
  );
  for (const item of [...next.games, ...next.prompts])
    item.discovered = before.get(item.id) || next.checked;
  return next;
}
export async function request(
  url: string,
  headers: Record<string, string> = {},
) {
  const host = new URL(url).hostname;
  if (
    ![
      "api.github.com",
      "raw.githubusercontent.com",
      "momozi1996.github.io",
    ].includes(host) ||
    !safeLink(url)
  )
    throw Error("非采集域名");
  if (host === "api.github.com" && process.env.GITHUB_TOKEN)
    headers = {
      ...headers,
      Authorization: "Bearer " + process.env.GITHUB_TOKEN,
    };
  const res = await fetch(url, {
    headers: { "User-Agent": "AI-Game-Atlas/2.0", ...headers },
    redirect: "error",
    signal: AbortSignal.timeout(22000),
  });
  if (!res.ok || !res.body) throw Error(host + " " + res.status);
  let size = 0;
  const buf = [];
  for await (const b of res.body) {
    size += b.length;
    if (size > 8_000_000) throw Error("响应过大");
    buf.push(b);
  }
  return Buffer.concat(buf).toString("utf8");
}
export async function pool<T, R>(
  items: T[],
  n: number,
  fn: (i: T) => Promise<R>,
) {
  let cursor = 0;
  const out: R[] = [];
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (cursor < items.length) {
        const i = cursor++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}
