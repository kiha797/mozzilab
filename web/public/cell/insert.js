// 삽입 탭: 표 · 그림 · 도형 · 차트 · 링크 · 메모 · 기호, 그리고 차트/도형을 누르고 복사하는 일
import { pickFile } from "/app/js/office.js";
import { H, Oops, el, ico, book, sheet, run, svc, ids, sel, active, raw, box, FR, select, group, put, cellOf, win, field, choose, text, tabs, rangeIn, safe, toast, endEdit, editing, closeMenus, pop, absRef, readRef, setStyle, focusGrid, colName } from "./hub.js";
import { L, S, I, C, R, G } from "./ribbon.js";
import * as Hm from "./home.js";
import * as Ch from "./charts.js";
import * as Ui from "./chart-ui.js";
import * as Sh from "./shapes.js";
import { canvasBox, toPx, placed } from "./geo.js";
import { closePane, paneId } from "./pane.js";

H.on.closeMenus = closeMenus; H.on.opened = (t) => { H.ribbon?.setCtx(ctx() || [], true); H.ribbon?.go(t); };
const ctx = () => { const d = Ch.current(); return d ? (d.data?.mz?.k ? ["cdesign", "cformat"] : d.data?.mz?.sh ? ["cformat"] : null) : null; };

/* ───────── 그림 ───────── */
const read = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
export async function picture(f) {
  f ||= await pickFile("image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/bmp"); if (!f) return; if (!/^image\//.test(f.type)) throw new Oops("그림 파일이 아니에요."); let src = await read(f); const im = new Image(); im.src = src; try { await im.decode(); } catch { throw new Oops("그림을 읽을 수 없어요."); }
  let w = im.naturalWidth || 300, h = im.naturalHeight || 200; if (!/^image\/(png|jpeg|gif)$/.test(f.type)) { const c = el("canvas", { width: w, height: h }); c.getContext("2d").drawImage(im, 0, 0, w, h); src = c.toDataURL("image/png"); }                                     // 표 파일에 담을 수 있는 모양으로
  const k = Math.min(1, 640 / w, 480 / h); w = Math.round(w * k); h = Math.round(h * k); const a = active(), d = sheet(), p = FR(box(a.r, a.c)).getCell(), id = "img" + Date.now().toString(36);
  await run("sheet.command.insert-sheet-image", { unitId: book().getId(), drawings: [{ unitId: book().getId(), subUnitId: d.getSheetId(), drawingId: id, drawingType: 0, imageSourceType: "BASE64", source: src, anchorType: "1", ...placed({ left: p.startX, top: p.startY, width: w, height: h }) }] }); await Ch.pick(id);
}

/* ───────── 링크 ───────── */
const url = (t) => { t = t.trim(); return !t ? "" : /^(https?|mailto|ftp|tel):/i.test(t) ? t : /^[^\s@/]+@[^\s@/]+\.\w+$/.test(t) ? "mailto:" + t : "https://" + t; };
export async function link() {
  await endEdit(); const a = active(), s = sheet(), o = raw(a.r, a.c), old = o?.p?.body?.customRanges?.find((x) => x.rangeType === 0), now = old?.properties?.url || "", shown = o?.p?.body ? o.p.body.dataStream.replace(/\r\n$/, "") : FR(box(a.r, a.c)).getDisplayValue() || "", m = /^#gid=([^&]+)(?:&range=(.+))?$/.exec(now); let label = shown, kind = m ? 1 : /^mailto:/i.test(now) ? 2 : 0, web = kind ? "" : now, sid = m?.[1] || s.getSheetId(), at = m?.[2] || "A1", mail = kind === 2 ? now.replace(/^mailto:/i, "").split("?")[0] : "", subj = kind === 2 ? decodeURIComponent(/subject=([^&]*)/.exec(now)?.[1] || "") : "";
  const w = tabs([["웹 페이지", field("주소", text(web, (v) => { web = v; kind = 0; }, { placeholder: "https://", autofocus: true }))], ["이 문서", el("div", {}, field("시트", choose(book().getSheets().map((x) => [x.getSheetId(), x.getSheetName()]), sid, (v) => { sid = v; kind = 1; })), field("셀 참조 입력", text(at, (v) => { at = v; kind = 1; })))], ["전자 메일 주소", el("div", {}, field("전자 메일 주소", text(mail, (v) => { mail = v; kind = 2; })), field("제목", text(subj, (v) => { subj = v; kind = 2; })))]]); w.go(kind); [...w.querySelectorAll(".dtabs button")].forEach((b, i) => b.addEventListener("click", () => { kind = i; }));
  const r = await win(old ? "하이퍼링크 편집" : "하이퍼링크 삽입", el("div", {}, field("표시할 텍스트", text(label, (v) => { label = v; })), w), [...(old ? [["링크 제거", "del", "ln"]] : []), ["확인", () => { if (kind === 1 && !readRef(at)) { toast("셀 주소를 알아볼 수 없어요. 예: B5"); return false; } if ((kind === 0 && !web.trim()) || (kind === 2 && !mail.trim())) { toast("주소를 적어 주세요."); return false; } return true; }, "main"], ["취소", null]]); if (!r) return;
  if (r === "del") return Hm.clear.links(); const to = kind === 1 ? `#gid=${sid}&range=${at.toUpperCase().replace(/\$/g, "")}` : kind === 2 ? `mailto:${mail.trim()}${subj ? "?subject=" + encodeURIComponent(subj) : ""}` : url(web);
  return group(async () => { if (old) await run("sheets.command.cancel-hyper-link", { ...ids(), row: a.r, column: a.c, id: old.rangeId }); await s.getRange(a.r, a.c).setHyperLink(to, label || (kind === 1 ? at : kind === 2 ? mail : web)); });
}
H.on.link = link;

/* ───────── 메모 ───────── */
export const note = () => run("sheet.operation.add-note-popup", { trigger: "ribbon" }); H.on.note = note;

/* ───────── 기호 ───────── */
const SYM = [["자주 쓰는", "※ ★ ☆ ○ ● ◎ ◇ ◆ □ ■ △ ▲ ▽ ▼ → ← ↑ ↓ ↔ 〓 ◁ ◀ ▷ ▶ ♤ ♠ ♡ ♥ ♧ ♣ ⊙ ◈ ▣ ◐ ◑ ☎ ☏ ☜ ☞ ✓ ✔ ✕ ✗ ☑ ☐ ① ② ③ ④ ⑤ ⑥ ⑦ ⑧ ⑨ ⑩ ⑪ ⑫ ⑬ ⑭ ⑮"], ["통화 · 단위", "₩ $ € £ ¥ ¢ ₿ % ‰ ℃ ℉ ° ′ ″ ㎜ ㎝ ㎞ ㎡ ㎥ ㎖ ㎗ ℓ ㎘ ㏄ ㎎ ㎏ ㏈ ㎐ ㎑ ㎒ ㎾ Ω ㏊ № ℡ ㈜ ™ © ®"], ["수학", "+ − × ÷ = ≠ ≒ ≈ ≡ < > ≤ ≥ ± ∓ ∞ √ ∛ ∑ ∏ ∫ ∬ ∂ ∇ ∴ ∵ ∠ ⊥ ∥ ∈ ∉ ⊂ ⊃ ⊆ ⊇ ∪ ∩ ∧ ∨ ¬ ⇒ ⇔ ∀ ∃ ½ ⅓ ⅔ ¼ ¾ ⅛ ¹ ² ³ ⁴ ₁ ₂ ₃"], ["화살표 · 괄호", "→ ← ↑ ↓ ↔ ↕ ↗ ↘ ↙ ↖ ⇒ ⇐ ⇑ ⇓ ⇔ ➔ ➜ ➤ 「 」 『 』 【 】 〔 〕 〈 〉 《 》 « » “ ” ‘ ’ … · • – — ‐ ~ ¶ § † ‡"], ["그리스 · 로마", "Α Β Γ Δ Ε Ζ Η Θ Ι Κ Λ Μ Ν Ξ Ο Π Ρ Σ Τ Υ Φ Χ Ψ Ω α β γ δ ε ζ η θ ι κ λ μ ν ξ ο π ρ σ τ υ φ χ ψ ω Ⅰ Ⅱ Ⅲ Ⅳ Ⅴ Ⅵ Ⅶ Ⅷ Ⅸ Ⅹ ⅰ ⅱ ⅲ ⅳ ⅴ"]];
export async function symbol() {
  await endEdit(); let c = ""; const big = el("div", { class: "symb" }, "\u00a0"), grid = (l) => () => el("div", { class: "syms" }, l.split(" ").map((x) => el("button", { type: "button", onclick: (e) => { c = x; big.textContent = x; for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); }, ondblclick: () => ins(x) }, x)));
  const ins = async (x) => { if (!x) return toast("기호를 하나 골라 주세요."); const a = active(), o = raw(a.r, a.c); if (o?.f || o?.si) return toast("수식이 있는 칸에는 넣을 수 없어요."); await put({ [a.r]: { [a.c]: cellOf(String(o?.p?.body ? o.p.body.dataStream.replace(/\r\n$/, "") : o?.v ?? "") + x) } }); };
  await win("기호", el("div", { class: "symw" }, tabs(SYM.map(([t, l]) => [t, grid(l)])), big), [["삽입", async () => { await ins(c); return false; }, "main"], ["닫기", null]], { wide: 560 });
}

/* ───────── 차트 · 도형 누르기 ───────── */
let clipObj = null; const MARK = "\u2063MozziCell\u2063";
export const objCopy = (cut) => { const d = Ch.current(); if (!d) return false; clipObj = { mz: structuredClone(d.data.mz), w: d.transform.width, h: d.transform.height }; navigator.clipboard?.writeText(MARK).catch(() => {}); if (cut) Ui.remove(d); return true; };
export const objPaste = async () => { if (!clipObj) return false; const a = active(), p = FR(box(a.r, a.c)).getCell(), m = structuredClone(clipObj.mz); if (m.own) m.own = sheet().getSheetId(); await Ch.insert(m, { width: clipObj.w, height: clipObj.h, at: { left: p.startX + 8, top: p.startY + 8 } }); return true; };
export const objForget = () => { clipObj = null; };
Object.assign(H.on, { objCopy, objPaste, objForget, objHeld: () => !!clipObj, objPane: () => { if (!Ch.current()) return false; Ui.pane(); return true; } });
const at = (x, y) => { const b = canvasBox(), l = Ch.drawings().filter((d) => d.transform && !d.hidden), o = svc("ISheetDrawingService").getDrawingOrder(book().getId(), sheet().getSheetId()) || []; if (x < b.left || y < b.top || x > b.right || y > b.bottom) return null; l.sort((p, q) => o.indexOf(q.drawingId) - o.indexOf(p.drawingId)); return l.find((d) => { const p = toPx(d.transform.left, d.transform.top); return x - b.left >= p.x && y - b.top >= p.y && x - b.left <= p.x + d.transform.width * p.z && y - b.top <= p.y + d.transform.height * p.z; }) || null; };
export function objects() {
  const DM = svc("IDrawingManagerService"), host = document.getElementById("sheet"); let before = null, pos = null;
  DM.focus$.subscribe((l) => { const d = l?.length === 1 && l[0].data?.mz ? l[0] : null, old = Ch.current()?.drawingId; Ch.choose(d); if (d?.drawingId !== old) Ui.setEl("area"); if (!d) closePane("chart"); else if (paneId() === "chart" && d.drawingId !== old) Ui.pane(); H.on.show?.(); });
  host.addEventListener("pointerdown", (e) => { if (e.target.tagName !== "CANVAS") return; before = Ch.current()?.drawingId || null; pos = [e.clientX, e.clientY]; }, true);
  host.addEventListener("click", (e) => { const d = Ch.current(); if (e.target.tagName !== "CANVAS" || !d || before !== d.drawingId || !pos || Math.hypot(e.clientX - pos[0], e.clientY - pos[1]) > 3) return; const k = Ch.hit(d, e.clientX, e.clientY); if (k) Ui.setEl(k); }, true);
  host.addEventListener("dblclick", (e) => { const d = Ch.current(); if (e.target.tagName !== "CANVAS" || !d) return; const k = Ch.hit(d, e.clientX, e.clientY); if (!k) return; e.stopPropagation(); if (!d.data.mz.k) return Sh.edit(); Ui.setEl(k); Ui.openAt(Ui.selectedEl()); }, true);
  host.addEventListener("contextmenu", (e) => { if (e.target.tagName !== "CANVAS") return; const d = at(e.clientX, e.clientY); if (!d) return; e.preventDefault(); e.stopPropagation(); safe(async () => { if (Ch.current()?.drawingId !== d.drawingId) await Ch.pick(d.drawingId); if (d.data?.mz) { const k = Ch.hit(d, e.clientX, e.clientY); if (k) Ui.setEl(k); Ui.chartMenuAt({ x: e.clientX, y: e.clientY }); } else H.on.picMenu({ x: e.clientX, y: e.clientY }, d); })(); }, true);
  addEventListener("paste", (e) => { if (!clipObj || editing() || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const t = e.clipboardData?.getData("text/plain"); if (t && t !== MARK) return; e.preventDefault(); e.stopImmediatePropagation(); safe(objPaste)(); }, true);
}
H.on.objAt = at; H.on.picMenu = (p, d) => pop(p, [{ t: "잘라내기", ic: "cut", key: "Ctrl+X", on: () => run("univer.command.cut") }, { t: "복사", ic: "copy", key: "Ctrl+C", on: () => run("univer.command.copy") }, { t: "그림 삭제", key: "Delete", on: () => Ui.remove(d) }, null, { t: "맨 앞으로 가져오기", on: () => run("sheet.command.set-drawing-arrange", { unitId: d.unitId, subUnitId: d.subUnitId, drawingIds: [d.drawingId], arrangeType: 2 }) }, { t: "맨 뒤로 보내기", on: () => run("sheet.command.set-drawing-arrange", { unitId: d.unitId, subUnitId: d.subUnitId, drawingIds: [d.drawingId], arrangeType: 3 }) }]);

/* ───────── 탭 ───────── */
export const insertTab = (extra) => [
  G("tbl", "표", "32/table", [...(extra.pivot || []), L("32/table", "표", () => Hm.makeTable(), null, { kt: "T", key: "Ctrl+T" })]),
  G("ill", "일러스트레이션", "32/picture", [L("32/picture", "그림", () => picture(), null, { kt: "P" }), L("32/shapes", "도형", null, Sh.shapeMenu, { kt: "SH", mcls: "tiled" })]),
  G("cht", "차트", "32/chart-rec", [L("32/chart-rec", "추천\n차트", () => Ui.allCharts(), null, { kt: "R" }), R([I("chart-column", "세로 막대형 차트 삽입", null, Ui.chartMenu("column"), { kt: "C1", mcls: "tiled" }), I("chart-line", "꺾은선형 차트 삽입", null, Ui.chartMenu("line"), { kt: "N1", mcls: "tiled" }), I("chart-pie", "원형 또는 도넛형 차트 삽입", null, Ui.chartMenu("pie"), { kt: "Q1", mcls: "tiled" })], [I("chart-bar", "가로 막대형 차트 삽입", null, Ui.chartMenu("bar"), { kt: "B1", mcls: "tiled" }), I("chart-area", "영역형 차트 삽입", null, Ui.chartMenu("area"), { kt: "A1", mcls: "tiled" }), I("chart-scatter", "분산형 또는 거품형 차트 삽입", null, Ui.chartMenu("scatter"), { kt: "D1", mcls: "tiled" }), I("chart-other", "방사형 · 혼합 차트 삽입", null, Ui.chartMenu("radar", "combo"), { kt: "K1", mcls: "tiled" })])], () => Ui.allCharts()),
  ...(extra.spark || []),
  G("lnk", "링크", "32/link", [L("32/link", "링크", link, null, { kt: "I", key: "Ctrl+K" })]),
  G("memo", "메모", "32/comment", [L("32/comment", "메모", note, null, { kt: "M", key: "Shift+F2" })]),
  G("sym", "기호", "32/symbol", [L("32/symbol", "기호", symbol, null, { kt: "U" })]),
];
export { ctx };
