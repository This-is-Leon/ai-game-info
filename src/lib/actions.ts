import { records, write } from "./view";
let timer: number;
function tip(message: string, saved = false) {
  const t = document.getElementById("notice")!;
  t.querySelector("span")!.textContent = message;
  t.querySelector("img")!.hidden = !saved;
  t.classList.add("visible");
  clearTimeout(timer);
  timer = window.setTimeout(() => t.classList.remove("visible"), 2000);
}
function mark() {
  const saved = records("saved");
  document.querySelectorAll<HTMLButtonElement>("[data-save]").forEach((b) => {
    const active = saved.includes(b.dataset.save!);
    b.setAttribute("aria-pressed", String(active));
    b.setAttribute("aria-label", active ? "取消收藏" : "加入收藏");
    b.title = active ? "取消收藏" : "加入收藏";
    const s = b.querySelector("span");
    if (s) s.textContent = active ? "已收藏" : "收藏";
  });
}
function visit(id?: string) {
  if (id)
    write(
      "recent",
      [id, ...records("recent").filter((x) => x !== id)].slice(0, 48),
    );
}
visit(document.body.dataset.visitPage);
mark();
window.addEventListener("storage", mark);
window.addEventListener("collection", mark);
window.addEventListener("pageshow", mark);
const search = document.querySelector<HTMLInputElement>(".searchTop input")!;
search.value = new URLSearchParams(location.search).get("q") || "";
window.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !e.ctrlKey &&
    !e.metaKey &&
    !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName)
  ) {
    e.preventDefault();
    search.focus();
  }
});
function fallback(node: EventTarget | null) {
  if (node instanceof HTMLImageElement && node.dataset.shot) {
    node.closest(".game")?.classList.add("compact");
    node.closest<HTMLElement>(".shot,.poster")?.setAttribute("hidden", "");
    node.closest(".gameDetail")?.classList.add("textOnly");
  }
}
document.addEventListener("error", (e) => fallback(e.target), true);
document.querySelectorAll<HTMLImageElement>("img[data-shot]").forEach((i) => {
  if (i.complete && !i.naturalWidth) fallback(i);
});
document.addEventListener("click", async (e) => {
  const el = (e.target as Element).closest<HTMLElement>("button,a");
  if (!el) return;
  const { save, copy, random, visit: id } = el.dataset;
  if (save) {
    const a = records("saved"),
      take = a.includes(save);
    const ok = write(
      "saved",
      take ? a.filter((i) => i !== save) : [save, ...a],
    );
    tip(
      ok ? (take ? "已取消收藏" : "已加入我的收藏") : "浏览器未允许保存收藏",
      ok && !take,
    );
    mark();
  }
  if (id) visit(id);
  if (random) {
    const list: string[] = JSON.parse(random);
    location.assign(list[Math.floor(Math.random() * list.length)]);
  }
  if (copy) {
    const nodes = [...document.querySelectorAll<HTMLElement>(copy)];
    const text = nodes
      .map((x) => x.textContent)
      .join(String.fromCharCode(10, 10));
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      tip(
        copy === "#mcp-config"
          ? "已复制 MCP 配置"
          : nodes.length > 1
            ? "已复制整组提示词"
            : "已复制提示词",
      );
    } catch {
      const range = document.createRange();
      range.selectNodeContents(nodes[0]);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      tip("剪贴板不可用，请手动复制");
    }
  }
});
