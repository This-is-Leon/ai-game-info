import adReports from "../../../../data/ad-reports.json";
import type { APIRoute } from "astro";
import { games, prompts, updated, toPublic } from "../../../lib/catalog";
import { playables } from "../../../lib/playables";

export const GET: APIRoute = ({ site }) => {
  const url = (path: string) => new URL(toPublic(path), site).href;
  return Response.json({
    version: 1,
    catalogUpdated: updated,
    attribution: url("about/"),
    games: games.map(
      ({
        id,
        title,
        shortTitle,
        genre,
        author,
        tags,
        description,
        model,
        added,
        url: playUrl,
        promptIds,
        canCopy,
        status,
        links,
        image,
      }) => ({
        type: "game",
        id,
        title,
        shortTitle,
        genre,
        author,
        tags,
        description,
        model,
        added,
        playUrl,
        promptIds,
        canCopy,
        status,
        links,
        image: image?.startsWith("https://")
          ? image
          : image
            ? url(image)
            : undefined,
        pageUrl: url("games/" + id + "/"),
      }),
    ),
    prompts: prompts.map(
      ({
        id,
        title,
        author,
        kind,
        language,
        model,
        formats,
        added,
        gameIds,
        rounds,
        links,
      }) => ({
        type: "prompt",
        id,
        title,
        author,
        kind,
        language,
        model,
        formats,
        added,
        gameIds,
        links,
        copyable: rounds.some((r) => !!r.text),
        rounds: rounds.map(({ label, format, text, basis, url }) => ({
          label,
          format,
          text,
          basis,
          url,
        })),
        pageUrl: url("prompts/" + id + "/"),
      }),
    ),
    adReports,
    playableAds: playables.map((ad) => ({
      ...ad,
      image: url(ad.image),
      type: "ad",
      pageUrl: url("playable-ads/#" + ad.id),
    })),
  });
};
