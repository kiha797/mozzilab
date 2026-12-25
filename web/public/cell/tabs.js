// 리본에 무엇이 있는지: 탭 · 묶음 · 단추와 그 기능. 자리와 이름은 design/spec.md, 그리는 일은 ribbon.js
import * as F from "/app/js/fonts.js";
import { H, el, book, sheet, run, sel, active, styleAt, setStyle, setFmt, colors, editing, focusGrid } from "./hub.js";
import { L, S, I, W, C, R, V, HD, CK, FD, CB, DOM, G } from "./ribbon.js";
import * as Hm from "./home.js";
import * as V1 from "./view.js";
import * as D from "./data-tools.js";
import { cfMenu } from "./condfmt.js";
import { insertTab } from "./insert.js";
import { chartTabs } from "./chart-ui.js";
import { formatCells, borderMenu, setBorder, nowBorder, indent, setAngle, angleOf } from "./format.js";
import { FMT, W as WON, kindOf } from "./styles.js";

export const NAMES = { file: "파일", home: "홈", insert: "삽입", layout: "페이지 레이아웃", formula: "수식", data: "데이터", review: "검토", view: "보기", cdesign: "차트 디자인", cformat: "차트 서식", panalyze: "피벗 테이블 분석", pdesign: "피벗 디자인", tdesign: "표 디자인" };
export const KEYS = { file: "F", home: "H", insert: "N", layout: "P", formula: "M", data: "A", review: "R", view: "W", cdesign: "JC", cformat: "JA", panalyze: "JT", pdesign: "JY", tdesign: "JT" };
export const ORDER = { home: "style:b edit:a cell:b edit:c cell:c style:c num:c clip:c align:c font:c".split(" ") };
export const TABS = {}, last = { fill: "#FFFF00", font: "#FF0000" };

/* ───────── 홈 ───────── */
export const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72], fontStep = (d) => () => setStyle((r, c) => { const n = styleAt(r, c).fs || 11, up = SIZES.find((x) => x > n), dn = [...SIZES].reverse().find((x) => x < n); return { fs: Math.max(1, Math.min(409, d > 0 ? up || n + 10 : dn && n <= 72 ? dn : n - (n > 80 ? 10 : 1))) }; });
const tog = (k, on, off) => () => { const s = styleAt(active().r, active().c), has = k === "bl" || k === "it" ? !!s[k] : !!s[k]?.s; return setStyle({ [k]: has ? off : on }); };
export const bold = tog("bl", 1, 0), italic = tog("it", 1, 0), underline = tog("ul", { s: 1 }, { s: 0 }), strike = tog("st", { s: 1 }, { s: 0 });
export const dec = (d) => () => setFmt((r, c) => shiftDec(styleAt(r, c).n?.pattern || "", d, H.api.getActiveWorkbook().getActiveSheet().getSheet().getCellRaw(r, c)?.v));
export function shiftDec(p, d, v) {                      // 표시 형식의 소수 자릿수를 하나 늘리거나 줄인다
  if (!p || p === "General") { const n = (String(v ?? "").split(".")[1] || "").length; const k = Math.max(0, n + d); return k ? "0." + "0".repeat(k) : "0"; } if (/[ymdhs@]/i.test(p.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ""))) return p;
  return p.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((q) => { const m = /^((?:[^"0#?]|"[^"]*")*)([#,0?]*[0#?])(\.([0#?]+))?/.exec(q); if (!m) return q; const k = Math.max(0, (m[4]?.length || 0) + d); return m[1] + m[2] + (k ? "." + "0".repeat(k) : "") + q.slice(m[0].length); }).join(";");
}
const ACC = (c) => `_-${c}* #,##0_-;-${c}* #,##0_-;_-${c}* "-"_-;_-@_-`, setF = (p) => setFmt(p === "General" ? "" : p);
// 설치된 글꼴: 목록을 처음 열 때 브라우저가 한 번 묻는다. 허락하면 열린 목록에도 바로 채운다 (목록은 나중에 늘어날 수 있다)
export const wakeFonts = () => { F.wake?.()?.catch?.(() => {}); };
F.onChange(() => { H.on.relist?.(); H.on.refont?.(); });
const fonts = () => F.names().map((n) => [n, F.find(n)?.label || n, `font-family:'${n.replace(/'/g, "")}'`]);
const NF = () => FMT.map(([p, n, note]) => [p || "General", n + (note && p ? "" : ""), null]);
TABS.home = [
  G("clip", "클립보드", "32/paste", [L("32/paste", "붙여넣기", Hm.paste, Hm.pasteMenu, { key: "Ctrl+V", mk: "V" }), C(S("cut", "잘라내기", Hm.cut, null, { key: "Ctrl+X", kt: "X" }), S("copy", "복사", Hm.copy, null, { key: "Ctrl+C", kt: "C" }), S("painter", "서식 복사", () => run("sheet.command.set-once-format-painter"), null, { kt: "FP", tip: "서식 복사: 누른 뒤 서식을 입힐 칸을 고르세요" }))]),
  G("font", "글꼴", "font-color", [R([CB("글꼴", 112, fonts, (v) => setStyle({ ff: v }), (s) => s.st.ff || "맑은 고딕", { kt: "FF", show: (v) => F.find(v)?.label || v, open: wakeFonts }), CB("글꼴 크기", 50, () => SIZES.map((n) => [n, n]), (v) => { const n = parseFloat(v); if (n >= 1 && n <= 409) return setStyle({ fs: n }); }, (s) => s.st.fs || 11, { kt: "FS" }), I("font-grow", "글꼴 크게", fontStep(1), null, { kt: "FG", key: "Ctrl+Shift+>" }), I("font-shrink", "글꼴 작게", fontStep(-1), null, { kt: "FK", key: "Ctrl+Shift+<" })],
    [I("bold", "굵게", bold, null, { key: "Ctrl+B", kt: "1", st: (s) => s.st.bl }), I("italic", "기울임꼴", italic, null, { key: "Ctrl+I", kt: "2", st: (s) => s.st.it }), I("underline", "밑줄", underline, () => [["밑줄", 12], ["이중 밑줄", 10]].map(([t, k]) => ({ t, on: () => setStyle({ ul: { s: 1, t: k } }) })), { key: "Ctrl+U", kt: "3", mk: "3L", st: (s) => s.st.ul?.s }), I("strike", "취소선", strike, null, { key: "Ctrl+5", kt: "4", st: (s) => s.st.st?.s }), V, I("border", "테두리", () => setBorder(nowBorder().k), borderMenu, { kt: "BB", mk: "B" }), V,
      I("fill-color", "채우기 색", () => setStyle({ bg: last.fill ? { rgb: last.fill } : null }), () => colors((c) => { if (c) last.fill = c; return setStyle({ bg: c ? { rgb: c } : null }); }, { none: "채우기 없음", now: styleAt(active().r, active().c).bg?.rgb }), { kt: "HH", mk: "H", mcls: "cols", ink: () => ["--ic-fill", last.fill] }), I("font-color", "글꼴 색", () => setStyle({ cl: { rgb: last.font } }), () => colors((c) => { if (c) last.font = c; return setStyle({ cl: c ? { rgb: c } : null }); }, { none: "자동", now: styleAt(active().r, active().c).cl?.rgb }), { kt: "FCC", mk: "FC", mcls: "cols", ink: () => ["--ic-font", last.font] })])], () => formatCells(2)),
  G("align", "맞춤", "align-center", [R([I("align-top", "위쪽 맞춤", () => Hm.setAlign("vt", 1), null, { kt: "AT", st: (s) => s.st.vt === 1 }), I("align-middle", "가운데 맞춤(세로)", () => Hm.setAlign("vt", 2), null, { kt: "AM", st: (s) => s.st.vt === 2 }), I("align-bottom", "아래쪽 맞춤", () => Hm.setAlign("vt", 3), null, { kt: "AB", st: (s) => s.st.vt === 3 || !s.st.vt }), V, I("orientation", "방향", null, () => [["시계 반대 방향 각도", 45], ["시계 방향 각도", -45], ["세로쓰기", "v"], ["위로 텍스트 회전", 90], ["아래로 텍스트 회전", -90]].map(([t, a]) => ({ t, check: angleOf(styleAt(active().r, active().c)) === a, on: () => setAngle(angleOf(styleAt(active().r, active().c)) === a ? 0 : a) })).concat([null, { t: "셀 맞춤 서식…", on: () => formatCells(1) }]), { kt: "FQ" }), V, W("wrap", "텍스트 줄 바꿈", () => setStyle({ tb: styleAt(active().r, active().c).tb === 3 ? null : 3 }), null, { kt: "W", st: (s) => s.st.tb === 3 })],
    [I("align-left", "왼쪽 맞춤", () => Hm.setAlign("ht", 1), null, { kt: "AL", st: (s) => s.st.ht === 1 }), I("align-center", "가운데 맞춤", () => Hm.setAlign("ht", 2), null, { kt: "AC", st: (s) => s.st.ht === 2 }), I("align-right", "오른쪽 맞춤", () => Hm.setAlign("ht", 3), null, { kt: "AR", st: (s) => s.st.ht === 3 }), V, I("indent-dec", "내어쓰기", () => indent(-1), null, { kt: "5" }), I("indent-inc", "들여쓰기", () => indent(1), null, { kt: "6" }), V, W("merge", "병합하고 가운데 맞춤", Hm.merge, Hm.mergeMenu, { lb: "병합", kt: "MC", mk: "M", st: (s) => s.merged })])], () => formatCells(1)),
  G("num", "표시 형식", "percent", [R([CB("표시 형식", 130, () => [...NF(), [null], ["…", "기타 표시 형식…"]], (v) => (v === "…" ? formatCells(0) : setF(v)), (s) => s.pattern || "General", { kt: "N", ro: true, show: (v) => (v === "General" ? "일반" : FMT.find(([p]) => p === v)?.[1] || kindOf(v)) })],
    [I("currency", "회계 표시 형식", () => setF(ACC(WON)), () => [[WON, "₩ 한국어"], ['"$"', "$ 영어(미국)"], ['"€"', "€ 유로"], ['"£"', "£ 영어(영국)"], ['"¥"', "¥ 일본어 · 중국어"]].map(([c, t]) => ({ t, on: () => setF(ACC(c)) })).concat([null, { t: "기타 회계 형식…", on: () => formatCells(0) }]), { kt: "ANN", mk: "AN" }), I("percent", "백분율 스타일", () => setF("0%"), null, { kt: "P", key: "Ctrl+Shift+%" }), I("comma", "쉼표 스타일", () => setF('_-* #,##0_-;-* #,##0_-;_-* "-"_-;_-@_-'), null, { kt: "K" }), V, I("dec-inc", "자릿수 늘림", dec(1), null, { kt: "0" }), I("dec-dec", "자릿수 줄임", dec(-1), null, { kt: "9" })])], () => formatCells(0)),
  G("style", "스타일", "32/cell-style", [L("32/cond-format", "조건부\n서식", null, cfMenu, { kt: "L" }), L("32/table-style", "표\n서식", null, Hm.tableMenu, { kt: "T", mcls: "tstm" }), L("32/cell-style", "셀\n스타일", null, Hm.styleMenu, { kt: "J", mcls: "cstm" })]),
  G("cell", "셀", "32/format-cells", [L("32/insert-cells", "삽입", () => Hm.shiftCells(), Hm.insMenu, { mk: "I" }), L("32/delete-cells", "삭제", () => Hm.shiftCells(true), Hm.delMenu, { mk: "D" }), L("32/format-cells", "서식", null, Hm.formatMenu, { kt: "O" })]),
  G("edit", "편집", "32/autosum", [C(S("autosum", "자동 합계", () => Hm.autoSum(), Hm.sumMenu, { key: "Alt+=", kt: "UU", mk: "U" }), S("fill-down", "채우기", null, Hm.fillMenu, { kt: "FI" }), S("clear", "지우기", null, Hm.clearMenu, { kt: "E" })), L("32/sort-filter", "정렬 및\n필터", null, () => sortMenu(), { kt: "S" }), L("32/find", "찾기 및\n선택", null, Hm.findMenu, { kt: "FD" })]),
];
export const sortMenu = () => [{ t: "오름차순 정렬", ic: "sort-asc", on: () => D.sortBy() }, { t: "내림차순 정렬", ic: "sort-desc", on: () => D.sortBy(true) }, { t: "사용자 지정 정렬…", on: D.sortDialog }, null, { t: "필터", key: "Ctrl+Shift+L", check: D.filterOn(), on: D.filter }, { t: "지우기", ic: "filter-clear", off: !D.filtered(), on: D.clearFilter }, { t: "다시 적용", ic: "filter-reapply", off: !D.filterOn(), on: D.reapply }];

/* ───────── 삽입 · 차트 ───────── */
TABS.insert = insertTab({}); Object.assign(TABS, chartTabs);

/* ───────── 데이터 ───────── */
TABS.data = [
  G("sf", "정렬 및 필터", "32/filter", [C(S("sort-asc", "오름차순", () => D.sortBy(), null, { kt: "SA" }), S("sort-desc", "내림차순", () => D.sortBy(true), null, { kt: "SD" })), L("32/sort", "정렬", D.sortDialog, null, { kt: "SS" }), L("32/filter", "필터", D.filter, null, { kt: "T", key: "Ctrl+Shift+L", st: () => D.filterOn() }), C(S("filter-clear", "지우기", D.clearFilter, null, { kt: "C", off: () => !D.filtered() }), S("filter-reapply", "다시 적용", D.reapply, null, { kt: "Y", off: () => !D.filterOn() }), S("filter-adv", "고급", D.advFilter, null, { kt: "Q" }))]),
  G("tool", "데이터 도구", "32/text-cols", [L("32/text-cols", "텍스트\n나누기", D.textToCols, null, { kt: "E" }), L("32/flash-fill", "빠른\n채우기", D.flashFill, null, { kt: "FF", key: "Ctrl+E" }), L("32/dedupe", "중복 값\n제거", D.dedupe, null, { kt: "M" }), L("32/validation", "데이터\n유효성", D.validation, D.validMenu, { kt: "VV", mk: "V" })]),
  G("fc", "예측", "32/goal-seek", [L("32/goal-seek", "목표값\n찾기", D.goalSeek, null, { kt: "W" })]),
];

/* ───────── 보기 ───────── */
TABS.view = [
  G("show", "표시", "gridlines", [C(CK("눈금선", V1.setGridlines, V1.gridlines, { kt: "VG" }), CK("수식 입력줄", V1.setFormulaBar, V1.formulaBar, { kt: "VF" }), CK("머리글", V1.setHeads, V1.heads, { kt: "VH" }))]),
  G("zm", "확대/축소", "32/zoom", [L("32/zoom", "확대/\n축소", V1.zoomDialog, null, { kt: "Q" }), L("32/zoom-100", "100%", () => V1.setZoom(100), null, { kt: "J" }), L("32/zoom-sel", "선택 영역\n확대/축소", V1.zoomSel, null, { kt: "G" })]),
  G("win", "창", "32/freeze", [L("32/freeze", "틀\n고정", null, V1.freezeMenu, { kt: "F" })]),
];

/* ───────── 표 디자인 (표 안의 칸을 고를 때만) ───────── */
const TO = () => (H.tab ? Hm.tableJson(H.tab)?.options || {} : {}), setT = (o) => Hm.setTable(o, H.tab), nameBox = () => { const i = el("input", { "aria-label": "표 이름", spellcheck: "false", onkeydown: (e) => { if (e.key === "Enter" && !e.isComposing) i.blur(); }, onchange: () => Hm.renameTable(i.value.trim(), H.tab).catch((e) => { i.value = H.tab.name; H.fail(e); }) }); return el("label", { class: "fld tname" }, el("span", {}, "표 이름"), i); };
export const gallery = (list, on, now) => DOM(() => el("div", { class: "gal" }, list.map(([k, t, svg]) => { const b = el("button", { type: "button", title: t, "aria-label": t, "data-v": k, onclick: () => H.safe(on)(k) }); b.innerHTML = svg; return b; })), (n) => { const v = now(); for (const b of n.children) b.setAttribute("aria-pressed", String(b.dataset.v === v)); });
TABS.tdesign = [
  G("tp", "속성", "32/table", [C(DOM(nameBox, (n) => { const i = n.querySelector("input"); if (document.activeElement !== i) i.value = H.tab?.name || ""; }), S("rowcol", "표 크기 조정", () => Hm.resizeTable(H.tab), null, { kt: "R" }))]),
  G("tt", "도구", "32/dedupe", [C(S("remove-arrows", "중복된 항목 제거", D.dedupe, null, { kt: "D" }), S("headings", "범위로 변환", Hm.toRange, null, { kt: "G" }))]),
  G("to", "표 스타일 옵션", "total", [C(CK("머리글 행", (v) => Hm.headRow(v, H.tab), () => TO().showHeader !== false, { kt: "O" }), CK("요약 행", (v) => Hm.totalRow(v, H.tab), () => !!TO().showFooter, { kt: "T" })), C(CK("줄무늬 행", (v) => Hm.setTheme({ bands: v }, H.tab), () => !!H.tab && Hm.themeOf(H.tab).bands, { kt: "B" }), CK("필터 단추", (v) => setT({ filterButtons: { showAutoFilter: v } }), () => TO().showAutoFilter !== false, { kt: "F" }))]),
  G("ts", "표 스타일", "32/table-style", [L("32/table-style", "표\n스타일", null, Hm.tableMenu, { kt: "S", mcls: "tstm" })]),
];

export const state = () => { const a = active(), st = styleAt(a.r, a.c); H.tab = Hm.tableAt(a.r, a.c) || null; return { ...a, st, pattern: st.n?.pattern || "", merged: Hm.merged() }; };
