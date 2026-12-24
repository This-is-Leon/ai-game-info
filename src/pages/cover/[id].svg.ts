import type { APIRoute } from "astro";
import { readFileSync } from "node:fs";
import { games } from "../../lib/catalog";
import { gen } from "../../lib/view";
import { createHash } from "node:crypto";
const palettes = [
  ["#75d9ff", "#6cabfb", "#198cb9", "#1a559e"],
  ["#ffdfa0", "#ffa34e", "#ed6748", "#963459"],
  ["#a79cfe", "#ae71dc", "#7055c2", "#40318f"],
  ["#9ef2ce", "#58dfcc", "#25af9d", "#176a86"],
  ["#ffabd0", "#fa9e9e", "#de578c", "#90387c"],
  ["#96f0ff", "#fcdf9e", "#51b8ab", "#137f83"],
  ["#b0afff", "#819ff8", "#5066c5", "#293579"],
  ["#ffcab6", "#f783af", "#b75fbc", "#582a8f"],
];
const templates = gen.map((_, i) =>
  readFileSync("public/art/genre-" + i + ".svg", "utf8"),
);
export const getStaticPaths = () =>
  games.map((game) => ({ params: { id: game.id }, props: { game } }));
export const GET: APIRoute = ({ props: { game } }) => {
  const [key, x, y] = createHash("sha256").update(game.id).digest();
  let svg = templates[Math.max(0, gen.indexOf(game.genre))];
  const colors = palettes[key % palettes.length];
  let slot = 0;
  svg = svg
    .replace(/#[0-9a-f]{6}/gi, (c) =>
      c === "#ffefbb" || slot >= 4 ? c : colors[slot++],
    )
    .replace('cy="138"', 'cy="' + (90 + (y % 85)) + '"')
    .replace(/cx="(377|232)"/, 'cx="' + (110 + (x % 215)) + '"')
    .replace(
      "translate(300 178)",
      "translate(300 178) rotate(" + ((y % 21) - 10) + ")",
    );
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml" } });
};
