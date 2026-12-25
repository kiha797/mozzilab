// 표 오른쪽에 붙는 창 (차트 서식 · 피벗 필드). 한 번에 하나만 연다
import { el, focusGrid } from "./hub.js";
let now = null;
export const paneId = () => now?.id || null;
export function closePane(id) { if (!now || (id && now.id !== id)) return; const n = now; now = null; n.root.remove(); document.getElementById("sheet").classList.remove("paned"); dispatchEvent(new Event("resize")); n.gone?.(); }
export function openPane(id, title, body, gone) {
  if (now?.id === id) { now.head.textContent = title; if (now.body.firstChild !== body) now.body.replaceChildren(body); return now; } closePane();
  const head = el("h2", {}, title), b = el("div", { class: "pb" }, body), root = el("aside", { class: "pane", "aria-label": title }, el("div", { class: "ph" }, head, el("button", { type: "button", class: "dx", "aria-label": "닫기", title: "닫기", onclick: () => { closePane(id); focusGrid(); } }, "×")), b);
  const host = document.getElementById("sheet"); host.append(root); host.classList.add("paned"); dispatchEvent(new Event("resize")); now = { id, head, body: b, root, gone }; return now;
}
