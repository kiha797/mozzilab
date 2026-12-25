// MozziCell 공용 부품: 표 엔진과 이야기하기, 고른 칸, 되돌리기 묶음, 시트에 딸린 자료(ext), 펼침 메뉴와 창
import { el, Oops, toast, fail } from "/app/js/office.js";
import { ico } from "./icons.js";
import { colName, parseRef, refOf } from "./xlsx.js";
export { el, Oops, toast, fail, ico, colName, parseRef, refOf };

export const H = { api: null, IN: null, on: {} };                    // on: 화면 쪽에서 채우는 함수들 (저장 · 인쇄 …)
export const book = () => H.api.getActiveWorkbook();
export const sheet = () => book().getActiveSheet();
export const svc = (k) => H.api._injector.get(H.IN[k]);
export const run = (id, p) => H.api.executeCommand(id, p);
export const runS = (id, p) => H.api.syncExecuteCommand(id, p);
export const ids = (sid) => ({ unitId: book().getId(), subUnitId: sid || sheet().getSheetId() });
export const safe = (f) => async (...a) => { try { return await f(...a); } catch (e) { fail(e); } };

/* ───────── 고른 칸 ───────── */
const tidy = (r, s = sheet()) => { const n = (v, d) => (Number.isFinite(v) ? v : d); return { startRow: n(r.startRow, 0), endRow: Math.min(n(r.endRow, 1e9), s.getMaxRows() - 1), startColumn: n(r.startColumn, 0), endColumn: Math.min(n(r.endColumn, 1e9), s.getMaxColumns() - 1) }; };
export const sels = () => (svc("SheetsSelectionsService").getCurrentSelections() || []).map((x) => tidy(x.range));
export const sel = () => sels().at(-1) || { startRow: 0, endRow: 0, startColumn: 0, endColumn: 0 };
export const active = () => { const p = svc("SheetsSelectionsService").getCurrentLastSelection()?.primary; if (p) return { r: p.actualRow ?? p.startRow, c: p.actualColumn ?? p.startColumn }; const s = sel(); return { r: s.startRow, c: s.startColumn }; };
export const isAllRows = (r, s = sheet()) => r.startRow === 0 && r.endRow >= s.getMaxRows() - 1;
export const isAllCols = (r, s = sheet()) => r.startColumn === 0 && r.endColumn >= s.getMaxColumns() - 1;
export const one = (r) => r.startRow === r.endRow && r.startColumn === r.endColumn;
export const same = (a, b) => a.startRow === b.startRow && a.endRow === b.endRow && a.startColumn === b.startColumn && a.endColumn === b.endColumn;
export const inside = (r, c, g) => r >= g.startRow && r <= g.endRow && c >= g.startColumn && c <= g.endColumn;
export const cross = (a, b) => a.startRow <= b.endRow && b.startRow <= a.endRow && a.startColumn <= b.endColumn && b.startColumn <= a.endColumn;
export const box = (r0, c0, r1 = r0, c1 = c0) => ({ startRow: r0, startColumn: c0, endRow: r1, endColumn: c1 });
export const FR = (r, s = sheet()) => s.getRange(r.startRow, r.startColumn, r.endRow - r.startRow + 1, r.endColumn - r.startColumn + 1);
export const select = (r, s = sheet()) => { FR(r, s).activate(); };
// 값이 들어 있는 끝까지. 줄 전체 · 칸 전체를 골라도 빈 칸 수만 개를 돌지 않게 자른다
export const extent = (s = sheet()) => { const m = s.getSheet().getCellMatrix(); let R = 0, C = 0; m.forValue((r, c, v) => { if (v && (v.v != null && v.v !== "" || v.f || v.si || v.p)) { if (r > R) R = r; if (c > C) C = c; } }); return { startRow: 0, startColumn: 0, endRow: R, endColumn: C }; };
export const clip = (r, s = sheet()) => { const e = extent(s); return { startRow: r.startRow, startColumn: r.startColumn, endRow: Math.max(r.startRow, Math.min(r.endRow, e.endRow)), endColumn: Math.max(r.startColumn, Math.min(r.endColumn, e.endColumn)) }; };
export const raw = (r, c, s = sheet()) => s.getSheet().getCellRaw(r, c) || null;
export const has = (o) => !!o && (o.v != null && o.v !== "" || !!o.f || !!o.si || !!o.p);
// 한 칸만 골랐을 때 그 칸이 속한 표(빈 줄 · 빈 칸으로 둘러싸인 덩어리)를 찾는다
export function region(r0, c0, s = sheet()) {
  const f = (r, c) => has(raw(r, c, s)), e = extent(s); let g = box(r0, c0);
  for (let grow = true; grow;) {
    grow = false; const row = (r) => { for (let c = Math.max(0, g.startColumn - 1); c <= Math.min(e.endColumn, g.endColumn + 1); c++) if (f(r, c)) return true; }, col = (c) => { for (let r = Math.max(0, g.startRow - 1); r <= Math.min(e.endRow, g.endRow + 1); r++) if (f(r, c)) return true; };
    if (g.startRow > 0 && row(g.startRow - 1)) { g.startRow--; grow = true; } if (g.endRow < e.endRow && row(g.endRow + 1)) { g.endRow++; grow = true; }
    if (g.startColumn > 0 && col(g.startColumn - 1)) { g.startColumn--; grow = true; } if (g.endColumn < e.endColumn && col(g.endColumn + 1)) { g.endColumn++; grow = true; }
  }
  const empty = (a, b, k) => { for (let i = a; i <= b; i++) if (k(i)) return false; return true; };          // 가장자리의 빈 줄은 뺀다
  while (g.startRow < g.endRow && empty(g.startColumn, g.endColumn, (c) => f(g.startRow, c))) g.startRow++; while (g.startRow < g.endRow && empty(g.startColumn, g.endColumn, (c) => f(g.endRow, c))) g.endRow--;
  while (g.startColumn < g.endColumn && empty(g.startRow, g.endRow, (r) => f(r, g.startColumn))) g.startColumn++; while (g.startColumn < g.endColumn && empty(g.startRow, g.endRow, (r) => f(r, g.endColumn))) g.endColumn--;
  return g;
}
// 표를 다루는 기능의 대상: 여러 칸을 골랐으면 그 범위, 한 칸이면 그 칸이 속한 표
export const target = () => { const r = sel(); return one(r) ? region(active().r, active().c) : clip(r); };
export const shown = (g, s = sheet()) => FR(g, s).getDisplayValues();
export const num = (v) => (v == null || v === "" || typeof v === "boolean" ? NaN : +v);
export const cellNum = (o) => (o && o.t !== 1 && o.t !== 3 && o.t !== 4 ? num(o.v) : NaN);
export const styleAt = (r, c, s = sheet()) => { const w = s.getSheet(); return w.getComposedCellStyle(r, c) || {}; };
export const fmtOf = (r, c, s = sheet()) => styleAt(r, c, s).n?.pattern || "";
// 첫 줄이 제목 줄로 보이는지: 첫 줄은 모두 글이고 아래에는 숫자가 있거나, 첫 줄만 굵거나 색이 있다
export function hasHead(g, s = sheet()) {
  if (g.startRow === g.endRow) return false; let text = 0, n = 0, below = 0, deco = 0;
  for (let c = g.startColumn; c <= g.endColumn; c++) { const a = raw(g.startRow, c, s), b = raw(g.startRow + 1, c, s); if (has(a)) { n++; if (!Number.isFinite(cellNum(a))) text++; } if (Number.isFinite(cellNum(b))) below++; const x = styleAt(g.startRow, c, s), y = styleAt(g.startRow + 1, c, s); if ((x.bl && !y.bl) || (x.bg?.rgb && x.bg?.rgb !== y.bg?.rgb)) deco++; }
  return n > 0 && text === n && (below > 0 || deco > 0 || n === g.endColumn - g.startColumn + 1);
}

/* ───────── 고치기 ───────── */
let seq = 0, depth = 0;
export const uid = (p = "m") => p + Date.now().toString(36) + (seq++).toString(36);
// 여러 번 고친 것을 되돌리기 한 번으로
export async function group(fn) { if (depth) return fn(); depth++; const d = svc("IUndoRedoService").beginUndoRedoGroup(book().getId(), uid("g"), "append"); try { return await fn(); } finally { depth--; d.dispose(); } }
// 값 · 수식 넣기. m = { 줄: { 칸: 칸자료 | null } }
export const put = (m, s = sheet()) => (Object.keys(m).length ? run("sheet.command.set-range-values", { ...ids(s.getSheetId()), value: m }) : null);
export const cellOf = (v) => (v == null || v === "" ? { v: null, t: null, f: null, si: null, p: null } : typeof v === "string" && v[0] === "=" && v.length > 1 ? { f: v, v: null, t: null, si: null, p: null } : typeof v === "number" ? { v, t: 2, f: null, si: null, p: null } : typeof v === "boolean" ? { v: v ? 1 : 0, t: 3, f: null, si: null, p: null } : { v: String(v), t: 1, f: null, si: null, p: null });
/* 되풀이(F4): 마지막에 한 꾸미기 · 줄 넣기를 기억했다가 지금 고른 칸에 다시 한다 */
let inner = 0; export const again = (f) => (...a) => { const x = () => f(...a); if (inner) return x(); inner++; let p; try { p = x(); } catch (e) { inner--; throw e; } H.last = again(x); return Promise.resolve(p).finally(() => { inner--; }); };
export const repeat = () => H.last?.();
export const setStyle = (st, rs, s = sheet()) => { if (!rs) { if (!inner) H.last = () => setStyle(st); rs = sels(); } const m = {}; for (const r of rs) { const all = isAllRows(r, s) || isAllCols(r, s), g = all && r.endRow - r.startRow > 2000 ? { ...r, endRow: Math.max(extent(s).endRow + 200, r.startRow) } : r; for (let i = g.startRow; i <= g.endRow; i++) { const q = (m[i] ||= {}); for (let c = g.startColumn; c <= g.endColumn; c++) q[c] = { s: typeof st === "function" ? st(i, c) : st }; } } return put(m, s); };
export const setFmt = (p, rs, s = sheet()) => { if (!rs) { if (!inner) H.last = () => setFmt(p); rs = sels(); } const values = []; for (const r of rs) { const g = isAllRows(r, s) ? { ...r, endRow: Math.max(extent(s).endRow + 200, 200) } : r; for (let i = g.startRow; i <= g.endRow; i++) for (let c = g.startColumn; c <= g.endColumn; c++) values.push({ row: i, col: c, pattern: typeof p === "function" ? p(i, c) : p }); } return run("sheet.command.numfmt.set.numfmt", { ...ids(s.getSheetId()), values }); };
export const shift = (f, dc, dr) => H.api.getFormula().moveFormulaRefOffset(f, dc, dr);                 // 수식 속 상대 주소 옮기기
export const formulaAt = (r, c, s = sheet()) => { const o = raw(r, c, s); return o?.f || o?.si ? s.getRange(r, c).getFormula() : ""; };
export const settled = (ms = 4000) => H.api.getFormula().onCalculationResultApplied(ms).catch(() => {});   // 수식 계산이 끝날 때까지

/* 시트에 딸린 자료 (페이지 설정 · 피벗 · 보호 …). 저장 · 되돌리기 · 시트 복사를 함께 따라간다 */
const EXT = "sheet.mutation.mz-set", CMD = "sheet.command.mz-set", seen = new Set();
export const onExt = (f) => { seen.add(f); };
export const ext = (sid) => { const s = sid ? book().getSheetBySheetId(sid) : sheet(); return s?.getSheet().getConfig().custom?.mz || {}; };
export const setExt = (key, value, sid) => runS(CMD, { ...ids(sid), key, value });
export function registerExt() {
  const C = svc("ICommandService"), T = H.IN.CommandType, find = (u, s) => H.api.getWorkbook?.(u)?.getSheetBySheetId(s) || (book().getId() === u ? book().getSheetBySheetId(s) : null);
  C.registerCommand({ id: EXT, type: T.MUTATION, handler: (_, p) => { const s = find(p.unitId, p.subUnitId); if (!s) return false; const g = s.getSheet().getConfig(); g.custom = { ...g.custom, mz: { ...g.custom?.mz } }; if (p.value == null) delete g.custom.mz[p.key]; else g.custom.mz[p.key] = p.value; for (const f of seen) f(p); return true; } });
  C.registerCommand({ id: CMD, type: T.COMMAND, handler: (a, p) => { const old = ext(p.subUnitId)[p.key] ?? null, U = a.get(H.IN.IUndoRedoService); if (!a.get(H.IN.ICommandService).syncExecuteCommand(EXT, p)) return false; U.pushUndoRedo({ unitID: p.unitId, undoMutations: [{ id: EXT, params: { ...p, value: old } }], redoMutations: [{ id: EXT, params: p }] }); return true; } });
}
// 줄 · 칸을 넣거나 지웠을 때 자료 속 주소도 옮긴다. how = { row|col, at, n(+넣기 -지우기) }
export function moveRange(g, { row, at, n }) {
  const a = row ? "startRow" : "startColumn", b = row ? "endRow" : "endColumn", r = { ...g };
  if (n > 0) { if (r[a] >= at) r[a] += n; if (r[b] >= at) r[b] += n; return r; }
  const z = at - n - 1, cut = (v, end) => (v > z ? v + n : v >= at ? (end ? at - 1 : at) : v); r[a] = cut(r[a]); r[b] = cut(r[b], true); return r[b] < r[a] ? null : r;
}

/* ───────── 초점 ───────── */
export const focusGrid = () => { try { svc("ILayoutService").focus(); } catch { /* 표가 아직 없음 */ } };
export const editing = () => { try { return !!book().isCellEditing(); } catch { return false; } };
export const endEdit = async () => { if (editing()) await book().endEditingAsync(true); };

/* ───────── 펼침 메뉴 ───────── */
// items: { t, on, key, ic, sub, check, off } · null(줄) · "글"(작은 제목) · DOM. 하위 메뉴는 옆에 펼친다
let layers = [];
const away = (e) => { if (!layers.some((l) => l.m.contains(e.target) || l.from?.contains?.(e.target))) closeMenus(); };
const keys = (e) => {
  const top = layers.at(-1); if (!top) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); layers.length > 1 ? closeMenus(layers.length - 1) : (closeMenus(), focusGrid()); return; }
  const l = [...top.m.querySelectorAll("button:not(:disabled),input,select")], i = l.indexOf(document.activeElement);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); l.at((i + (e.key === "ArrowDown" ? 1 : -1) + l.length) % l.length)?.focus(); }
  else if (e.key === "ArrowRight" && document.activeElement?.dataset?.sub) { e.preventDefault(); e.stopPropagation(); document.activeElement.click(); }
  else if (e.key === "ArrowLeft" && layers.length > 1) { e.preventDefault(); e.stopPropagation(); closeMenus(layers.length - 1); }
};
export function closeMenus(from = 0) { for (const l of layers.splice(from)) { l.m.remove(); l.from?.removeAttribute?.("data-open"); } if (!layers.length) { removeEventListener("pointerdown", away, true); removeEventListener("keydown", keys, true); } }
export function pop(anchor, items, { cls = "", side = false } = {}) {
  const at = side ? layers.findIndex((l) => l.m.contains(anchor)) + 1 : 0, was = !side && layers[0]?.from === anchor && anchor.nodeType; closeMenus(at); if (was) return null;
  const m = el("div", { class: "cmenu " + cls, role: "menu" });
  for (const i of typeof items === "function" ? items() : items) {
    if (i === null) m.append(el("hr")); else if (i === undefined || i === false) continue; else if (typeof i === "string") m.append(el("small", { class: "mh" }, i)); else if (i.nodeType) m.append(i);
    else {
      const b = el("button", { type: "button", role: i.check == null ? "menuitem" : "menuitemcheckbox", "aria-checked": i.check == null ? null : String(!!i.check), disabled: i.off, title: i.tip }); const g = el("i", { class: "mi" }); g.innerHTML = i.check ? '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="m4.500 10.500 4 4 7-8.500"/></svg>' : i.ic ? ico(i.ic) : i.html || ""; b.append(g, el("span", {}, i.t)); if (i.key) b.append(el("kbd", {}, i.key));
      if (i.sub) { b.dataset.sub = 1; b.append(el("em", {}, "›")); const open = () => pop(b, i.sub, { side: true, cls: i.cls }); b.addEventListener("click", open); let t; b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") t = setTimeout(open, 180); }); b.addEventListener("pointerleave", () => clearTimeout(t)); }
      else { b.addEventListener("click", () => { closeMenus(); safe(async () => { await i.on?.(); if (!document.querySelector("dialog[open]") && !(document.activeElement instanceof HTMLInputElement)) focusGrid(); })(); }); if (layers.length + 1 > at + 1 || !side) b.addEventListener("pointerenter", () => closeMenus(at + 1)); }
      m.append(b);
    }
  }
  m.addEventListener("pointerdown", (e) => { if (!/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); }); m.addEventListener("contextmenu", (e) => e.preventDefault());
  (anchor.closest?.("dialog") || document.body).append(m); const r = anchor.getBoundingClientRect?.() || { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y }, w = m.offsetWidth, h = m.offsetHeight;
  if (side) { m.style.left = (r.right + w + 4 > innerWidth ? Math.max(4, r.left - w + 4) : r.right - 2) + "px"; m.style.top = Math.max(4, Math.min(r.top - 6, innerHeight - h - 6)) + "px"; }
  else { m.style.left = Math.max(4, Math.min(r.left, innerWidth - w - 6)) + "px"; m.style.top = (r.bottom + h + 6 > innerHeight ? (r.top - h - 3 > 4 ? r.top - h - 3 : Math.max(4, innerHeight - h - 6)) : r.bottom + 2) + "px"; }
  if (!layers.length) { addEventListener("pointerdown", away, true); addEventListener("keydown", keys, true); }
  anchor.setAttribute?.("data-open", ""); layers.push({ m, from: anchor }); return m;
}

/* ───────── 색 ───────── */
// 문서 색 10가지 × 밝기 6단계 + 표준색. 엑셀 사용자가 익숙한 배열
export const THEME = ["#FFFFFF", "#000000", "#E7E6E6", "#44546A", "#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47"], STD = ["#C00000", "#FF0000", "#FFC000", "#FFFF00", "#92D050", "#00B050", "#00B0F0", "#0070C0", "#002060", "#7030A0"], CNAME = ["흰색", "검정", "밝은 회색", "진한 회청색", "파랑", "주황", "회색", "황금색", "하늘색", "녹색"];
const mix = (h, t) => { const n = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); return "#" + n.map((v) => Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase(); };
export const tint = mix;
const STEP = { "#FFFFFF": [-.05, -.15, -.25, -.35, -.5], "#000000": [.5, .35, .25, .15, .05], "#E7E6E6": [-.1, -.25, -.5, -.75, -.9] }, recent = [];
export function colors(done, { none, now } = {}) {
  const sw = (c, t) => el("button", { type: "button", class: "csw" + (c.toUpperCase() === String(now || "").toUpperCase() ? " on" : ""), style: `background:${c}`, title: t || c, "aria-label": t || c, onclick: () => go(c) });
  const go = (c) => { closeMenus(); if (c && !THEME.includes(c) && !STD.includes(c)) { recent.unshift(c); recent.splice(0, recent.length, ...new Set(recent.slice(0, 10))); } safe(done)(c); };
  const inp = el("input", { type: "color", value: /^#[0-9a-f]{6}$/i.test(now || "") ? now.toLowerCase() : "#457e5f", onchange: () => go(inp.value.toUpperCase()) }), rows = el("div", { class: "csws" }); rows.append(...THEME.map((c, i) => sw(c, CNAME[i])));
  for (let k = 0; k < 5; k++) rows.append(...THEME.map((c, i) => { const t = (STEP[c] || [.8, .6, .4, -.25, -.5])[k]; return sw(mix(c, t), `${CNAME[i]}, ${Math.abs(Math.round(t * 100))}% ${t < 0 ? "더 어둡게" : "더 밝게"}`); }));
  return [none && el("button", { type: "button", onclick: () => go(null) }, el("i", { class: "mi" }), el("span", {}, none)), "문서 색", rows, "표준 색", el("div", { class: "csws" }, STD.map((c) => sw(c))), recent.length ? "최근 사용한 색" : false, recent.length ? el("div", { class: "csws" }, recent.map((c) => sw(c))) : false, el("label", { class: "cmore" }, el("i", { class: "mi" }), el("span", {}, "다른 색…"), inp)].filter(Boolean);
}

/* ───────── 창 ───────── */
// 엑셀의 대화 상자. body(DOM), buttons = [[글, 값|함수, 모양]]. 함수가 false 를 돌려주면 창을 닫지 않는다
export function win(title, body, buttons = [["확인", true, "main"], ["취소", null]], { wide, cls = "" } = {}) {
  return new Promise((ok) => {
    const d = el("dialog", { class: "dlg cdlg " + cls, style: wide ? `width:min(${wide}px,96vw)` : null }), done = (v) => { d.close(); d.remove(); document.activeElement?.blur?.(); focusGrid(); ok(v); };      // 창을 닫으면 브라우저가 표의 입력 칸으로 초점을 먼저 돌려놓는데, 그대로 두면 표 엔진이 몰라서 글자가 안 쳐진다
    const act = async (v) => { if (typeof v !== "function") return done(v); try { const r = await v(); if (r !== false) done(r ?? true); } catch (e) { fail(e); } };
    d.append(el("div", { class: "dh" }, el("h2", {}, title), el("button", { type: "button", class: "dx", "aria-label": "닫기", onclick: () => done(null) }, "×")), el("div", { class: "db" }, body), el("div", { class: "end" }, buttons.map(([t, v, c]) => el("button", { class: "tb " + (c || "ln"), type: "button", onclick: () => act(v) }, t))));
    d.addEventListener("cancel", (e) => { e.preventDefault(); done(null); }); d.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing && /^(INPUT|SELECT)$/.test(e.target.tagName) && e.target.type !== "button") { const m = d.querySelector(".end .main"); if (m) { e.preventDefault(); e.target.dispatchEvent(new Event("change", { bubbles: true })); m.click(); } } });
    d.done = done; document.body.append(d); closeMenus(); d.showModal(); (d.querySelector("[autofocus]") || d.querySelector(".db input:not([type=checkbox]):not([type=radio]),.db select,.db textarea"))?.focus();
  });
}
export const field = (t, ...k) => el("label", { class: "fd" }, el("span", {}, t), ...k);
export const check = (t, on, fn) => { const i = el("input", { type: "checkbox", onchange: () => fn?.(i.checked) }); i.checked = !!on; const l = el("label", { class: "ck" }, i, t); l.box = i; return l; };
export const radio = (name, t, on, fn) => { const i = el("input", { type: "radio", name, onchange: () => fn?.() }); i.checked = !!on; const l = el("label", { class: "ck" }, i, t); l.box = i; return l; };
export const choose = (list, now, fn, cls = "") => { const s = el("select", { class: "in " + cls, onchange: () => fn?.(s.value) }, list.map((x) => { const [v, t] = Array.isArray(x) ? x : [x, x]; return el("option", { value: v }, t); })); if (now != null) s.value = now; return s; };
export const text = (v, fn, o = {}) => { const i = el("input", { class: "in", value: v ?? "", ...o, onchange: () => fn?.(i.value) }); return i; };
export const tabs = (list) => { const head = el("div", { class: "dtabs", role: "tablist" }), body = el("div", { class: "dtab" }); const go = (i) => { [...head.children].forEach((b, k) => b.setAttribute("aria-selected", String(k === i))); body.replaceChildren(typeof list[i][1] === "function" ? (list[i][1] = list[i][1]()) : list[i][1]); }; list.forEach(([t], i) => head.append(el("button", { type: "button", role: "tab", onclick: () => go(i) }, t))); go(0); const w = el("div", {}, head, body); w.go = go; return w; };
// 범위를 적는 칸. 오른쪽 단추를 누르면 창을 잠시 접고 표에서 끌어 고른다
export const absRef = (r, sheetName) => (sheetName ? `'${sheetName.replace(/'/g, "''")}'!` : "") + refOf(r).replace(/([A-Z]+)(\d+)/g, "$$$1$$$2");
// home(시트)을 주면 엑셀의 수식처럼 $ 없는 주소로, 다른 시트에서 고르면 시트 이름을 붙이고 끝나면 원래 시트로 돌아온다
export function rangeIn(v, { sheetName = false, fn, many = false, home } = {}) {
  const i = el("input", { class: "in", value: v ?? "", spellcheck: "false", onchange: () => fn?.(i.value) }), b = el("button", { type: "button", class: "rpick", title: "표에서 고르기", "aria-label": "표에서 고르기", onclick: async () => { const d = i.closest("dialog"), r = await pickRange(d, i.value, { sheetName, many, home }); if (r != null) { i.value = r; i.dispatchEvent(new Event("change", { bubbles: true })); } } });
  b.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="14" height="14" rx="1.500"/><path d="M3 8h14M8 3v14"/><path d="m11 11 6 6" stroke="var(--cell-green)" stroke-width="2"/></svg>';
  const w = el("span", { class: "rin" }, i, b); w.input = i; return w;
}
export function pickRange(d, now, { sheetName, many, home, title = "표에서 칸을 끌어서 고르세요" } = {}) {
  return new Promise((ok) => {
    d?.close(); const t = el("input", { class: "in", value: now || "", readonly: true }), get = () => { if (home) { const s = sheet(), r = sel(), w = s.getSheetId() !== home.getSheetId() ? `'${s.getSheetName().replace(/'/g, "''")}'!` : ""; return w + (isAllRows(r) ? `${colName(r.startColumn)}:${colName(r.endColumn)}` : isAllCols(r) ? `${r.startRow + 1}:${r.endRow + 1}` : refOf(r)); } const n = sheetName ? sheet().getSheetName() : ""; return (many ? sels() : [sel()]).map((r) => absRef(isAllRows(r) || isAllCols(r) ? r : r, n)).join(","); }, end = (v) => { ev.dispose(); bar.remove(); if (home && sheet().getSheetId() !== home.getSheetId()) book().setActiveSheet(home); removeEventListener("keydown", key, true); d?.showModal(); ok(v); }, key = (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); end(t.value); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(null); } };
    const bar = el("div", { class: "rbar" }, el("b", {}, title), t, el("button", { type: "button", class: "tb main", onclick: () => end(t.value) }, "확인"), el("button", { type: "button", class: "tb ln", onclick: () => end(null) }, "취소")); document.body.append(bar);
    const upd = () => { t.value = get(); }, ev = H.api.addEvent(H.api.Event.SelectionChanged, upd); addEventListener("keydown", key, true); focusGrid();
  });
}
// 'Sheet'!A1:B2 → { s(시트), r(범위) }
export function readRef(t, s = sheet()) {
  t = String(t || "").trim().replace(/^=/, ""); const i = t.lastIndexOf("!"); if (i > 0) { const n = t.slice(0, i).replace(/^'|'$/g, "").replace(/''/g, "'"); s = book().getSheetByName(n); if (!s) return null; t = t.slice(i + 1); }
  const dn = !/^\$?[A-Z]{1,3}\$?\d|^\$?[A-Z]{1,3}:|^\$?\d+:/i.test(t) && book().getDefinedName(t); if (dn) return readRef(dn.getFormulaOrRefString(), s);
  const r = parseRef(t.toUpperCase()); return r && r.startRow <= r.endRow && r.startColumn <= r.endColumn ? { s, r: tidy(r, s) } : null;
}
