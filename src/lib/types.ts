export const models = ["GPT-6.3 Astra", "Claude Opus 5.6"] as const;
export type Model = (typeof models)[number];
export type Source =
  "arcade" | "repository" | "eval-astra" | "eval-opus" | "github";
export type Link = { source: Source; url: string };
export type RecordBase = {
  id: string;
  title: string;
  author: string;
  model: Model;
  added: string;
  published?: string;
  discovered: string;
  checked: string;
  summary: string;
  links: Link[];
};
export type Game = RecordBase & {
  type: "game";
  shortTitle?: string;
  url: string;
  tags: string[];
  genre: string;
  image?: string;
  description?: string;
  teaser?: string;
  focus?: string;
  canCopy?: boolean;
  captureStatus?: "ready" | "failed" | "review" | "pending";
  capturedAt?: string;
  recommendation?: string;
  status: "已确认可玩" | "页面可访问" | "访问异常" | "待核验";
  role: string;
  promptIds: string[];
};
export type Round = {
  label: string;
  format: string;
  text?: string;
  url: string;
  basis?: string;
  ref: string;
};
export type Prompt = RecordBase & {
  type: "prompt";
  language: string;
  kind: string;
  formats: string[];
  rounds: Round[];
  gameIds: string[];
};
export type Catalog = { games: Game[]; prompts: Prompt[]; updated: string };
export type Feed = {
  source: Source;
  checked: string;
  revision?: string;
  games: Game[];
  prompts: Prompt[];
  blobs?: Record<string, string>;
};
export type DirectoryItem = Game | Prompt;
export type PromptCard = Omit<Prompt, "rounds"> & {
  count: number;
  searchText: string;
  excerpt: string;
  copyable: boolean;
};
export type Card = Game | PromptCard;
