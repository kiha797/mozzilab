// 셀 서식 창(Ctrl+1): 표시 형식 · 맞춤 · 글꼴 · 테두리 · 채우기 · 보호, 그리고 테두리 · 들여쓰기 · 셀 잠금 처리
import * as F from "/app/js/fonts.js";
import { H, el, sel, sels, active, styleAt, setStyle, setFmt, group, again, put, raw, sheet, FR, win, tabs, field, check, choose, text, colors, pop, closeMenus, isAllRows, isAllCols, extent, ids, run } from "./hub.js";
import { FMT, W, kindOf } from "./styles.js";

export const LINES = [[1, "가는 실선"], [2, "아주 가는 점선"], [3, "점선"], [4, "파선"], [5, "일점쇄선"], [6, "이점쇄선"], [8, "보통 실선"], [9, "굵은 파선"], [10, "굵은 일점쇄선"], [11, "굵은 이점쇄선"], [12, "기운 일점쇄선"], [13, "굵은 실선"], [7, "두 줄"]];
const DASH = { 2: "1 1", 3: "2 2", 4: "5 3", 5: "7 3 2 3", 6: "7 3 2 3 2 3", 9: "7 4", 10: "9 3 3 3", 11: "9 3 3 3 3 3", 12: "8 3 3 3" }, THICK = { 8: 2, 9: 2, 10: 2, 11: 2, 12: 2, 13: 3, 2: 1, 7: 1 };
export const lineSvg = (s, c = "currentColor", w = 70) => `<svg viewBox="0 0 ${w} 10" width="${w}" height="10" style="width:${w}px;height:10px">${s === 7 ? `<path d="M2 3.500H${w - 2}M2 6.500H${w - 2}" stroke="${c}"/>` : `<path d="M2 5H${w - 2}" stroke="${c}" stroke-width="${THICK[s] || 1}" stroke-dasharray="${DASH[s] || ""}"/>`}</svg>`;

/* 테두리: how = { t b l r(바깥) h v(안쪽) dd du(대각선) } 값은 {s, cl} · null(지움) · 없음(그대로) */
export function borders(how, rs = sels(), s = sheet()) {
  const m = {}, at = (r, c) => { if (r < 0 || c < 0 || r >= s.getMaxRows() || c >= s.getMaxColumns()) return null; const q = ((m[r] ||= {})[c] ||= { s: { bd: {} } }); return q.s.bd; }, e = extent(s);
  for (let g of rs) {
    if (isAllRows(g, s)) g = { ...g, endRow: Math.max(e.endRow + 50, 200) }; if (isAllCols(g, s)) g = { ...g, endColumn: Math.max(e.endColumn + 10, 40) };
    for (let r = g.startRow; r <= g.endRow; r++) for (let c = g.startColumn; c <= g.endColumn; c++) {
      const b = at(r, c), top = r === g.startRow, bot = r === g.endRow, lef = c === g.startColumn, rig = c === g.endColumn, T = top ? how.t : how.h, B = bot ? how.b : how.h, Lf = lef ? how.l : how.v, Rt = rig ? how.r : how.v;
      if (T !== undefined) b.t = T; if (B !== undefined) b.b = B; if (Lf !== undefined) b.l = Lf; if (Rt !== undefined) b.r = Rt; if (how.dd !== undefined) b.tl_br = how.dd; if (how.du !== undefined) b.bl_tr = how.du;
      // 맞닿은 이웃 칸에 남은 선이 겹쳐 보이지 않게
      if (top && how.t !== undefined && raw(r - 1, c, s) && at(r - 1, c)) at(r - 1, c).b = null; if (bot && how.b !== undefined && raw(r + 1, c, s) && at(r + 1, c)) at(r + 1, c).t = null;
      if (lef && how.l !== undefined && raw(r, c - 1, s) && at(r, c - 1)) at(r, c - 1).r = null; if (rig && how.r !== undefined && raw(r, c + 1, s) && at(r, c + 1)) at(r, c + 1).l = null;
    }
  }
  return put(m, s);
}
export const pen = { s: 1, c: "#000000" };                              // 마지막으로 고른 선 모양 · 색
const P = (s = pen.s, c = pen.c) => ({ s, cl: { rgb: c } });
export const BORDERS = {
  bottom: ["아래쪽 테두리", () => ({ b: P() })], top: ["위쪽 테두리", () => ({ t: P() })], left: ["왼쪽 테두리", () => ({ l: P() })], right: ["오른쪽 테두리", () => ({ r: P() })],
  none: ["테두리 없음", () => ({ t: null, b: null, l: null, r: null, h: null, v: null, dd: null, du: null })], all: ["모든 테두리", () => ({ t: P(), b: P(), l: P(), r: P(), h: P(), v: P() })], outside: ["바깥쪽 테두리", () => ({ t: P(), b: P(), l: P(), r: P() })], thick: ["굵은 바깥쪽 테두리", () => { const x = P(8); return { t: x, b: x, l: x, r: x }; }],
  dbl: ["아래쪽 이중 테두리", () => ({ b: P(7) })], bthick: ["굵은 아래쪽 테두리", () => ({ b: P(8) })], tb: ["위쪽/아래쪽 테두리", () => ({ t: P(), b: P() })], tbthick: ["위쪽/굵은 아래쪽 테두리", () => ({ t: P(), b: P(8) })], tbdbl: ["위쪽/이중 아래쪽 테두리", () => ({ t: P(), b: P(7) })], inside: ["안쪽 테두리", () => ({ h: P(), v: P() })],
};
let lastBorder = "bottom"; export const nowBorder = () => lastBorder;
const bIcon = (k) => { const h = BORDERS[k][1](), d = (x, p) => (x ? `<path d="${p}" stroke="currentColor" stroke-width="${x.s === 8 ? 2.6 : 1.5}"/>` : ""); return `<svg viewBox="0 0 20 20" fill="none"><path d="M3 3h14v14H3zM10 3v14M3 10h14" stroke="#b8c2cc" stroke-dasharray="1 1.500"/>${d(h.t, "M3 3h14")}${h.b?.s === 7 ? '<path d="M3 15.500h14M3 18h14" stroke="currentColor"/>' : d(h.b, "M3 17h14")}${d(h.l, "M3 3v14")}${d(h.r, "M17 3v14")}${d(h.h, "M3 10h14")}${d(h.v, "M10 3v14")}</svg>`; };
export const setBorder = again((k) => { lastBorder = k; return borders(BORDERS[k][1]()); });
export const borderMenu = () => {
  const it = (k) => ({ t: BORDERS[k][0], html: bIcon(k), on: () => setBorder(k) });
  return [...["bottom", "top", "left", "right"].map(it), null, ...["none", "all", "outside", "thick", "inside"].map(it), null, ...["dbl", "bthick", "tb", "tbthick", "tbdbl"].map(it), null,
    { t: "선 색", sub: () => colors((c) => { pen.c = c; }, { now: pen.c }), cls: "cols" }, { t: "선 스타일", sub: () => LINES.map(([v, t]) => { const d = el("i"); d.innerHTML = lineSvg(v); return el("button", { type: "button", title: t, "aria-label": t, class: "lin" + (pen.s === v ? " on" : ""), onclick: () => { pen.s = v; closeMenus(); } }, d); }) }, { t: "다른 테두리…", on: () => formatCells(3) }];
};

/* 칸에 붙는 표시 (잠금 해제 · 수식 숨기기 · 스파크라인) */
export function setMark(key, value, rs = sels(), s = sheet()) {
  const m = {}, e = extent(s); for (const g of rs) for (let r = g.startRow; r <= Math.min(g.endRow, Math.max(e.endRow + 300, g.startRow + 300)); r++) for (let c = g.startColumn; c <= Math.min(g.endColumn, Math.max(e.endColumn + 30, g.startColumn + 30)); c++) { const o = raw(r, c, s), cu = { ...o?.custom }, was = {}; for (const x of ["f", "si", "v", "t", "p"]) if (o?.[x] != null) was[x] = o[x];      // 엔진은 표시만 보내면 수식을 지워 버린다 → 지금 내용을 함께 보낸다
     const v = typeof value === "function" ? value(r, c) : value; if (v == null) delete cu[key]; else cu[key] = v; (m[r] ||= {})[c] = { ...was, custom: Object.keys(cu).length ? cu : null }; }
  return put(m, s);
}
export const mark = (r, c, key, s = sheet()) => raw(r, c, s)?.custom?.[key];

/* 들여쓰기 · 방향 */
export const indentOf = (st) => Math.max(0, Math.round((((st.ht === 3 ? st.pd?.r : st.pd?.l) ?? 2) - 2) / 10));
export const indent = (d) => setStyle((r, c) => { const st = styleAt(r, c), n = Math.max(0, indentOf(st) + d), R = st.ht === 3; return { ...(n && !st.ht ? { ht: 1 } : {}), pd: n ? { [R ? "r" : "l"]: 2 + n * 10 } : null }; });
export const setIndent = (n, ht) => ({ pd: n ? { [ht === 3 ? "r" : "l"]: 2 + n * 10 } : null });
export const angleOf = (st) => (st.tr?.v ? "v" : st.tr?.a ? -st.tr.a : 0);
export const setAngle = (a) => setStyle({ tr: a === "v" ? { a: 0, v: 1 } : a ? { a: -a, v: 0 } : null });

/* ───────── 셀 서식 창 ───────── */
const DATES = ["yyyy-mm-dd", 'yyyy"년" m"월" d"일" dddd', 'yyyy"년" m"월" d"일"', 'yyyy"년" m"월"', 'm"월" d"일"', "yyyy/mm/dd", "yy-mm-dd", "yy/m/d", "m/d", "m/d/yy", "mm/dd/yy", "yyyy-mm-dd h:mm", "yyyy-mm-dd AM/PM h:mm", "d-mmm-yy", "mmm-yy", "ddd", "dddd"], TIMES = ["[$-412]AM/PM h:mm:ss", "h:mm:ss", "h:mm", "AM/PM h:mm", 'h"시" mm"분" ss"초"', 'h"시" mm"분"', "[h]:mm:ss", "mm:ss", "yyyy-mm-dd h:mm"], FRAC = [["# ?/?", "한 자리 분모 (1/4)"], ["# ??/??", "두 자리 분모 (21/25)"], ["# ???/???", "세 자리 분모 (312/943)"], ["# ?/2", "분모를 2로 (1/2)"], ["# ?/4", "분모를 4로 (2/4)"], ["# ?/8", "분모를 8로 (4/8)"], ["# ??/16", "분모를 16으로 (8/16)"], ["# ?/10", "분모를 10으로 (3/10)"], ["# ??/100", "분모를 100으로 (30/100)"]], SYM = [["₩", "₩ 원"], ["$", "$ 달러"], ["€", "€ 유로"], ["¥", "¥ 엔 · 위안"], ["£", "£ 파운드"], ["", "없음"]], CUSTOM = ["General", "0", "0.00", "#,##0", "#,##0.00", "#,##0;-#,##0", "#,##0;[Red]-#,##0", "#,##0.00;[Red]-#,##0.00", `${W}#,##0`, `${W}#,##0;[Red]-${W}#,##0`, "0%", "0.00%", "0.00E+00", "# ?/?", "yyyy-mm-dd", "yyyy-mm-dd h:mm", "yy-mm-dd", "mm-dd", "h:mm", "h:mm:ss", "[h]:mm:ss", "@", '0"개"', '#,##0"원"', '000-0000-0000', "000-00-00000", '[>=100000000]0.0,,"백만";#,##0', '"▲"#,##0;"▼"#,##0;-', ";;;"], KINDS = ["일반", "숫자", "통화", "회계", "날짜", "시간", "백분율", "분수", "지수", "텍스트", "기타", "사용자 지정"], ETC = [["000-000", "우편 번호 (옛 6자리)"], ["00000", "우편 번호"], ["[<=9999999]###-####;(0##) ###-####", "전화번호 (국번 3자리)"], ["[<=99999999]####-####;(0##) ####-####", "전화번호 (국번 4자리)"], ["000-0000-0000", "휴대폰 번호"], ["000-00-00000", "사업자 등록 번호"], ["[DBNum4][$-412]General", "숫자(한글)"]];
export const sample = (p, v, t) => { if (v == null || v === "") return ""; if (t === 1 && !/@/.test(p || "")) return String(v); try { return H.numfmt.format(!p ? "General" : p, typeof v === "string" && Number.isFinite(+v) && t !== 1 ? +v : v, { locale: "ko", throws: false }); } catch { return String(v); } };
function numTab(st, a) {
  const now = styleAt(a.r, a.c).n?.pattern || "", o = raw(a.r, a.c), v = o?.v ?? "", view = el("output", { class: "smp" }), side = el("div", { class: "nopt" }), k0 = { "간단한 날짜": "날짜", "자세한 날짜": "날짜" }[kindOf(now)] || kindOf(now);
  let dec = (/\.(0+)/.exec(now) || [, now && now !== "@" ? "" : "00"])[1].length, th = /#,##/.test(now) || !now, sym = /[₩$€¥£]/.exec(now)?.[0] ?? "₩", neg = /\[Red\]/i.test(now) ? (/\[Red\]-/i.test(now) ? 2 : 1) : /\(/.test(now) ? 3 : 0; const D = () => (dec ? "." + "0".repeat(dec) : ""), q = () => (sym ? `"${sym}"` : ""), negs = (p) => [p, `${p};[Red]${p}`, `${p};[Red]-${p}`, `${p}_);(${p})`][neg];
  const setP = (p) => { st.n = p; view.textContent = sample(p, v === "" ? (/[ymdhs]/i.test(p.replace(/"[^"]*"|\[[^\]]*\]/g, "")) && p !== "General" ? 46381.5 : p === "@" ? "가나다" : 1234.5) : v, v === "" ? 0 : o?.t) || " "; };
  const nd = () => field("소수 자릿수", text(dec, (x) => { dec = Math.min(30, Math.max(0, parseInt(x) || 0)); upd(); }, { type: "number", min: 0, max: 30, style: "width:80px" })), listOf = (l, i = 0) => { const s = el("select", { class: "in lst", size: 9, onchange: () => setP(s.value) }, l.map((x) => (Array.isArray(x) ? el("option", { value: x[0] }, x[1]) : el("option", { value: x }, /[ymdhs]/i.test(x.replace(/"[^"]*"|\[[^\]]*\]/g, "")) && x !== "General" ? sample(x, 46381.5) : x)))); s.value = l.some((x) => (Array.isArray(x) ? x[0] : x) === now) ? now : (Array.isArray(l[i]) ? l[i][0] : l[i]); setP(s.value); return s; };
  const negL = () => { const s = el("select", { class: "in lst", size: 4, onchange: () => { neg = +s.value; upd(); } }, ["-1,234", "1,234 (빨강)", "-1,234 (빨강)", "(1,234)"].map((t, i) => el("option", { value: i, style: i === 1 || i === 2 ? "color:#c00" : null }, t))); s.value = neg; return field("음수", s); }; let upd = () => {};
  const go = (k) => {
    upd = () => {}; side.replaceChildren(); const note = (t) => side.append(el("p", {}, t));
    if (k === "일반") { setP("General"); note("일반 형식은 특정 서식을 지정하지 않아요."); }
    else if (k === "숫자") { upd = () => setP(negs((th ? "#,##0" : "0") + D())); side.append(nd(), check("1000 단위 구분 기호(,) 사용", th, (x) => { th = x; upd(); }), negL()); upd(); }
    else if (k === "통화") { upd = () => setP(negs(q() + "#,##0" + D())); side.append(nd(), field("기호", choose(SYM, sym, (x) => { sym = x; upd(); })), negL()); upd(); }
    else if (k === "회계") { upd = () => setP(`_-${q()}* #,##0${D()}_-;-${q()}* #,##0${D()}_-;_-${q()}* "-"${dec ? "?".repeat(dec) : ""}_-;_-@_-`); side.append(nd(), field("기호", choose(SYM, sym, (x) => { sym = x; upd(); }))); note("통화 기호와 소수점을 열에 맞추어 정렬해요."); upd(); }
    else if (k === "날짜") side.append(field("형식", listOf(DATES))); else if (k === "시간") side.append(field("형식", listOf(TIMES))); else if (k === "분수") side.append(field("형식", listOf(FRAC))); else if (k === "기타") side.append(field("형식", listOf(ETC, 1)));
    else if (k === "백분율") { upd = () => setP("0" + D() + "%"); side.append(nd()); upd(); } else if (k === "지수") { upd = () => setP("0" + D() + "E+00"); side.append(nd()); upd(); } else if (k === "텍스트") { setP("@"); note("숫자를 넣어도 글자로 다뤄요. 입력한 그대로 보여요."); }
    else { const i = text(now || "General", null, { oninput: () => setP(i.value || "General") }), s = el("select", { class: "in lst", size: 8, onchange: () => { i.value = s.value; setP(s.value); } }, [...new Set([now, ...CUSTOM].filter(Boolean))].map((x) => el("option", { value: x }, x))); side.append(field("형식", i), s); setP(i.value); note("코드를 직접 적을 수 있어요. 예: #,##0\"개\""); }
  };
  const cat = el("select", { class: "in lst cat", size: 12, "aria-label": "범주", onchange: () => go(cat.value) }, KINDS.map((k) => el("option", { value: k }, k))); cat.value = KINDS.includes(k0) ? k0 : "사용자 지정"; go(cat.value); if (now && kindOf(now) !== "일반") setP(now); else delete st.n; if (!("n" in st)) view.textContent = sample(now, v, o?.t);
  return el("div", { class: "numt" }, field("범주", cat), el("div", {}, field("보기", view), side));
}
function alignTab(st, cur) {
  let ht = cur.ht || 0, ang = angleOf(cur), n = indentOf(cur); const ind = text(n, (x) => { n = Math.max(0, Math.min(15, parseInt(x) || 0)); Object.assign(st, setIndent(n, ht)); if (n && !ht) { ht = 1; st.ht = 1; } }, { type: "number", min: 0, max: 15 });
  const a = text(ang === "v" ? 0 : ang, (x) => { ang = Math.max(-90, Math.min(90, parseInt(x) || 0)); st.tr = ang ? { a: -ang, v: 0 } : null; vert.box.checked = false; }, { type: "number", min: -90, max: 90 }), vert = check("세로쓰기", ang === "v", (x) => { st.tr = x ? { a: 0, v: 1 } : null; });
  return el("div", { class: "g2x" }, el("div", {}, el("h3", {}, "텍스트 맞춤"), field("가로", choose([[0, "일반"], [1, "왼쪽 (들여쓰기)"], [2, "가운데"], [3, "오른쪽 (들여쓰기)"], [4, "양쪽 맞춤"]], ht, (x) => { ht = +x; st.ht = ht || null; if (n) Object.assign(st, setIndent(n, ht)); })), field("세로", choose([[1, "위쪽"], [2, "가운데"], [3, "아래쪽"]], cur.vt || 3, (x) => { st.vt = +x; })), field("들여쓰기", ind)),
    el("div", {}, el("h3", {}, "방향"), field("각도", a), vert, el("h3", {}, "텍스트 조정"), check("텍스트 줄 바꿈", cur.tb === 3, (x) => { st.tb = x ? 3 : null; }), check("셀에 맞춤", !!cur.stf, (x) => { st.$fit = x; }), check("셀 병합", FR(sel()).isMerged(), (x) => { st.$merge = x; })));
}
const cbox = (now, fn, none) => { let c = now; const i = el("i"), b = el("button", { type: "button", class: "cpick", onclick: () => pop(b, colors((v) => { c = v; show(); fn(v); }, { none, now: c }), { cls: "cols" }) }, i, el("span")), show = () => { i.style.background = c || "transparent"; i.classList.toggle("no", !c); b.lastChild.textContent = c || none || "자동"; }; show(); return b; };
export { cbox };
function fontTab(st, cur) {
  const pv = el("div", { class: "fpv" }, "가나다 AaBbCc 123"), s = { ...cur }, show = () => { pv.style.cssText = `font-family:'${s.ff || "맑은 고딕"}';font-size:${Math.min(30, s.fs || 11)}pt;font-weight:${s.bl ? 700 : 400};font-style:${s.it ? "italic" : "normal"};color:${s.cl?.rgb || "#000"};text-decoration:${[s.ul?.s && "underline", s.st?.s && "line-through"].filter(Boolean).join(" ") || "none"}`; }, set = (p) => { Object.assign(st, p); Object.assign(s, p); show(); }; show();
  const names = () => [...new Set([cur.ff || "맑은 고딕", ...F.names()])], ff = choose(names(), cur.ff || "맑은 고딕", (x) => set({ ff: x })); ff.addEventListener("pointerdown", () => F.wake?.()?.catch?.(() => {}));
  H.on.refont = () => { if (!ff.isConnected) return; const have = new Set([...ff.options].map((o) => o.value)); ff.append(...names().filter((n) => !have.has(n)).map((n) => el("option", { value: n }, n))); };      // 설치된 글꼴은 나중에 들어온다
  return el("div", {}, el("div", { class: "g3x" }, field("글꼴", ff), field("글꼴 스타일", choose([["00", "보통"], ["01", "기울임꼴"], ["10", "굵게"], ["11", "굵은 기울임꼴"]], `${cur.bl ? 1 : 0}${cur.it ? 1 : 0}`, (x) => set({ bl: +x[0], it: +x[1] }))), field("크기", text(cur.fs || 11, (x) => set({ fs: Math.max(1, Math.min(409, parseFloat(x) || 11)) }), { type: "number", min: 1, max: 409, step: "0.5" }))),
    el("div", { class: "g3x" }, field("밑줄", choose([[0, "없음"], [12, "실선"], [10, "이중 실선"], [18, "실선(회계용)"], [19, "이중 실선(회계용)"]], cur.ul?.s ? cur.ul.t || 12 : 0, (x) => set({ ul: +x ? { s: 1, t: +x } : { s: 0 } }))), field("색", cbox(cur.cl?.rgb, (c) => set({ cl: c ? { rgb: c } : null }), "자동")), el("div", { class: "effs" }, check("취소선", !!cur.st?.s, (x) => set({ st: x ? { s: 1 } : null })), check("위 첨자", cur.va === 3, (x) => { sub.box.checked = false; set({ va: x ? 3 : 1 }); }), sub(cur, set))), field("미리 보기", pv));
}
function sub(cur, set) { const c = check("아래 첨자", cur.va === 2, (x) => set({ va: x ? 2 : 1 })); sub.box = c.box; return c; }
function borderTab(st, cur, r) {
  const now = { t: cur.bd?.t, b: cur.bd?.b, l: cur.bd?.l, r: cur.bd?.r, dd: cur.bd?.tl_br, du: cur.bd?.bl_tr }, multi = r.startRow !== r.endRow || r.startColumn !== r.endColumn, how = (st.$bd = {}), box = el("div", { class: "bpv" }), E = { t: "M20 20H180", b: "M20 120H180", l: "M20 20V120", r: "M180 20V120", h: "M20 70H180", v: "M100 20V120", dd: "M20 20 180 120", du: "M20 120 180 20" }, NM = { t: "위쪽", b: "아래쪽", l: "왼쪽", r: "오른쪽", h: "안쪽 가로", v: "안쪽 세로", dd: "아래로 대각선", du: "위로 대각선" };
  const draw = () => { box.innerHTML = `<svg viewBox="0 0 200 140">${Object.entries(E).map(([k, d]) => { const x = k in how ? how[k] : now[k]; return `<g data-e="${k}"><path d="${d}" stroke="transparent" stroke-width="14"/>${x ? (x.s === 7 ? `<path d="${d}" stroke="${x.cl?.rgb || "#000"}" stroke-width="4"/><path d="${d}" stroke="#fff" stroke-width="1.500"/>` : `<path d="${d}" stroke="${x.cl?.rgb || "#000"}" stroke-width="${(THICK[x.s] || 1) * 1.2}" stroke-dasharray="${DASH[x.s] || ""}"/>`) : k === "h" || k === "v" ? (multi ? `<path d="${d}" stroke="#dbe1e8" stroke-dasharray="2 3"/>` : "") : k.length > 1 ? "" : `<path d="${d}" stroke="#dbe1e8" stroke-dasharray="2 3"/>`}</g>`; }).join("")}</svg>`; for (const b of btns) b.setAttribute("aria-pressed", String(!!(b.dataset.e in how ? how[b.dataset.e] : now[b.dataset.e]))); };
  const tog = (k) => { const x = k in how ? how[k] : now[k], p = P(); how[k] = x && x.s === p.s && (x.cl?.rgb || "#000000") === p.cl.rgb ? null : p; draw(); }, all = (o) => { Object.assign(how, o); draw(); };
  const keys = Object.keys(E).filter((k) => multi || (k !== "h" && k !== "v")), btns = keys.map((k) => { const b = el("button", { type: "button", class: "tb", "data-e": k, title: NM[k], onclick: () => tog(k) }); b.innerHTML = `<svg viewBox="0 0 200 140" fill="none"><path d="M20 20H180V120H20z" stroke="#cbd5e1" stroke-width="6"/><path d="${E[k]}" stroke="currentColor" stroke-width="14"/></svg>`; return b; }); box.addEventListener("click", (e) => { const g = e.target.closest("g"); if (g && keys.includes(g.dataset.e)) tog(g.dataset.e); });
  const styles = el("div", { class: "blns" }, LINES.map(([v, t]) => { const b = el("button", { type: "button", title: t, "aria-pressed": String(pen.s === v), onclick: () => { pen.s = v; for (const x of styles.children) x.setAttribute("aria-pressed", String(x === b)); } }); b.innerHTML = lineSvg(v); return b; })); draw();
  return el("div", { class: "g2x" }, el("div", {}, el("h3", {}, "선"), styles, field("색", cbox(pen.c, (c) => { pen.c = c || "#000000"; }))), el("div", {}, el("h3", {}, "미리 설정"), el("div", { class: "row" }, el("button", { type: "button", class: "tb ln", onclick: () => all({ t: null, b: null, l: null, r: null, h: null, v: null, dd: null, du: null }) }, "없음"), el("button", { type: "button", class: "tb ln", onclick: () => all({ t: P(), b: P(), l: P(), r: P() }) }, "윤곽선"), el("button", { type: "button", class: "tb ln", disabled: !multi, onclick: () => all({ h: P(), v: P() }) }, "안쪽")), el("h3", {}, "테두리"), box, el("div", { class: "row bbt" }, btns)));
}
function fillTab(st, cur) { let c = cur.bg?.rgb; const v = el("div", { class: "fillp" }), show = () => { v.style.background = c || "#fff"; }, g = el("div", { class: "cmenu cols flat" }, colors((x) => { c = x; st.bg = x ? { rgb: x } : null; show(); }, { none: "채우기 없음", now: c }).map((x) => (typeof x === "string" ? el("small", { class: "mh" }, x) : x))); show(); return el("div", { class: "g2x" }, el("div", {}, el("h3", {}, "배경색"), g), el("div", {}, el("h3", {}, "보기"), v)); }
function lockTab(st, a) { const lk = !mark(a.r, a.c, "u"), hd = !!mark(a.r, a.c, "h"); return el("div", {}, check("잠금", lk, (x) => { st.$lock = x; }), check("숨김 (수식 가리기)", hd, (x) => { st.$hide = x; }), el("p", {}, "검토 탭에서 「시트 보호」를 켜야 셀 잠금과 수식 숨기기가 적용돼요. 잠금을 풀어 둔 셀은 보호 중에도 고칠 수 있어요.")); }
export async function formatCells(tab = 0) {
  const r = sel(), a = active(), cur = styleAt(a.r, a.c), st = {}, T = tabs([["표시 형식", () => numTab(st, a)], ["맞춤", () => alignTab(st, cur)], ["글꼴", () => fontTab(st, cur)], ["테두리", () => borderTab(st, cur, r)], ["채우기", () => fillTab(st, cur)], ["보호", () => lockTab(st, a)]]); if (tab) T.go(tab);
  if (!(await win("셀 서식", T, undefined, { wide: 620 }))) return;
  await again(() => group(async () => {
    const r = sel(), rs = sels(), s = sheet(), { n, $bd, $merge, $lock, $hide, $fit, ...style } = st; if (Object.keys(style).length) await setStyle(style, rs, s); if (n !== undefined) await setFmt(n === "General" ? "" : n, rs, s); if ($bd && Object.keys($bd).length) await borders($bd, rs, s);
    if ($merge === true) FR(r, s).merge(); else if ($merge === false) FR(r, s).breakApart(); if ($lock !== undefined) await setMark("u", $lock ? null : 1, rs, s); if ($hide !== undefined) await setMark("h", $hide ? 1 : null, rs, s); if ($fit !== undefined) await run("sheet.command.set-shrink-to-fit", { ...ids(), value: $fit ? 1 : 0 });
  }))();
}
