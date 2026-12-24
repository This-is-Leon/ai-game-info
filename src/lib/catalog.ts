import data from "../../data/catalog.json";
import policy from "../../data/manual/policy.json";
import type { Catalog, Prompt, PromptCard } from "./types";
export const { games, prompts, updated } = data as Catalog;
export const picks = policy.editors.flatMap(
  (id) => games.find((g) => g.id === id) ?? [],
);
export const asCard = ({ rounds, ...p }: Prompt): PromptCard => ({
  ...p,
  count: rounds.length,
  copyable: rounds.some((r) => !!r.text),
  searchText: rounds.map((r) => r.label + " " + (r.text || "")).join(" "),
});
export const promptCards = prompts.map(asCard);
export const toPublic = (path = "") =>
  import.meta.env.BASE_URL.replace(/\/$/, "") + "/" + path;
