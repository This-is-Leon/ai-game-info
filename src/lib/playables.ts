import videos from "../../data/manual/ad-videos.json";

type Campaign = {
  id: string;
  title: string;
  genre: string;
  market: "国内" | "海外";
  scope: string;
  metric: string;
  value: string;
  context: string;
  period: string;
  source: string;
  sourceUrl: string;
};

const wechat = {
  market: "国内",
  scope: "微信小游戏",
  source: "腾讯广告",
  period: "2024-10-15 披露",
  sourceUrl:
    "https://finance.sina.com.cn/roll/2024-10-15/doc-incsrzcp0952403.shtml",
} as const;
const us = {
  market: "海外",
  scope: "美国",
  source: "AdMapix",
  period: "截至 2026-08-19 的 30 天",
  metric: "预估试玩曝光",
  sourceUrl:
    "https://www.admapix.com/blog/ad-intelligence/century-games-ua-playbook-2026",
} as const;

const appGrowing = {
  market: "国内",
  scope: "微信小游戏",
  source: "AppGrowing",
  sourceUrl: "https://youcloud.com/report/s/jSLEcE9/",
  period: "2026-09-21 至 2026-10-08",
  metric: "素材检索命中",
} as const;

const campaigns: Campaign[] = [
  {
    ...appGrowing,
    id: "ad-winter",
    title: "无尽冬日",
    genre: "冰雪生存",
    value: "28,913 条",
    context:
      "在报告选取的 100 条相关素材中，55 条用熔炉温度和低温倒计时制造紧迫感。",
  },
  {
    ...appGrowing,
    id: "ad-water",
    title: "疯狂水世界",
    genre: "海上建造",
    value: "84,183 条",
    context:
      "监测期内，巨量引擎命中 76,208 条。典型广告从一块木筏开始，逐步搭起海上城镇。",
  },
  {
    ...appGrowing,
    id: "ad-ice",
    title: "三国：冰河时代",
    genre: "城建策略",
    value: "33,279 条",
    context: "在报告选取的 100 条相关素材中，60 条以冰原城建和种田经营为主题。",
  },
  {
    ...appGrowing,
    id: "ad-leap",
    title: "跃动小子",
    genre: "休闲闯关",
    value: "8,467 条",
    context:
      "巨量引擎占检索结果的 94.4%。常见广告用搭桥和拼图关卡邀请玩家挑战。",
  },
  {
    id: "ad-pixel-city",
    title: "指尖像素城",
    genre: "像素卡牌",
    market: "国内",
    scope: "B 站小游戏",
    metric: "投放 ROI",
    value: "+28%",
    context:
      "在激励视频广告位，试玩素材比传统视频的消耗能力高 34%，登顶平台试玩广告消耗榜。",
    source: "游戏茶馆",
    period: "2026-03-26 披露",
    sourceUrl: "https://youxichaguan.com/archives/192116",
  },
  {
    ...us,
    id: "ad-whiteout",
    title: "Whiteout Survival",
    genre: "生存策略",
    value: "19.63 亿",
    context: "监测的 15 条素材中，11 条是可玩广告，贡献了样本中 96% 的曝光。",
  },
  {
    ...wechat,
    id: "ad-shelter",
    title: "小小庇护所",
    genre: "塔防",
    metric: "单个试玩包日消耗",
    value: "10 万+",
    context: "这款塔防小游戏将 90% 的广告支出用于试玩广告。",
  },
  {
    id: "ad-triumph",
    title: "Triumph Arcade",
    genre: "休闲竞技",
    market: "海外",
    scope: "北美 iOS",
    metric: "首日 ROAS",
    value: "+85%",
    context:
      "广告主在 TikTok 上搭配试玩广告与智能出价。相比纯视频，首日广告支出回报提升 85%，第 7 天提升 80%。",
    source: "TikTok",
    period: "2025-11 · 投放 7 天",
    sourceUrl:
      "https://ads.tiktok.com/business/en/inspiration/triumph-arcade-playables",
  },
  {
    ...wechat,
    id: "ad-blocks",
    title: "球球积木世界",
    genre: "消除",
    metric: "试玩广告规模",
    value: "+18%",
    context: "升级试玩包后，试玩广告的消耗占总消耗的 90%。",
  },
  {
    ...us,
    id: "ad-smash",
    title: "Smash Fest!",
    genre: "物理破坏",
    value: "13.68 亿",
    period: "截至 2026-08-10 累计",
    context:
      "美国市场曝光最高的 15 条素材全部可玩。单条表现最好的素材投放了 58 天，预估曝光 2.61 亿次。",
    sourceUrl:
      "https://www.admapix.com/blog/ad-intelligence/smash-fest-ad-strategy-2026",
  },
  {
    ...us,
    id: "ad-tasty",
    title: "Tasty Travels",
    genre: "合并经营",
    value: "2.76 亿",
    context:
      "15 条素材中仅 7 条可玩，却占样本曝光的 77.1%。其中一条试玩素材就带来约 2 亿次曝光。",
  },
  {
    ...us,
    id: "ad-mahjong",
    title: "Mahjong Blast",
    genre: "麻将消除",
    value: "8,886 万",
    context:
      "Nebula Studio 的 9 条试玩素材占样本曝光的 92.7%，其余 6 条视频占 7.3%。",
    sourceUrl:
      "https://www.admapix.com/blog/ad-intelligence/mahjong-blast-ad-strategy-2026",
  },
];

export type Playable = Campaign & {
  image: string;
  imageSource?: string;
  media: "video" | "bilibili" | "gif";
  mediaUrl: string;
  mediaSource: string;
  mediaSourceUrl?: string;
  duration?: number;
  impressions?: number;
  platform?: string;
  firstSeen?: string;
  lastSeen?: string;
};

// A campaign's performance and a particular example video's reach have different scopes.
function campaignFor(clip: (typeof videos)[number]): Campaign {
  const report = campaigns.find((c) => c.id === clip.id);
  if (report) return report;
  const {
    id,
    title,
    genre,
    context,
    impressions,
    platform,
    firstSeen,
    lastSeen,
    mediaSource,
    mediaSourceUrl,
  } = clip;
  if (
    !title ||
    !genre ||
    !context ||
    !impressions ||
    !platform ||
    !firstSeen ||
    !lastSeen ||
    !mediaSourceUrl
  )
    throw new Error("Missing ad details: " + id);
  return {
    id,
    title,
    genre,
    context,
    market: "海外",
    scope: platform,
    source: mediaSource,
    sourceUrl: mediaSourceUrl,
    metric: "单条预估曝光",
    value: impressionLabel(impressions),
    period: firstSeen === lastSeen ? firstSeen : firstSeen + " 至 " + lastSeen,
  };
}
export function impressionLabel(count: number) {
  return count >= 1e8
    ? (count / 1e8).toFixed(2) + " 亿"
    : Math.round(count / 1e4).toLocaleString("zh-CN") + " 万";
}
export const playables: Playable[] = videos.map((clip) => {
  const { id, media } = clip;
  if (media !== "video" && media !== "gif" && media !== "bilibili")
    throw new Error("Unknown ad format: " + id);
  return {
    ...clip,
    ...campaignFor(clip),
    media,
    image: "ad-shots/" + id.slice(3) + ".webp",
  };
});
