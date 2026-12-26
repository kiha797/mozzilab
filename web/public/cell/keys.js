// 엑셀과 같은 단축키와 오른쪽 단추 메뉴
import { H, el, book, sheet, run, ids, sel, sels, active, one, box, FR, select, region, extent, raw, has, formulaAt, shift, group, put, cellOf, setStyle, setFmt, svc, pop, safe, editing, isAllRows, isAllCols, styleAt, repeat, clip } from "./hub.js";
import * as Hm from "./home.js";
import * as D from "./data-tools.js";
import * as T from "./tabs.js";
import { formatCells, setBorder } from "./format.js";
import * as Pv from "./pivot.js";
import { addChart } from "./charts.js";

const now = () => { const d = new Date(); return [Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 25569, (d.getHours() * 60 + d.getMinutes()) / 1440]; };
const stamp = (time) => { const a = active(), [d, t] = now(); return put({ [a.r]: { [a.c]: { ...cellOf(time ? t : d), s: { n: { pattern: time ? "h:mm" : "yyyy-mm-dd" } } } } }); };
const above = (value) => { const a = active(); if (!a.r) return; const o = raw(a.r - 1, a.c), f = formulaAt(a.r - 1, a.c); return put({ [a.r]: { [a.c]: value ? { v: o?.v ?? null, t: o?.t ?? null, f: null, si: null } : f ? cellOf(f) : { v: o?.v ?? null, t: o?.t ?? null } } }); };
const move = (d) => { const l = book().getSheets().filter((s) => !s.isSheetHidden()), i = l.findIndex((s) => s.getSheetId() === sheet().getSheetId()), t = l[i + d]; if (t) book().setActiveSheet(t); };
const all = () => { const a = active(), s = sheet(), r = sel(), g = region(a.r, a.c), full = box(0, 0, s.getMaxRows() - 1, s.getMaxColumns() - 1); const same = r.startRow === g.startRow && r.endRow === g.endRow && r.startColumn === g.startColumn && r.endColumn === g.endColumn; select(one(g) || same ? full : g); };
const lines = (row) => { const r = sel(), s = sheet(); select(row ? box(r.startRow, 0, r.endRow, s.getMaxColumns() - 1) : box(0, r.startColumn, s.getMaxRows() - 1, r.endColumn)); };
export const FMT_KEYS = { Digit1: "#,##0.00", Digit2: "h:mm AM/PM", Digit3: "yyyy-mm-dd", Digit4: '"₩"#,##0;[Red]-"₩"#,##0', Digit5: "0%", Digit6: "0.00E+00", Backquote: "" };

// Alt+↓: 그 칸의 ▾ 를 연다. 피벗 단추 → 필터 → 목록 → 위아래에 있는 값
function down() {
  const a = active(), s = sheet(), p = document.querySelector(".pvbtn:not([hidden])"), t = Hm.tableAt(), u = ids(), f = s.getFilter()?.getRange().getRange(); if (p) return p.click();
  if (t && a.r === t.range.startRow) return run("sheet.operation.open-table-filter-panel", { ...u, row: a.r, col: a.c, tableId: t.id }); if (f && a.r === f.startRow && a.c >= f.startColumn && a.c <= f.endColumn) return run("sheet.operation.open-filter-panel", { ...u, col: a.c });
  if (/^list/.test(FR(box(a.r, a.c)).getDataValidation()?.getCriteriaType() || "")) return run("sheet.operation.show-data-validation-dropdown", { ...u, row: a.r, column: a.c }); return D.pickList();
}

// 표 엔진보다 먼저 받아야 같은 단축키(굵게 · 필터 …)가 두 번 눌리지 않는다 → 엔진을 켜기 전에 붙여 둔다
let onKey = null; addEventListener("keydown", (e) => onKey?.(e), true);
export function keys() {
  const C = {                                            // Ctrl + e.code
    KeyS: () => H.on.save(), KeyO: () => H.on.open(), KeyP: () => H.on.print(), Digit1: () => (H.on.objPane() ? null : formatCells(0)), Digit5: T.strike, Digit9: Hm.hideRows, Digit0: Hm.hideCols, KeyD: () => Hm.fill("down"), KeyR: () => Hm.fill("right"), KeyE: () => H.on.flash(), KeyG: Hm.goTo, KeyT: () => Hm.makeTable(), KeyL: () => Hm.makeTable(), KeyK: () => H.on.link(), KeyA: all, KeyF: Hm.find, KeyH: Hm.replace, KeyB: T.bold, KeyI: T.italic, KeyU: T.underline, Digit2: T.bold, Digit3: T.italic, Digit4: T.underline,
    Semicolon: () => stamp(), Quote: () => above(), Backquote: () => H.on.showFormulas?.(), F1: () => H.ribbon.toggle(), F3: () => H.on.names?.(), Space: () => lines(false), Minus: () => Hm.shiftCells(true), NumpadSubtract: () => Hm.shiftCells(true), NumpadAdd: () => Hm.shiftCells(), PageDown: () => move(1), PageUp: () => move(-1), BracketLeft: () => H.on.precedents?.(), BracketRight: () => H.on.dependents?.(), Backspace: () => { const a = active(); sheet().scrollToCell(Math.max(0, a.r - 5), Math.max(0, a.c - 3)); },
  }, CS = { ...Object.fromEntries(Object.entries(FMT_KEYS).map(([k, p]) => [k, () => setFmt(p)])), Digit7: () => setBorder("outside"), Minus: () => setBorder("none"), Digit8: () => { const a = active(); select(region(a.r, a.c)); }, Digit9: Hm.showRows, Digit0: Hm.showCols, KeyL: D.filter, KeyT: () => { const t = Hm.tableAt(); return t ? Hm.totalRow(!Hm.tableJson(t)?.options?.showFooter, t) : null; }, Equal: () => Hm.shiftCells(), Semicolon: () => stamp(true), Quote: () => above(true), KeyV: Hm.pasteSpecial, Period: () => run("sheet.command.x") };
  CS.Period = () => H.on.fontStep(1); CS.Comma = () => H.on.fontStep(-1);
  const plain = { F4: repeat, F5: Hm.goTo, F9: () => H.on.calc?.(), F12: () => H.on.saveAs?.() }, shiftK = { F11: Hm.addSheet, F3: () => H.on.fx(), F2: () => H.on.note?.(), F9: () => H.on.calc?.(), F10: () => { const a = active(), b = document.querySelector("#sheet canvas[id^=univer-sheet-main]").getBoundingClientRect(), q = FR(box(a.r, a.c)).getCellRect?.(); mainMenu({ clientX: b.left + (q?.left ?? 80), clientY: b.top + (q?.bottom ?? 60) }); }, Space: () => lines(true) }, altK = { Equal: () => Hm.autoSum(), F1: () => addChart(), F5: () => Pv.refreshPivot(), ArrowDown: down }, ctlAlt = { KeyV: Hm.pasteSpecial, KeyL: D.reapply, F5: Pv.refreshAll };
  const altShift = { ArrowRight: () => H.on.group?.(), ArrowLeft: () => H.on.ungroup?.(), F1: Hm.addSheet };
  onKey = (e) => {
    if (e.isComposing || e.keyCode === 229 || document.querySelector("dialog[open],.cmenu,.rbar,.back")) return; const own = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName), ctl = e.ctrlKey || e.metaKey, ed = editing(); let f = null; if (ctl && !e.altKey && !own && !ed && /^Key[CXV]$/.test(e.code) && !e.shiftKey) { if (e.code !== "KeyV") { if (H.on.objCopy(e.code === "KeyX")) { e.preventDefault(); e.stopImmediatePropagation(); } } else if (H.on.objHeld()) e.stopImmediatePropagation(); return; }
    if (ctl && e.altKey) f = ed || own ? null : ctlAlt[e.code] || null; else if (ctl) { const M = e.shiftKey ? CS : C; f = M[e.code] || null; if (ed && !/^Key[SOP]$|^F1$/.test(e.code)) f = null; if (own && !/^Key[SOP]$/.test(e.code)) f = null; }
    else if (own) return; else if (e.altKey) f = ed ? null : (e.shiftKey ? altShift : altK)[e.code] || null; else if (e.shiftKey) f = ed ? null : shiftK[e.code] || (e.code === "F4" ? null : null); else f = ed ? null : plain[e.code] || null; if (!f) return;
    e.preventDefault(); e.stopImmediatePropagation(); dispatchEvent(new Event("mz-key")); safe(async () => { if (e.code === "Space" || /^(Page|Arrow)/.test(e.code)) return f(); await f(); H.ribbon?.refresh(); })();
  };
  H.on.fontStep = (d) => T.fontStep(d)();  H.api.addEvent(H.api.Event.CommandExecuted, (e) => { if (e.id === "sheet.command.clear-selection-content") H.last = Hm.clear.content; });
}

/* ───────── 오른쪽 단추 메뉴 (엑셀 순서) ───────── */
const head = () => [{ t: "잘라내기", ic: "cut", key: "Ctrl+X", on: Hm.cut }, { t: "복사", ic: "copy", key: "Ctrl+C", on: Hm.copy }, "붙여넣기 옵션", { t: "붙여넣기", ic: "paste", key: "Ctrl+V", on: Hm.paste }, { t: "값", on: () => Hm.pasteAs({ what: "value" }) }, { t: "수식", on: () => Hm.pasteAs({ what: "formula" }) }, { t: "행/열 바꿈", on: () => Hm.pasteAs({ flip: true }) }, { t: "서식", on: () => Hm.pasteAs({ what: "format" }) }, { t: "선택하여 붙여넣기…", key: "Ctrl+Alt+V", on: Hm.pasteSpecial }, null];
export const mainMenu = (at) => pop({ x: at.clientX, y: at.clientY }, () => {
  const a = active(), t = Hm.tableAt(), n = Hm.noteList().find((x) => x.row === a.r && x.col === a.c), lk = raw(a.r, a.c)?.p?.body?.customRanges?.length, R = (d) => t && run(`sheet.command.table-${d}`, { ...ids(), tableId: t.id, range: sel() });
  return [...head(), { t: "삽입…", key: "Ctrl++", on: () => Hm.shiftCells() }, { t: "삭제…", key: "Ctrl+-", on: () => Hm.shiftCells(true) }, { t: "내용 지우기", ic: "clear", key: "Delete", on: Hm.clear.content }, null, { t: "필터", sub: () => [{ t: "다시 적용", off: !D.filterOn(), on: D.reapply }, { t: "필터 지우기", off: !D.filtered(), on: D.clearFilter }, null, { t: "선택한 셀 값으로 필터링", on: () => D.filterByCell() }, { t: "선택한 셀 색으로 필터링", on: () => D.filterByColor("bg") }, { t: "선택한 셀 글꼴 색으로 필터링", on: () => D.filterByColor("cl") }] }, { t: "정렬", sub: () => [{ t: "오름차순 정렬", ic: "sort-asc", on: () => D.sortBy() }, { t: "내림차순 정렬", ic: "sort-desc", on: () => D.sortBy(true) }, null, { t: "사용자 지정 정렬…", on: D.sortDialog }] }, t && { t: "표", sub: () => [{ t: "총 요약 행", check: !!Hm.tableJson(t)?.options?.showFooter, on: () => Hm.totalRow(!Hm.tableJson(t)?.options?.showFooter, t) }, { t: "범위로 변환…", on: Hm.toRange }] }, null, ...(H.on.note ? [{ t: n ? "메모 편집" : "새 메모", ic: "comment-new", key: "Shift+F2", on: () => H.on.note() }, n && { t: "메모 삭제", on: () => sheet().getRange(a.r, a.c).deleteNote() }, null] : []), { t: "셀 서식…", ic: "format-cells", key: "Ctrl+1", on: () => formatCells(0) }, { t: "드롭다운 목록에서 선택…", key: "Alt+↓", on: () => D.pickList() }, H.on.defineName && { t: "이름 정의…", on: () => H.on.defineName() }, H.on.link && { t: lk ? "링크 편집…" : "링크…", ic: "", key: "Ctrl+K", on: () => H.on.link() }, lk && { t: "링크 제거", on: Hm.clear.links }];
});
const rowMenu = (at) => pop({ x: at.clientX, y: at.clientY }, () => [...head(), { t: "삽입", on: Hm.insRows }, { t: "삭제", on: Hm.delRows }, { t: "내용 지우기", on: Hm.clear.content }, null, { t: "셀 서식…", key: "Ctrl+1", on: () => formatCells(0) }, { t: "행 높이…", on: Hm.rowHeight }, { t: "행 높이 자동 맞춤", on: Hm.autoRow }, { t: "숨기기", key: "Ctrl+9", on: Hm.hideRows }, { t: "숨기기 취소", key: "Ctrl+Shift+9", on: Hm.showRows }]);
const colMenu = (at) => pop({ x: at.clientX, y: at.clientY }, () => [...head(), { t: "삽입", on: Hm.insCols }, { t: "삭제", on: Hm.delCols }, { t: "내용 지우기", on: Hm.clear.content }, null, { t: "셀 서식…", key: "Ctrl+1", on: () => formatCells(0) }, { t: "열 너비…", on: Hm.colWidth }, { t: "열 너비 자동 맞춤", on: Hm.autoCol }, { t: "숨기기", key: "Ctrl+0", on: Hm.hideCols }, { t: "숨기기 취소", on: Hm.showCols }]);
const tabMenu = (at) => pop({ x: at.clientX, y: at.clientY }, () => { const hid = book().getSheets().some((s) => s.isSheetHidden()); return [{ t: "삽입", key: "Shift+F11", on: Hm.addSheet }, { t: "삭제…", on: Hm.delSheet }, { t: "이름 바꾸기…", on: Hm.renameSheet }, { t: "이동/복사…", on: Hm.moveSheet }, H.on.protect && { t: H.on.locked() ? "시트 보호 해제…" : "시트 보호…", on: () => H.on.protect() }, { t: "탭 색", sub: Hm.tabColor, cls: "cols" }, null, { t: "숨기기", on: Hm.hideSheet }, { t: "숨기기 취소…", off: !hid, on: Hm.showSheet }]; });
export function contextMenus() {
  const C = svc("IContextMenuService"), old = C.triggerContextMenu.bind(C), by = { "contextMenu.mainArea": mainMenu, "contextMenu.rowHeader": rowMenu, "contextMenu.colHeader": colMenu, "contextMenu.footerTabs": tabMenu };
  C.triggerContextMenu = (e, type, ctx) => { const f = by[type]; if (!f) return old(e, type, ctx); e.stopPropagation?.(); e.preventDefault?.(); const r = document.querySelector("#sheet canvas[id^=univer-sheet-main]").getBoundingClientRect(), p = { clientX: e.clientX ?? r.left + e.offsetX, clientY: e.clientY ?? r.top + e.offsetY }; setTimeout(() => f(p), 0); };
}
