// 보기 탭: 눈금선 · 머리글 · 수식 입력줄, 확대, 틀 고정
import { H, el, sheet, run, ids, sel, svc, win, radio, text, setExt, ext, onExt, box, select, clip } from "./hub.js";

export const gridlines = () => !sheet().hasHiddenGridLines(), setGridlines = () => run("sheet.command.toggle-gridlines");
/* 머리글(행 번호 · 열 글자) 숨기기: 시트 자료에 표시해 두고 표 엔진의 크기를 0으로 */
export const heads = () => !ext().nohead;
export function applyHeads(s = sheet()) {
  const g = s.getSheet().getConfig(), off = ext(s.getSheetId()).nohead ? 1 : 0; if ((g.rowHeader.hidden || 0) === off && (g.columnHeader.hidden || 0) === off) return; g.rowHeader.hidden = off; g.columnHeader.hidden = off; redraw();
}
export function redraw() { try { const r = svc("IRenderManagerService").getRenderUnitById(H.api.getActiveWorkbook().getId()); r.with(H.IN.SheetSkeletonManagerService).reCalculate(); r.mainComponent?.makeForceDirty?.(true); r.mainComponent?.makeDirty?.(true); r.scene.makeDirty(true); } catch (e) { console.warn("다시 그리기", e); } }
export const setHeads = (v) => setExt("nohead", v ? null : 1);
onExt((p) => { if (p.key === "nohead") applyHeads(H.api.getActiveWorkbook().getSheetBySheetId(p.subUnitId)); });
let fx = true; export const formulaBar = () => fx, setFormulaBar = (v) => { fx = v; document.getElementById("sheet").classList.toggle("nofx", !v); dispatchEvent(new Event("resize")); };

/* 확대 */
export const zoom = () => Math.round(sheet().getZoom() * 100), setZoom = (p) => sheet().zoom(Math.max(10, Math.min(400, Math.round(p))) / 100);
export async function zoomDialog() {
  let v = zoom(); const l = [200, 100, 75, 50, 25], t = text(l.includes(v) ? "" : v, (x) => { v = parseInt(x) || v; r.box.checked = true; }, { type: "number", min: 10, max: 400 }), r = radio("zz", "사용자 지정", !l.includes(v), () => { v = parseInt(t.value) || v; });
  if (await win("확대/축소", el("div", {}, l.map((p) => radio("zz", p + "%", v === p, () => { v = p; })), radio("zz", "선택 영역에 맞춤", false, () => { v = 0; }), el("div", { class: "row" }, r, t)))) v ? setZoom(v) : zoomSel();
}
export function zoomSel() { const s = sheet(), r = sel(), w = s.getSheet(), c = document.querySelector("#sheet canvas[id^=univer-sheet-main]").getBoundingClientRect(), sum = (a, b, f) => { let n = 0; for (let i = a; i <= b && n < 1e5; i++) n += f(i); return n; }, W = sum(r.startColumn, r.endColumn, (i) => w.getColumnWidth(i)), Hh = sum(r.startRow, r.endRow, (i) => w.getRowHeight(i)); setZoom(Math.min((c.width - 80) / W, (c.height - 50) / Hh) * 100); s.scrollToCell(r.startRow, r.startColumn); }

/* 틀 고정 */
export const frozen = () => { const f = sheet().getFreeze(); return f.xSplit > 0 || f.ySplit > 0; };
const cmd = (n) => () => run("sheet.command." + n);
export const unfreeze = cmd("cancel-frozen");
export const freeze = async () => { const r = sel(); if (!r.startRow && !r.startColumn) return cmd("set-first-row-frozen")(); return run("sheet.command.set-frozen", { ...ids(), startRow: r.startRow || -1, startColumn: r.startColumn || -1, ySplit: r.startRow, xSplit: r.startColumn }); };
export const freezeMenu = () => [frozen() ? { t: "틀 고정 취소", on: unfreeze } : { t: "틀 고정", tip: "고른 칸의 위쪽 행과 왼쪽 열을 고정해요", on: freeze }, { t: "첫 행 고정", on: cmd("set-first-row-frozen") }, { t: "첫 열 고정", on: cmd("set-first-column-frozen") }];
