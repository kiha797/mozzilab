// 홈 탭의 기능: 붙여넣기, 병합, 표 서식, 셀 스타일, 자동 합계, 채우기, 지우기, 셀 넣기 · 빼기 · 크기, 찾아 고르기
import { H, Oops, el, book, sheet, run, runS, ids, sels, sel, active, one, box, FR, select, extent, clip, raw, has, region, target, cellNum, styleAt, hasHead, group, again, put, cellOf, setStyle, setFmt, shift, formulaAt, win, field, check, radio, choose, text, colors, rangeIn, readRef, absRef, refOf, colName, isAllRows, isAllCols, uid, svc, inside, cross, ext, setExt, shown, fmtOf, closeMenus, focusGrid, safe } from "./hub.js";
import { TABLES, CELLS, joinTheme, splitTheme } from "./styles.js";
import { setMark, mark } from "./format.js";
import { clearRules } from "./condfmt.js";

export const cmd = (id, value) => run("sheet.command." + id, value === undefined ? undefined : { value });
export const setAlign = (k, v) => setStyle({ [k]: (styleAt(active().r, active().c)[k] || 0) === v ? null : v });

/* ───────── 붙여넣기 ───────── */
// 복사한 순간의 칸을 따로 기억해 둔다 → 값만 · 서식만 · 더하기 · 행/열 바꿈이 브라우저 허락 없이 된다
let buf = null; const deep = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
export function remember(cut) {
  if (!sels().length) return; const s = sheet(), r = sel(), g = isAllRows(r, s) || isAllCols(r, s) ? clip(r, s) : r, cells = [], w = s.getSheet();
  for (let i = g.startRow; i <= g.endRow; i++) { const l = []; for (let c = g.startColumn; c <= g.endColumn; c++) { const o = raw(i, c, s); l.push(o ? { ...deep(o), f: formulaAt(i, c, s) || null, st: deep(styleAt(i, c, s)) } : null); } cells.push(l); }
  buf = { sid: s.getSheetId(), g, cells, cut, widths: cells[0].map((_, i) => w.getColumnWidth(g.startColumn + i)), merges: s.getMergeData().map((m) => m.getRange()).filter((m) => m.startRow >= g.startRow && m.endRow <= g.endRow && m.startColumn >= g.startColumn && m.endColumn <= g.endColumn) };
}
export const cut = () => H.on.objCopy?.(true) || run("sheet.command.cut"), copy = () => H.on.objCopy?.() || run("sheet.command.copy"), paste = async () => (await H.on.objPaste?.()) || run("sheet.command.paste");
const need = () => { if (!buf) throw new Oops("먼저 복사할 칸을 고르고 복사(Ctrl+C)해 주세요."); }, turn = (bd) => (bd ? { t: bd.l, l: bd.t, b: bd.r, r: bd.b, tl_br: bd.tl_br, bl_tr: bd.bl_tr } : bd), prune = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v != null));
export async function pasteAs({ what = "all", op = "", skip = false, flip = false, link = false }) {
  need(); const s = sheet(), src = buf.cells, H0 = src.length, W0 = src[0].length, h = flip ? W0 : H0, w = flip ? H0 : W0, d = sel(), dh = d.endRow - d.startRow + 1, dw = d.endColumn - d.startColumn + 1, R = dh % h === 0 && dh < 20000 ? dh / h : 1, K = dw % w === 0 && dw < 2000 ? dw / w : 1, from = book().getSheetBySheetId(buf.sid)?.getSheetName(), to = box(d.startRow, d.startColumn, d.startRow + h * R - 1, d.startColumn + w * K - 1);
  const m = {}, wipe = {}, wantV = /all|formula|value|noborder/.test(what), wantF = /all|formula|noborder/.test(what), wantS = /^(all|format|noborder)$/.test(what) && !link, wantN = /fmt$/.test(what);
  if (to.endRow >= s.getMaxRows()) s.setRowCount(to.endRow + 50); if (to.endColumn >= s.getMaxColumns()) s.setColumnCount(to.endColumn + 5);
  if (what === "width") return group(() => { for (let k = 0; k < K; k++) buf.widths.forEach((x, i) => s.setColumnWidth(d.startColumn + k * w + i, x)); });
  for (let a = 0; a < R; a++) for (let b = 0; b < K; b++) for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
    const o = flip ? src[j][i] : src[i][j], r = d.startRow + a * h + i, c = d.startColumn + b * w + j, q = {}, sr = buf.g.startRow + (flip ? j : i), sc = buf.g.startColumn + (flip ? i : j); if (skip && !has(o)) continue;
    if (link) Object.assign(q, cellOf(`=${from === s.getSheetName() ? "" : `'${String(from).replace(/'/g, "''")}'!`}${colName(sc)}${sr + 1}`));
    else if (wantV) {
      const mv = (f) => shift(f, c - sc, r - sr), of = formulaAt(r, c, s), old = raw(r, c, s);
      if (op) {
        if (has(old) && !of && !Number.isFinite(cellNum(old))) continue; const x = cellNum(o) || 0, y = cellNum(old) || 0;
        if ((wantF && o?.f) || of) Object.assign(q, cellOf(`=(${(of || "=" + y).slice(1)})${op}(${(wantF && o?.f ? mv(o.f) : "=" + x).slice(1)})`)); else { const z = op === "+" ? y + x : op === "-" ? y - x : op === "*" ? y * x : x ? y / x : NaN; Object.assign(q, Number.isFinite(z) ? cellOf(+z.toPrecision(15)) : cellOf("#DIV/0!")); }
      } else if (wantF && o?.f) Object.assign(q, cellOf(mv(o.f)), { v: o.v ?? null, t: o.t ?? null }); else Object.assign(q, { v: o?.v ?? null, t: o?.t ?? null, p: /all|noborder/.test(what) ? o?.p ?? null : null, f: null, si: null });
    }
    if (wantS) { const st = prune(o?.st); if (what === "noborder") delete st.bd; else if (flip && st.bd) st.bd = prune(turn(st.bd)); (wipe[r] ||= {})[c] = { s: null }; if (Object.keys(st).length) q.s = st; } else if (wantN && o?.st?.n) q.s = { n: o.st.n };
    if (Object.keys(q).length) (m[r] ||= {})[c] = q;
  }
  await group(async () => {
    if (wantS) { if (s.getMergeData().some((x) => cross(x.getRange(), to))) FR(to, s).breakApart(); await put(wipe, s); } await put(m, s);
    if (wantS) for (const x of buf.merges) for (let a = 0; a < R; a++) for (let b = 0; b < K; b++) { const y = [x.startRow - buf.g.startRow, x.startColumn - buf.g.startColumn, x.endRow - buf.g.startRow, x.endColumn - buf.g.startColumn], [p, q, u, v] = flip ? [y[1], y[0], y[3], y[2]] : y, or = d.startRow + a * h, oc = d.startColumn + b * w; FR(box(p + or, q + oc, u + or, v + oc), s).merge(); }
  }); select(to, s);
}
export const pasteMenu = () => [{ t: "붙여넣기", key: "Ctrl+V", ic: "paste", on: paste }, null, "붙여넣을 것", ...[["수식", { what: "formula" }], ["값", { what: "value" }], ["값 및 숫자 서식", { what: "valuefmt" }], ["서식", { what: "format" }], ["테두리만 제외", { what: "noborder" }], ["원본 열 너비 유지", { w: 1 }], ["행/열 바꿈", { flip: true }], ["연결하여 붙여넣기", { link: true }]].map(([t, o]) => ({ t, off: !buf, on: () => (o.w ? group(async () => { await pasteAs({}); await pasteAs({ what: "width" }); }) : pasteAs(o)) })), null, { t: "선택하여 붙여넣기…", key: "Ctrl+Alt+V", off: !buf, on: pasteSpecial }];
export async function pasteSpecial() {
  need(); const o = { what: "all", op: "" }, l = [["all", "모두"], ["formula", "수식"], ["value", "값"], ["format", "서식"], ["noborder", "테두리만 제외"], ["width", "열 너비"], ["formulafmt", "수식 및 숫자 서식"], ["valuefmt", "값 및 숫자 서식"]], ops = [["", "없음"], ["+", "더하기"], ["-", "빼기"], ["*", "곱하기"], ["/", "나누기"]];
  const b = el("div", {}, el("h3", {}, "붙여넣기"), el("div", { class: "g2x" }, l.map(([v, t]) => radio("pw", t, v === "all", () => { o.what = v; }))), el("h3", {}, "연산"), el("div", { class: "g2x" }, ops.map(([v, t]) => radio("po", t, !v, () => { o.op = v; }))), el("div", { class: "g2x sepT" }, check("내용 있는 셀만 붙여넣기", false, (x) => { o.skip = x; }), check("행/열 바꿈", false, (x) => { o.flip = x; })));
  const r = await win("선택하여 붙여넣기", b, [["연결하여 붙여넣기", "link"], ["확인", true, "main"], ["취소", null]]); if (r) await pasteAs(r === "link" ? { ...o, link: true } : o);
}

/* ───────── 병합 ───────── */
export const merged = () => { const r = sel(); return sheet().getMergeData().some((m) => cross(m.getRange(), r)); };
const mergeAs = (across, center) => async () => {
  const r = sel(), g = clip(r); if (one(r)) return; let n = 0; for (let i = g.startRow; i <= g.endRow; i++) { if (across) n = 0; for (let c = g.startColumn; c <= g.endColumn; c++) if (has(raw(i, c))) n++; if (n > 1) break; }
  if (n > 1 && !(await win("셀 병합", el("p", {}, "셀을 병합하면 왼쪽 위에 있는 값만 남고 나머지 값은 사라져요."), [["병합", true, "main"], ["취소", null]]))) return;
  await group(async () => { const f = FR(r); across ? f.mergeAcross({ isForceMerge: true }) : f.merge({ isForceMerge: true }); if (center) await setStyle({ ht: 2 }, [r]); });
};
export const unmerge = () => run("sheet.command.remove-worksheet-merge"), merge = again(() => (merged() ? unmerge() : mergeAs(false, true)()));
export const mergeMenu = [{ t: "병합하고 가운데 맞춤", on: merge }, { t: "전체 병합", on: mergeAs(true) }, { t: "셀 병합", on: mergeAs(false) }, { t: "셀 분할", on: unmerge }];

/* ───────── 표 ───────── */
export const tableAt = (r = active().r, c = active().c, s = sheet()) => s.getSubTableInfos().find((t) => inside(r, c, t.range));
export const setTable = (o, t = tableAt()) => run("sheet.command.set-table-config", { unitId: book().getId(), tableId: t.id, ...o });
export const tableJson = (t = tableAt()) => { const x = svc("TableManager").getTableById(book().getId(), t.id); return x?.toJSON?.() ?? null; };
export const themeOf = (t = tableAt()) => splitTheme(svc("TableManager").getTableById(book().getId(), t.id)?.getTableStyleId());
export const setTheme = (o, t = tableAt()) => { const now = themeOf(t); return setTable({ theme: joinTheme(o.name ?? now.name, o.bands ?? now.bands) }, t); };
const nextTable = () => { const l = new Set(book().getSheets().flatMap((s) => s.getSubTableInfos().map((t) => t.name))); let i = 1; while (l.has("표" + i)) i++; return "표" + i; };
export async function makeTable(style = "TableStyleMedium2") {
  if (tableAt()) return setTheme({ name: style }); let g = target(), ref = absRef(g), head = hasHead(g);
  if (!(await win("표 만들기", el("div", {}, field("표에 사용할 데이터", rangeIn(ref, { fn: (v) => { ref = v; } })), check("머리글 포함", head, (v) => { head = v; }))))) return; const q = readRef(ref); if (!q) throw new Oops("범위를 확인해 주세요."); g = q.r; const s = q.s;
  if (s.getSubTableInfos().some((t) => cross(t.range, g))) throw new Oops("다른 표와 겹칠 수 없어요."); if (s.getMergeData().some((m) => cross(m.getRange(), g))) throw new Oops("병합된 셀이 있으면 표로 만들 수 없어요. 병합을 먼저 풀어 주세요.");
  await group(async () => {
    const m = {}, seen = new Set(); if (!head) { s.insertRowsBefore(g.startRow, 1); g = { ...g, endRow: g.endRow + 1 }; }
    for (let c = g.startColumn; c <= g.endColumn; c++) { const v = head ? FR(box(g.startRow, c), s).getDisplayValue() : "", b = v || `열${c - g.startColumn + 1}`; let n = b, k = 2; while (seen.has(n.toLowerCase())) n = b + k++; seen.add(n.toLowerCase()); if (n !== v || raw(g.startRow, c, s)?.t !== 1) m[c] = cellOf(n); }
    if (Object.keys(m).length) await put({ [g.startRow]: m }, s); if (g.endRow === g.startRow) g = { ...g, endRow: g.startRow + 1 }; if (s.getFilter?.()) await run("sheet.command.remove-sheet-filter", ids());
    if (!(await s.addTable(nextTable(), g, uid("t"), { tableStyleId: style, showHeader: true, showAutoFilter: true, showFooter: false }))) throw new Oops("표를 만들지 못했어요. 범위를 확인해 주세요.");
  }); select(g, s);
}
// 머리글 행 · 요약 행 켜고 끄기: 엔진에 없는 기능이라 표를 같은 이름으로 다시 만든다 (되돌리기 한 번)
async function remake(t, range, o, s = sheet()) { const j = tableJson(t).options, id = t.id, name = t.name; if (!(await s.removeTable(id)) || !(await s.addTable(name, range, id, { tableStyleId: j.tableStyleId, showHeader: j.showHeader !== false, showAutoFilter: j.showAutoFilter !== false, showFooter: !!j.showFooter, ...o }))) throw new Oops("표를 바꾸지 못했어요."); }
const freeRow = (r, g, s) => { for (let c = g.startColumn; c <= g.endColumn; c++) if (has(raw(r, c, s))) return false; return true; }, down = async (r, g, s) => { const at = sel(); await run("sheet.command.insert-range-move-down", { ...ids(s.getSheetId()), range: box(r, g.startColumn, r, g.endColumn) }); select(at, s); };      // 밀어 내린 뒤에도 고른 칸은 그대로
const blankRow = (r, g) => ({ [r]: Object.fromEntries(Array.from({ length: g.endColumn - g.startColumn + 1 }, (_, i) => [g.startColumn + i, { ...cellOf(null), s: null }])) });
export async function totalRow(v, t = tableAt()) {
  const s = sheet(), g = t.range, j = tableJson(t).options, e = g.endRow; if (!!j.showFooter === !!v) return;
  await group(async () => {
    if (!v) { await put(blankRow(e, g), s); return remake(t, { ...g, endRow: e - 1 }, { showFooter: false }, s); }
    if (e + 1 >= s.getMaxRows()) s.setRowCount(e + 50); if (!freeRow(e + 1, g, s)) await down(e + 1, g, s); const m = {}, r0 = g.startRow + (j.showHeader === false ? 0 : 1); let any = false;
    for (let c = g.startColumn; c <= g.endColumn; c++) m[c] = { s: { bl: 1, bd: { t: { s: 7, cl: { rgb: "#7F7F7F" } } }, ...(fmtOf(e, c, s) ? { n: { pattern: fmtOf(e, c, s) } } : {}) } };
    for (let c = g.endColumn; c > g.startColumn && !any; c--) { any = Number.isFinite(cellNum(raw(e, c, s))) || !!formulaAt(e, c, s); if (any || c === g.endColumn) Object.assign(m[c], any ? cellOf(`=SUBTOTAL(109,${refOf(box(r0, c, e, c))})`) : {}); } if (!any && g.endColumn > g.startColumn) Object.assign(m[g.endColumn], cellOf(`=SUBTOTAL(103,${refOf(box(r0, g.endColumn, e, g.endColumn))})`)); Object.assign(m[g.startColumn], cellOf("요약"));
    await put({ [e + 1]: m }, s); await remake(t, { ...g, endRow: e + 1 }, { showFooter: true }, s);
  });
}
export async function headRow(v, t = tableAt()) {
  const s = sheet(), g = t.range, j = tableJson(t).options, keep = ext().thead || {}; if ((j.showHeader !== false) === !!v) return;
  await group(async () => {
    if (!v) { const names = shown({ ...g, endRow: g.startRow }, s)[0]; setExt("thead", { ...keep, [t.id]: names }); await put(blankRow(g.startRow, g), s); return remake(t, { ...g, startRow: g.startRow + 1 }, { showHeader: false }, s); }
    let r = g.startRow - 1, d = 0; if (r < 0 || !freeRow(r, g, s)) { await down(g.startRow, g, s); r = g.startRow; d = 1; } const names = keep[t.id] || []; await put({ [r]: Object.fromEntries(Array.from({ length: g.endColumn - g.startColumn + 1 }, (_, i) => [g.startColumn + i, cellOf(names[i] || `열${i + 1}`)])) }, s);
    await remake(tableAt(g.startRow + d, g.startColumn, s) || t, { ...g, startRow: r, endRow: g.endRow + d }, { showHeader: true }, s);
  });
}
export async function renameTable(name, t) { if (!t || name === t.name) return; if (!/^[\p{L}_\\][\p{L}\p{N}_.]*$/u.test(name) || /^[A-Z]{1,3}\d+$/i.test(name)) throw new Oops("표 이름은 글자로 시작하고 띄어쓰기 없이 적어 주세요."); if (book().getSheets().some((s) => s.getSubTableInfos().some((x) => x.id !== t.id && x.name.toLowerCase() === name.toLowerCase())) || book().getDefinedName(name)) throw new Oops("같은 이름이 있어요."); await setTable({ name }, t); }
export async function resizeTable(t) { let v = absRef(t.range); await win("표 크기 조정", field("표의 새 데이터 범위", rangeIn(v, { fn: (x) => { v = x; } })), [["확인", async () => { const q = readRef(v); if (!q || q.r.startRow !== t.range.startRow || q.r.endRow <= q.r.startRow || !cross(q.r, t.range)) throw new Oops("머리글 행은 그대로 두고, 원래 표와 겹치는 범위를 골라 주세요."); await setTable({ updateRange: { newRange: q.r } }, t); }, "main"], ["취소", null]]); }
const thumb = (t) => {
  const b = el("button", { type: "button", class: "tst", title: t.label, "aria-label": t.label, onclick: safe(async () => { closeMenus(); await makeTable(t.name); }) }), s = t.style, f = (k) => s[k]?.bg?.rgb || "#fff", L = (k) => (s[k]?.bd?.b || s.wholeStyle?.bd?.b)?.cl?.rgb, keys = ["headerRowStyle", "firstRowStyle", "secondRowStyle", "firstRowStyle", "secondRowStyle"], dark = (h) => parseInt(h.slice(1, 3), 16) * 3 + parseInt(h.slice(3, 5), 16) * 6 + parseInt(h.slice(5, 7), 16) < 1300 && h.length === 7;
  b.innerHTML = `<svg viewBox="0 0 50 35">${keys.map((k, i) => `<rect y="${i * 7}" width="50" height="7" fill="${f(k)}"/>${L(k) ? `<path d="M0 ${i * 7 + 6.7}H50" stroke="${L(k)}" stroke-width=".7"/>` : ""}<path d="M5 ${i * 7 + 3.5}h8m8 0h8m8 0h8" stroke="${dark(f(k)) ? "#fff" : "#475569"}"/>`).join("")}</svg>`; return b;
};
export const tableMenu = () => [...["밝게", "보통", "어둡게"].flatMap((g) => [g, el("div", { class: "tsts" }, TABLES.filter((t) => t.group === g).map(thumb))]), null, { t: "표 서식 없음", off: !tableAt(), on: () => setTheme({ name: "" }) }];
export async function toRange() {
  const t = tableAt(), s = sheet(), g = t.range, m = {}; if (!(await win("범위로 변환", el("p", {}, "표를 정상 범위로 바꿀까요? 색과 테두리는 남고 표 기능만 없어져요."), [["예", true, "main"], ["아니요", null]]))) return;
  for (let r = g.startRow; r <= g.endRow; r++) for (let c = g.startColumn; c <= g.endColumn; c++) { const x = s.getSheet().getCell(r, c)?.themeStyle, y = {}; for (const k of ["bg", "cl", "bl", "bd"]) if (x?.[k]) y[k] = deep(x[k]); if (Object.keys(y).length) (m[r] ||= {})[c] = { s: y }; } await group(async () => { await s.removeTable(t.id); await put(m, s); });
}

/* ───────── 셀 스타일 ───────── */
export const applyStyle = (st) => (!st ? run("sheet.command.clear-selection-format") : st.n ? setFmt(st.n.pattern) : setStyle(st));
export const styleMenu = () => CELLS.flatMap(([g, l]) => [g, el("div", { class: "css" + (l.length > 20 ? " six" : "") }, l.map(([t, st]) => el("button", { type: "button", onclick: safe(async () => { closeMenus(); await applyStyle(st); focusGrid(); }), style: st ? `background:${st.bg?.rgb || "#fff"};color:${st.cl?.rgb || "#0f172a"};font-weight:${st.bl ? 700 : 400};font-style:${st.it ? "italic" : "normal"};font-size:${st.fs ? 15 : 12}px;${st.bd?.b ? `border-bottom:${st.bd.b.s === 7 ? "3px double" : "2px solid"} ${st.bd.b.cl.rgb}` : ""}` : null }, t)))]);

/* ───────── 자동 합계 ───────── */
export const SUMS = [["SUM", "합계"], ["AVERAGE", "평균"], ["COUNT", "숫자 개수"], ["MAX", "최대값"], ["MIN", "최소값"]];
export async function autoSum(fn = "SUM") {
  const s = sheet(), r = sel(), isN = (i, c) => i >= 0 && c >= 0 && (Number.isFinite(cellNum(raw(i, c, s))) || !!formulaAt(i, c, s)), F = (...g) => cellOf(`=${fn}(${refOf(box(...g))})`), m = {};
  if (one(r)) {
    const { r: i, c } = active(); let a = i - 1, b = c - 1; if (isN(a, c)) { while (isN(a - 1, c)) a--; m[i] = { [c]: F(a, c, i - 1, c) }; } else if (isN(i, b)) { while (isN(i, b - 1)) b--; m[i] = { [c]: F(i, b, i, c - 1) }; }
    if (!m[i]) return run("formula-ui.operation.insert-function", { value: fn }); return put(m, s);
  }
  const g = clip(r, s), R = { ...r, endRow: isAllRows(r, s) ? g.endRow + 1 : r.endRow, endColumn: isAllCols(r, s) ? g.endColumn + 1 : r.endColumn }, none = (r0, c0, r1, c1) => { for (let i = r0; i <= r1; i++) for (let c = c0; c <= c1; c++) if (has(raw(i, c, s))) return false; return true; }, eR = R.endRow > R.startRow && none(R.endRow, R.startColumn, R.endRow, R.endColumn), eC = R.endColumn > R.startColumn && none(R.startRow, R.endColumn, R.endRow, R.endColumn);
  if (R.startRow === R.endRow || (eC && !eR)) { const e = eC ? R.endColumn - 1 : R.endColumn; for (let i = R.startRow; i <= R.endRow; i++) m[i] = { [e + 1]: F(i, R.startColumn, i, e) }; }
  else { const e = eR ? R.endRow - 1 : R.endRow, ce = eC ? R.endColumn - 1 : R.endColumn; m[e + 1] = {}; for (let c = R.startColumn; c <= ce; c++) { let any = false; for (let i = R.startRow; i <= e && !any; i++) any = isN(i, c); if (any) m[e + 1][c] = F(R.startRow, c, e, c); } if (eC) for (let i = R.startRow; i <= e + 1; i++) (m[i] ||= {})[ce + 1] = F(i, R.startColumn, i, ce); }
  await put(m, s);
}
export const sumMenu = () => [...SUMS.map(([f, t]) => ({ t, on: () => autoSum(f) })), null, { t: "기타 함수…", on: () => H.on.fx() }];

/* ───────── 채우기 ───────── */
export async function fill(dir) {
  const s = sheet(), m = {}, wipe = {}; let g = sel(); if (dir === "down" && g.startRow === g.endRow) { if (!g.startRow) return; g = { ...g, startRow: g.startRow - 1 }; } if (dir === "right" && g.startColumn === g.endColumn) { if (!g.startColumn) return; g = { ...g, startColumn: g.startColumn - 1 }; } if (isAllRows(g, s)) g = { ...g, endRow: extent(s).endRow };
  for (let r = g.startRow; r <= g.endRow; r++) for (let c = g.startColumn; c <= g.endColumn; c++) { const sr = dir === "down" ? g.startRow : dir === "up" ? g.endRow : r, sc = dir === "right" ? g.startColumn : dir === "left" ? g.endColumn : c; if (sr === r && sc === c) continue; const o = raw(sr, sc, s), f = formulaAt(sr, sc, s); (wipe[r] ||= {})[c] = { s: null }; (m[r] ||= {})[c] = { v: o?.v ?? null, t: o?.t ?? null, p: deep(o?.p) ?? null, si: null, f: f ? shift(f, c - sc, r - sr) : null, ...(o?.s ? { s: deep(styleAt(sr, sc, s)) } : {}) }; }
  await group(async () => { await put(wipe, s); await put(m, s); });
}
const DAY = 864e5, ymd = (v) => new Date((v - 25569) * DAY), dser = (y, m, d) => Date.UTC(y, m, d) / DAY + 25569;
export async function series() {
  const g = sel(), s = sheet(), o = { by: g.endRow - g.startRow >= g.endColumn - g.startColumn ? "c" : "r", kind: "add", unit: "d", step: "1", stop: "" }; if (!Number.isFinite(cellNum(raw(g.startRow, g.startColumn, s)))) throw new Oops("시작할 숫자나 날짜가 있는 칸부터 골라 주세요."); const unit = field("날짜 단위", choose([["d", "일"], ["w", "평일"], ["m", "월"], ["y", "년"]], "d", (v) => { o.unit = v; })); unit.hidden = true;
  await win("연속 데이터", el("div", {}, el("div", { class: "g2x" }, field("방향", choose([["r", "행"], ["c", "열"]], o.by, (v) => { o.by = v; })), field("유형", choose([["add", "선형"], ["mul", "급수"], ["date", "날짜"]], "add", (v) => { o.kind = v; unit.hidden = v !== "date"; }))), unit, el("div", { class: "g2x" }, field("단계 값", text("1", (v) => { o.step = v; })), field("종료 값", text("", (v) => { o.stop = v; }))), el("p", {}, "종료 값을 비우면 고른 칸까지만 채워요.")), [["확인", async () => {
    const k = +o.step, end = o.stop.trim() === "" ? null : +o.stop, C = o.by === "c", free = end != null && one(g); if (!Number.isFinite(k) || (end != null && !Number.isFinite(end))) throw new Oops("숫자를 넣어 주세요."); if (k === 0 || (o.kind === "mul" && k === 1 && free)) throw new Oops("단계 값을 확인해 주세요.");
    const next = (v, i, a) => { if (o.kind === "mul") return v * k; if (o.kind === "add" || o.unit === "d") return a + k * i; if (o.unit === "w") { let x = v, n = Math.abs(k); while (n) { x += Math.sign(k); const w = ymd(x).getUTCDay(); if (w && w < 6) n--; } return x; } const d = ymd(a), y = d.getUTCFullYear(), q = d.getUTCMonth() + (o.unit === "m" ? 1 : 12) * k * i; return dser(y, q, Math.min(d.getUTCDate(), new Date(Date.UTC(y, q + 1, 0)).getUTCDate())); };
    const m = {}, lines = C ? g.endColumn - g.startColumn + 1 : g.endRow - g.startRow + 1; let top = 0; for (let l = 0; l < lines; l++) { const r0 = C ? g.startRow : g.startRow + l, c0 = C ? g.startColumn + l : g.startColumn, a = cellNum(raw(r0, c0, s)), st = raw(r0, c0, s)?.s; if (!Number.isFinite(a)) continue; const n = free ? 10000 : C ? g.endRow - g.startRow : g.endColumn - g.startColumn; let v = a; for (let i = 1; i <= n; i++) { v = next(v, i, a); if (end != null && (k >= 0 ? v > end : v < end)) break; const r = C ? r0 + i : r0, c = C ? c0 : c0 + i; top = Math.max(top, r); (m[r] ||= {})[c] = { ...cellOf(+v.toPrecision(15)), ...(st ? { s: st } : {}) }; } }
    if (top >= s.getMaxRows()) s.setRowCount(top + 50); await put(m, s);
  }, "main"], ["취소", null]]);
}
export const fillMenu = () => [{ t: "아래쪽", key: "Ctrl+D", on: () => fill("down") }, { t: "오른쪽", key: "Ctrl+R", on: () => fill("right") }, { t: "위쪽", on: () => fill("up") }, { t: "왼쪽", on: () => fill("left") }, null, { t: "연속 데이터 채우기…", on: series }, { t: "빠른 채우기", key: "Ctrl+E", on: () => H.on.flash() }];

/* ───────── 지우기 ───────── */
export const noteList = (s = sheet()) => { const o = svc("SheetsNoteModel").getSheetNotes(book().getId(), s.getSheetId()), out = []; o?.forEach?.((n) => out.push(n)); return out.filter((n) => n?.note != null).sort((a, b) => a.row - b.row || a.col - b.col); };
export const clear = {
  format: again(() => run("sheet.command.clear-selection-format")), content: again(() => run("sheet.command.clear-selection-content")),
  notes: () => { const s = sheet(), g = sels(); for (const n of noteList(s)) if (g.some((r) => inside(n.row, n.col, r))) s.getRange(n.row, n.col).deleteNote(); },
  all: () => group(async () => { await run("sheet.command.clear-selection-all"); clear.notes(); if (sheet().getConditionalFormattingRules().length) await clearRules(); if (sels().some((g) => { const k = clip(g); for (let r = k.startRow; r <= k.endRow; r++) for (let c = k.startColumn; c <= k.endColumn; c++) if (mark(r, c, "sp")) return true; })) await setMark("sp", null); }),
  links: async () => { const s = sheet(), m = {}; for (const g of sels().map((r) => clip(r))) for (let r = g.startRow; r <= g.endRow; r++) for (let c = g.startColumn; c <= g.endColumn; c++) { const p = raw(r, c, s)?.p; if (p?.body?.customRanges?.length) (m[r] ||= {})[c] = { ...cellOf(p.body.dataStream.replace(/\r\n$/, "").replace(/\r/g, "\n")), s: { ul: null, cl: null } }; } await put(m, s); },
};
export const clearMenu = () => [{ t: "모두 지우기", on: clear.all }, { t: "서식 지우기", on: clear.format }, { t: "내용 지우기", key: "Delete", on: clear.content }, { t: "메모 지우기", on: () => group(clear.notes) }, null, { t: "하이퍼링크 제거", on: clear.links }];

/* ───────── 셀 넣기 · 빼기 · 크기 ───────── */
const rowsOf = () => { const r = sel(); return [r.startRow, r.endRow - r.startRow + 1]; }, colsOf = () => { const r = sel(); return [r.startColumn, r.endColumn - r.startColumn + 1]; };
export const insRows = again(() => group(async () => { const [a, n] = rowsOf(); sheet().insertRowsBefore(a, n); await H.on.inherit?.("r", a, n); })), insCols = again(() => group(async () => { const [a, n] = colsOf(); sheet().insertColumnsBefore(a, n); await H.on.inherit?.("c", a, n); }));
export const delRows = again(() => { const [a, n] = rowsOf(); if (n >= sheet().getMaxRows()) throw new Oops("모든 행을 지울 수는 없어요."); return group(() => sheet().deleteRows(a, n)); }), delCols = again(() => { const [a, n] = colsOf(); if (n >= sheet().getMaxColumns()) throw new Oops("모든 열을 지울 수는 없어요."); return group(() => sheet().deleteColumns(a, n)); });
export async function shiftCells(del) {
  const range = sel(); if (isAllCols(range)) return del ? delRows() : insRows(); if (isAllRows(range)) return del ? delCols() : insCols(); let k = "down";
  if (!(await win(del ? "삭제" : "삽입", el("div", {}, [["right", del ? "셀을 왼쪽으로 밀기" : "셀을 오른쪽으로 밀기"], ["down", del ? "셀을 위로 밀기" : "셀을 아래로 밀기"], ["row", "행 전체"], ["col", "열 전체"]].map(([x, t]) => radio("sh", t, x === k, () => { k = x; })))))) return;
  if (k === "row") return del ? delRows() : insRows(); if (k === "col") return del ? delCols() : insCols(); return run("sheet.command." + (del ? (k === "down" ? "delete-range-move-up" : "delete-range-move-left") : k === "down" ? "insert-range-move-down" : "insert-range-move-right"), { range });
}
const visible = () => book().getSheets().filter((s) => !s.isSheetHidden());
export const addSheet = () => run("sheet.command.insert-sheet");
export const delSheet = async () => { if (visible().length < 2) throw new Oops("시트가 하나는 있어야 해요."); if (await win("시트 삭제", el("p", {}, `「${sheet().getSheetName()}」 시트를 지울까요? 시트 안의 내용이 모두 사라져요.`), [["삭제", true, "main"], ["취소", null]])) await run("sheet.command.remove-sheet", ids()); };
export const insMenu = () => [{ t: "셀 삽입…", key: "Ctrl++", on: () => shiftCells() }, { t: "시트 행 삽입", on: insRows }, { t: "시트 열 삽입", on: insCols }, { t: "시트 삽입", key: "Shift+F11", on: addSheet }];
export const delMenu = () => [{ t: "셀 삭제…", key: "Ctrl+-", on: () => shiftCells(true) }, { t: "시트 행 삭제", on: delRows }, { t: "시트 열 삭제", on: delCols }, { t: "시트 삭제…", on: delSheet }];
const toCh = (p) => Math.round(((p - 5) / H.mdw) * 100) / 100, toPx = (n) => Math.round(n * H.mdw + 5), numOf = (v, lo, hi) => { const n = +v; if (v === "" || !(n >= lo && n <= hi)) throw new Oops(`${lo}에서 ${hi} 사이의 숫자를 넣어 주세요.`); return n; };
const askNum = (title, label, v, fn) => win(title, field(label, text(v, (x) => { v = x; }, { autofocus: true })), [["확인", () => fn(v), "main"], ["취소", null]]);
export const rowHeight = () => { const s = sheet(), [a, k] = rowsOf(); return askNum("행 높이", "행 높이 (pt)", s.getRowHeight(a) * .75, (v) => { const n = numOf(v, 0, 409); return again(() => group(() => { const s = sheet(), [a, k] = rowsOf(); n ? s.setRowHeightsForced(a, k, n * 4 / 3) : s.hideRows(a, k); }))(); }); };
export const colWidth = () => { const s = sheet(), [a, k] = colsOf(); return askNum("열 너비", "열 너비 (글자 수)", toCh(s.getColumnWidth(a)), (v) => { const n = numOf(v, 0, 255); return again(() => group(() => { const s = sheet(), [a, k] = colsOf(); n ? s.setColumnWidths(a, k, toPx(n)) : s.hideColumns(a, k); }))(); }); };
export const defWidth = () => { const s = sheet(); return askNum("표준 너비", "표준 열 너비 (글자 수)", toCh(s.getSheet().getConfig().defaultColumnWidth || 72), (v) => { const n = numOf(v, 1, 255), own = s.getSheet().getConfig().columnData || {}; return group(() => { let a = -1; for (let c = 0; c <= s.getMaxColumns(); c++) { const f = c < s.getMaxColumns() && own[c]?.w == null; if (f && a < 0) a = c; if (!f && a >= 0) { s.setColumnWidths(a, c - a, toPx(n)); a = -1; } } }); }); };
export const autoRow = () => { const r = clip(sel()); return sheet().setRowAutoHeight(r.startRow, r.endRow - r.startRow + 1); }, autoCol = () => sheet().autoResizeColumns(...colsOf());
const around = ([a, n]) => (n === 1 && a > 0 ? [a - 1, 3] : [a, n]);
export const hideRows = () => sheet().hideRows(...rowsOf()), hideCols = () => sheet().hideColumns(...colsOf()), showRows = () => sheet().showRows(...around(rowsOf())), showCols = () => sheet().showColumns(...around(colsOf()));
export const hideSheet = () => { if (visible().length < 2) throw new Oops("보이는 시트가 하나는 있어야 해요."); return run("sheet.command.set-worksheet-hidden", ids()); };
export async function showSheet() { const l = book().getSheets().filter((s) => s.isSheetHidden()); if (!l.length) throw new Oops("숨긴 시트가 없어요."); let id = l[0].getSheetId(); if (await win("숨기기 취소", field("표시할 시트", choose(l.map((s) => [s.getSheetId(), s.getSheetName()]), id, (v) => { id = v; })))) await run("sheet.command.set-worksheet-show", ids(id)); }
export const renameSheet = () => { const s = sheet(), id = s.getSheetId(); return askNum("시트 이름 바꾸기", "시트 이름", s.getSheetName(), (v) => { v = String(v).trim(); if (!v || v.length > 31 || /[\\/?*[\]:]/.test(v)) throw new Oops("시트 이름은 31자까지이고 \\ / ? * [ ] : 를 쓸 수 없어요."); if (book().getSheets().some((x) => x.getSheetId() !== id && x.getSheetName().toLowerCase() === v.toLowerCase())) throw new Oops("같은 이름의 시트가 있어요."); s.setName(v); }); };
export async function moveSheet() {
  const s = sheet(), id = s.getSheetId(), l = book().getSheets().filter((x) => x.getSheetId() !== id); let at = String(l.length), dup = false;
  await win("이동/복사", el("div", {}, field("다음 시트의 앞에", choose([...l.map((x, i) => [i, x.getSheetName()]), [l.length, "(끝으로 이동)"]], at, (v) => { at = v; })), check("복사본 만들기", false, (v) => { dup = v; })), [["확인", () => group(async () => { let t = s; if (dup) { const old = new Set(book().getSheets().map((x) => x.getSheetId())); await run("sheet.command.copy-sheet", ids()); t = book().getSheets().find((x) => !old.has(x.getSheetId())); } const rest = book().getSheets().filter((x) => x.getSheetId() !== t.getSheetId()), k = +at < l.length ? rest.findIndex((x) => x.getSheetId() === l[+at].getSheetId()) : rest.length; book().moveSheet(t, k); }), "main"], ["취소", null]]);
}
export const tabColor = () => colors((c) => sheet().setTabColor(c || ""), { none: "색 없음", now: sheet().getTabColor() });
export const formatMenu = () => { const a = active(), un = mark(a.r, a.c, "u"); return ["셀 크기", { t: "행 높이…", on: rowHeight }, { t: "행 높이 자동 맞춤", on: autoRow }, { t: "열 너비…", on: colWidth }, { t: "열 너비 자동 맞춤", on: autoCol }, { t: "기본 너비…", on: defWidth }, "표시 유형", { t: "숨기기 및 숨기기 취소", sub: () => [{ t: "행 숨기기", key: "Ctrl+9", on: hideRows }, { t: "열 숨기기", key: "Ctrl+0", on: hideCols }, { t: "시트 숨기기", on: hideSheet }, null, { t: "행 숨기기 취소", key: "Ctrl+Shift+9", on: showRows }, { t: "열 숨기기 취소", on: showCols }, { t: "시트 숨기기 취소…", on: showSheet }] }, "시트 구성", { t: "시트 이름 바꾸기…", on: renameSheet }, { t: "시트 이동/복사…", on: moveSheet }, { t: "탭 색", sub: tabColor, cls: "cols" }, "보호", { t: ext().protect ? "시트 보호 해제…" : "시트 보호…", on: () => H.on.protect() }, { t: "셀 잠금", check: !un, on: () => setMark("u", un ? null : 1) }, { t: "셀 서식…", key: "Ctrl+1", ic: "format-cells", on: () => H.on.format(0) }]; };

/* ───────── 찾아 고르기 ───────── */
export const find = () => run("ui.operation.open-find-dialog"), replace = () => run("ui.operation.open-replace-dialog");
export function jump({ s, r }) { if (s.getSheetId() !== sheet().getSheetId()) book().setActiveSheet(s); select(r, s); s.scrollToCell(Math.max(0, r.startRow - 3), Math.max(0, r.startColumn - 2)); }
export async function goTo() { let v = "", more = false; const names = book().getDefinedNames().map((d) => d.getName()), t = text("", (x) => { v = x; }, { autofocus: true, placeholder: "예: C120 · A1:D20" }); await win("이동", el("div", {}, names.length ? field("정의된 이름", choose([["", "고르세요"], ...names], "", (x) => { t.value = v = x; })) : null, field("참조", t)), [["옵션…", () => { more = true; }], ["확인", () => { const q = v && readRef(v); if (!q) throw new Oops("주소나 이름을 확인해 주세요."); jump(q); }, "main"], ["취소", null]]); if (more) await goSpecial(); }
function spread(cells) {                                 // 낱칸 목록 → 사각형 묶음
  const cols = new Map(), out = []; for (const [r, c] of cells) { const l = cols.get(c) || cols.set(c, []).get(c), p = l.at(-1); if (p && p.endRow === r - 1) p.endRow = r; else l.push(box(r, c)); }
  for (const l of [...cols].sort((a, b) => a[0] - b[0]).flatMap((x) => x[1])) { const p = out.find((x) => x.startRow === l.startRow && x.endRow === l.endRow && x.endColumn === l.startColumn - 1); if (p) p.endColumn = l.endColumn; else out.push(l); } return out;
}
export const selectMany = (rs) => runS("sheet.operation.set-selections", { ...ids(), type: 2, selections: rs.map((r, i) => ({ range: { ...r, rangeType: 0 }, primary: i === rs.length - 1 ? { ...box(r.startRow, r.startColumn), actualRow: r.startRow, actualColumn: r.startColumn, isMerged: false, isMergedMainCell: false } : null, style: null })) });
export const KINDS = [["note", "메모"], ["const", "상수 (직접 넣은 값)"], ["num", "숫자"], ["text", "텍스트"], ["formula", "수식"], ["error", "오류"], ["blank", "빈 셀"], ["region", "현재 셀이 있는 영역"], ["last", "마지막 데이터 셀"], ["visible", "화면에 보이는 셀만"], ["cf", "조건부 서식"], ["dv", "데이터 유효성"]], ERR = /^#(N\/A|VALUE!|REF!|DIV\/0!|NUM!|NAME\?|NULL!|SPILL!)/;
export async function pick(kind) {
  const s = sheet(), r = sel(), w = s.getSheet(), g = one(r) ? extent(s) : clip(r, s), none = () => { throw new Oops("해당하는 셀이 없어요."); }, many = (l) => (l.length ? selectMany(l) : none()); if (kind === "region") return select(region(active().r, active().c), s); if (kind === "last") return select(box(extent(s).endRow, extent(s).endColumn), s);
  if (kind === "note") return many(noteList(s).map((n) => box(n.row, n.col))); if (kind === "cf") return many(s.getConditionalFormattingRules().flatMap((x) => x.ranges)); if (kind === "dv") return many(s.getDataValidations().flatMap((x) => x.rule.ranges));
  const T = { blank: (o) => !has(o), formula: (_, i, c) => !!formulaAt(i, c, s), const: (o, i, c) => has(o) && !formulaAt(i, c, s), num: (o) => Number.isFinite(cellNum(o)), text: (o) => has(o) && !Number.isFinite(cellNum(o)) && !ERR.test(o.v), error: (o) => ERR.test(o?.v), visible: (_, i, c) => w.getRowVisible(i) && w.getColVisible(c) }[kind], out = []; for (let i = g.startRow; i <= g.endRow; i++) for (let c = g.startColumn; c <= g.endColumn; c++) if (T(raw(i, c, s), i, c)) out.push([i, c]);
  if (out.length > 60000) throw new Oops("해당하는 셀이 너무 많아요. 범위를 먼저 고른 뒤 다시 해 주세요."); return many(spread(out).slice(0, 2000));
}
export async function goSpecial() { let k = "const"; if (await win("이동 옵션", el("div", { class: "g2x" }, KINDS.map(([v, t]) => radio("gs", t, v === k, () => { k = v; }))))) await pick(k); }
export const findMenu = () => [{ t: "찾기…", key: "Ctrl+F", ic: "search", on: find }, { t: "바꾸기…", key: "Ctrl+H", on: replace }, { t: "이동…", key: "Ctrl+G", on: goTo }, { t: "이동 옵션…", on: goSpecial }, null, ...["formula", "note", "cf", "const", "dv"].map((k) => ({ t: KINDS.find((x) => x[0] === k)[1], on: () => pick(k) }))];
