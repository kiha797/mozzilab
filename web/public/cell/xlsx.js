// 표 파일(.xlsx) ↔ 화면의 표 자료 바꾸기. ExcelJS 문서와 표 엔진(Univer) 자료 사이만 다룬다 (화면과 분리 → 따로 시험 가능).
export const BORDER = ["", "thin", "hair", "dotted", "dashed", "dashDot", "dashDotDot", "double", "medium", "mediumDashed", "mediumDashDot", "mediumDashDotDot", "slantDashDot", "thick"];
const H = { left: 1, center: 2, right: 3, justify: 4, centerContinuous: 2, distributed: 6 }, V = { top: 1, middle: 2, bottom: 3 };
const flip = (o) => Object.fromEntries(Object.entries(o).map(([a, b]) => [b, a]));
const H2 = { ...flip(H), 2: "center" }, V2 = flip(V);
// 새 함수는 파일 안에서 _xlfn. 을 붙여 적어야 다른 프로그램이 알아본다
const NEWFN = "XLOOKUP XMATCH LET LAMBDA TEXTJOIN CONCAT IFS SWITCH MAXIFS MINIFS TEXTSPLIT TEXTBEFORE TEXTAFTER VSTACK HSTACK TOCOL TOROW WRAPROWS WRAPCOLS TAKE DROP CHOOSEROWS CHOOSECOLS EXPAND UNIQUE SEQUENCE SORTBY RANDARRAY MAP REDUCE SCAN BYROW BYCOL MAKEARRAY ISOMITTED ARRAYTOTEXT VALUETOTEXT FORMULATEXT IFNA NUMBERVALUE DAYS ISOWEEKNUM XOR".split(" ");
const NEWWS = ["FILTER", "SORT"];
export const strip = (f) => f.replace(/_xlfn\.|_xlws\.|_xlpm\./g, "");
const quoted = (f, fn) => f.split(/("(?:[^"]|"")*")/).map((s, i) => (i % 2 ? s : fn(s))).join("");
export const prefix = (f) => quoted(f, (s) => s.replace(/(?<![\w.])([A-Z][A-Z0-9]*)(?=\()/gi, (m) => { const u = m.toUpperCase(); return NEWFN.includes(u) ? "_xlfn." + u : NEWWS.includes(u) ? "_xlfn._xlws." + u : m; }));

export const colName = (c) => { let s = ""; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };
const colIndex = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
export function parseRef(ref) {                       // 'A1:B3' → 범위 (줄 전체 · 칸 전체도)
  const m = /^\$?([A-Z]+)?\$?(\d+)?(?::\$?([A-Z]+)?\$?(\d+)?)?$/.exec(ref.replace(/^.*!/, ""));
  if (!m) return null;
  const c1 = m[1] ? colIndex(m[1]) : 0, r1 = m[2] ? +m[2] - 1 : 0, one = m[3] == null && m[4] == null;
  return { startRow: r1, startColumn: c1, endRow: one ? r1 : m[4] ? +m[4] - 1 : 1048575, endColumn: one ? c1 : m[3] ? colIndex(m[3]) : 16383 };
}
export const refOf = (r) => { const a = colName(r.startColumn) + (r.startRow + 1), b = colName(r.endColumn) + (r.endRow + 1); return a === b ? a : `${a}:${b}`; };

/* ───────── 색 ───────── */
const INDEXED = "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333".split(" ");
const OFFICE = "FFFFFF 000000 E7E6E6 44546A 4472C4 ED7D31 A5A5A5 FFC000 5B9BD5 70AD47 0563C1 954F72".split(" ");
const themeOf = (wb) => themeColors(Object.values(wb.model?.themes || wb._themes || {})[0] || "");
export function themeColors(xml) {
  const out = [];
  for (const [i, k] of ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "hlink", "folHlink"].entries()) {
    const m = new RegExp(`<a:${k}>[\\s\\S]*?(?:lastClr|srgbClr val)="([0-9A-Fa-f]{6})"`).exec(xml); out.push(m ? m[1] : OFFICE[i]);
  }
  return out;
}
export function tintHex(hex, t) {
  if (!t) return hex;
  let [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let l = (mx + mn) / 2, h = 0, s = 0;
  if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  l = t < 0 ? l * (1 + t) : l * (1 - t) + t;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, f = (x) => { x = (x + 1) % 1; return x < 1 / 6 ? p + (q - p) * 6 * x : x < 1 / 2 ? q : x < 2 / 3 ? p + (q - p) * (2 / 3 - x) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}
export const colorOf = (c, theme) => { if (!c) return null; if (c.argb) return "#" + String(c.argb).slice(-6); if (c.theme != null) return "#" + tintHex(theme[c.theme] || "000000", c.tint); if (c.indexed != null && INDEXED[c.indexed]) return "#" + INDEXED[c.indexed]; return null; };
function argb(c) {
  if (!c) return null; c = c.trim();
  let m = /^#([0-9a-f]{3})$/i.exec(c); if (m) return "FF" + [...m[1]].map((x) => x + x).join("").toUpperCase();
  m = /^#([0-9a-f]{6})/i.exec(c); if (m) return "FF" + m[1].toUpperCase();
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(c); return m ? "FF" + m.slice(1, 4).map((x) => (+x).toString(16).padStart(2, "0")).join("").toUpperCase() : null;
}

/* ───────── 서식 ───────── */
const UL = { double: 10, singleAccounting: 18, doubleAccounting: 19 }, UN = { 10: "double", 18: "singleAccounting", 19: "doubleAccounting" };
function fontToStyle(f, theme) {
  const s = {}; if (!f) return s;
  if (f.name) s.ff = f.name; if (f.size) s.fs = f.size; if (f.bold) s.bl = 1; if (f.italic) s.it = 1;
  if (f.underline && f.underline !== "none") s.ul = { s: 1, ...(UL[f.underline] ? { t: UL[f.underline] } : {}) }; if (f.strike) s.st = { s: 1 };
  const c = colorOf(f.color, theme); if (c && c !== "#000000") s.cl = { rgb: c };
  if (f.vertAlign) s.va = f.vertAlign === "superscript" ? 3 : 2;
  return s;
}
function styleToFont(s, base = {}) {
  const f = { name: s.ff || base.ff || "맑은 고딕", size: s.fs || base.fs || 11 };
  if (s.bl) f.bold = true; if (s.it) f.italic = true; if (s.ul?.s) f.underline = UN[s.ul.t] || true; if (s.st?.s) f.strike = true;
  const c = argb(s.cl?.rgb); if (c) f.color = { argb: c }; if (s.va === 3) f.vertAlign = "superscript"; if (s.va === 2) f.vertAlign = "subscript";
  return f;
}
function readStyle(st, theme) {
  const s = fontToStyle(st.font, theme), fill = st.fill, a = st.alignment;
  if (fill?.type === "pattern" && fill.pattern && fill.pattern !== "none") { const c = colorOf(fill.pattern === "solid" ? fill.fgColor : fill.bgColor || fill.fgColor, theme); if (c) s.bg = { rgb: c }; }
  if (fill?.type === "gradient" && fill.stops?.[0]) { const c = colorOf(fill.stops[0].color, theme); if (c) s.bg = { rgb: c }; }
  if (st.border) {
    const bd = {};
    for (const [k, n] of [["t", "top"], ["r", "right"], ["b", "bottom"], ["l", "left"]]) { const b = st.border[n]; if (b?.style) bd[k] = { s: BORDER.indexOf(b.style) || 1, cl: { rgb: colorOf(b.color, theme) || "#000000" } }; }
    const dg = st.border.diagonal; if (dg?.style) { const v = { s: BORDER.indexOf(dg.style) || 1, cl: { rgb: colorOf(dg.color, theme) || "#000000" } }; if (dg.down) bd.tl_br = v; if (dg.up) bd.bl_tr = v; }
    if (Object.keys(bd).length) s.bd = bd;
  }
  if (a) {
    if (H[a.horizontal]) s.ht = H[a.horizontal]; if (V[a.vertical]) s.vt = V[a.vertical]; if (a.wrapText) s.tb = 3;
    if (a.textRotation === "vertical") s.tr = { a: 0, v: 1 }; else if (a.textRotation) s.tr = { a: -a.textRotation };
    if (a.indent) s.pd = { [a.horizontal === "right" ? "r" : "l"]: 2 + a.indent * 10 };
  }
  if (st.numFmt && st.numFmt !== "General") { const p = typeof st.numFmt === "string" ? st.numFmt : st.numFmt.formatCode; s.n = { pattern: p === "mm-dd-yy" ? "yyyy-mm-dd" : p }; }      // mm-dd-yy 는 「간단한 날짜」의 파일 속 이름. 한국어 화면에서는 2026-01-05 로 보인다
  return s;
}
function writeStyle(cell, s, base) {
  cell.font = styleToFont(s, base);
  const bg = argb(s.bg?.rgb); if (bg) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
  if (s.bd) {
    const b = {}; for (const [k, n] of [["t", "top"], ["r", "right"], ["b", "bottom"], ["l", "left"]]) { const x = s.bd[k]; if (x?.s) b[n] = { style: BORDER[x.s] || "thin", color: { argb: argb(x.cl?.rgb) || "FF000000" } }; }
    const d = s.bd.tl_br || s.bd.bl_tr; if (d?.s) b.diagonal = { style: BORDER[d.s] || "thin", color: { argb: argb(d.cl?.rgb) || "FF000000" }, down: !!s.bd.tl_br?.s, up: !!s.bd.bl_tr?.s };
    if (Object.keys(b).length) cell.border = b;
  }
  const a = {}; if (H2[s.ht]) a.horizontal = H2[s.ht]; if (V2[s.vt]) a.vertical = V2[s.vt]; if (s.tb === 3) a.wrapText = true;
  if (s.tr?.v) a.textRotation = "vertical"; else if (s.tr?.a) a.textRotation = -s.tr.a; if (s.ht === 3 ? s.pd?.r > 5 : s.pd?.l > 5) { a.indent = Math.round(((s.ht === 3 ? s.pd.r : s.pd.l) - 2) / 10); a.horizontal ||= "left"; }
  if (Object.keys(a).length) cell.alignment = a;
  if (s.n?.pattern) cell.numFmt = s.n.pattern;
}

/* ───────── 여러 서식이 섞인 글 · 링크 ───────── */
export function richDoc(runs, link, id) {
  let text = ""; const textRuns = [];
  for (const r of runs) { const t = r.text.replace(/\r\n?|\n/g, "\r"); if (r.ts && Object.keys(r.ts).length) textRuns.push({ st: text.length, ed: text.length + t.length, ts: r.ts }); text += t; }
  const paragraphs = []; for (let i = 0; i < text.length; i++) if (text[i] === "\r") paragraphs.push({ startIndex: i });
  paragraphs.push({ startIndex: text.length });
  const body = { dataStream: text + "\r\n", textRuns, paragraphs, sectionBreaks: [{ startIndex: text.length + 1 }] };
  if (link) body.customRanges = [{ startIndex: 0, endIndex: text.length - 1, rangeId: id, rangeType: 0, properties: { url: link } }];
  return { id: "d", documentStyle: {}, body, drawings: {}, drawingsOrder: [] };
}
function docRuns(p, base) {
  const b = p.body, text = b.dataStream.replace(/\r\n$/, ""), out = []; let at = 0;
  const push = (a, z, ts) => { if (z > a) out.push({ font: styleToFont({ ...base, ...ts }), text: text.slice(a, z).replace(/\r/g, "\n") }); };
  for (const r of b.textRuns || []) { push(at, Math.min(r.st, text.length), {}); push(r.st, Math.min(r.ed, text.length), r.ts || {}); at = Math.max(at, r.ed); }
  push(at, text.length, {}); return out;
}
export const plain = (c) => (c?.p?.body ? c.p.body.dataStream.replace(/\r\n$/, "").replace(/\r/g, "\n") : c?.v ?? "");

/* ───────── 열기 ───────── */
const serial = (d) => Math.round((d.getTime() / 86400000 + 25569) * 1e9) / 1e9;
// 기본 글꼴의 숫자 한 글자 너비(px). 열 너비는 이 값의 몇 배인지로 적혀 있다
const DIGIT = { "calibri": .507, "맑은 고딕": .5518, "malgun gothic": .5518, "arial": .556, "돋움": .5625, "굴림": .5625, "바탕": .5625, "궁서": .5625, "aptos narrow": .4985, "aptos": .5615, "times new roman": .5, "나눔고딕": .5547 }; let pen;
export function digitOf(ff = "맑은 고딕", fs = 11) { const px = fs * 4 / 3, k = DIGIT[ff.toLowerCase()]; if (k) return Math.max(1, Math.round(k * px)); if (typeof document === "undefined") return 8; pen ||= document.createElement("canvas").getContext("2d"); pen.font = `${px}px "${ff}","맑은 고딕",sans-serif`; return Math.max(1, Math.round(pen.measureText("0").width)); }
const CFOP = { greaterThan: 1, greaterThanOrEqual: 1, lessThan: 1, lessThanOrEqual: 1, notBetween: 1, between: 1, equal: 1, notEqual: 1 };
let seq = 0; const uid = () => (Date.now().toString(36) + (seq++).toString(36));

// base = 파일의 기본 글꼴 { ff, fs }
export function toSheetData(wb, name, base = { ff: "맑은 고딕", fs: 11 }) {
  const mdw = digitOf(base.ff, base.fs), px = (w) => Math.trunc(((256 * w + Math.trunc(128 / mdw)) / 256) * mdw), theme = themeOf(wb), styles = {}, byKey = new Map(), id = "wb" + uid();
  const reg = (s) => { if (!s || !Object.keys(s).length) return undefined; const k = JSON.stringify(s); let i = byKey.get(k); if (!i) { i = "s" + byKey.size; byKey.set(k, i); styles[i] = s; } return i; };
  const cache = new Map(), styleId = (cell) => { const m = cell.style; if (!m) return undefined; let i = cache.get(m); if (i === undefined) { const q = readStyle(m, theme); if (q.ff === base.ff) delete q.ff; if (q.fs === base.fs) delete q.fs; i = reg(q) ?? null; cache.set(m, i); } return i ?? undefined; };
  const book = { id, name, appVersion: "1", locale: "koKR", styles, sheetOrder: [], sheets: {}, resources: [], defaultStyle: { ...base }, custom: { mdw } };
  const cf = {}, dv = {}, note = {}, filter = {};
  for (const ws of wb.worksheets) {
    const sid = "sh" + uid(), cellData = {}, rowData = {}, columnData = {}; let maxR = 0, maxC = 0;
    for (const row of ws._rows) {
      if (!row) continue; const r = row.number - 1;
      if (row.height || row.hidden) rowData[r] = { ...(row.height ? { h: Math.round(row.height * 4 / 3), ia: 0 } : {}), ...(row.hidden ? { hd: 1 } : {}) };
      const rs = row.style && Object.keys(row.style).length ? styleId(row) : null; if (rs) (rowData[r] ||= {}).s = rs;
      for (const cell of row._cells) {
        if (!cell) continue; const c = cell.col - 1, o = {}, s = styleId(cell), pt = cell.style?.protection; if (s) o.s = s; if (pt && (pt.locked === false || pt.hidden)) o.custom = { ...(pt.locked === false ? { u: 1 } : {}), ...(pt.hidden ? { h: 1 } : {}) };
        if (cell.type !== 1) {
          const put = (v) => { if (v == null) return; if (v instanceof Date) { o.v = serial(v); o.t = 2; } else if (typeof v === "number") { o.v = v; o.t = 2; } else if (typeof v === "boolean") { o.v = v ? 1 : 0; o.t = 3; } else if (typeof v === "object") { if (v.error) { o.v = v.error; o.t = 1; } } else { o.v = String(v); o.t = 1; } };
          const v = cell.value;
          if (cell.type === 6) { let f; try { f = cell.formula; } catch { f = null; } put(cell.result); if (f) { o.f = "=" + strip(f); if (v.shareType === "array" && v.ref) { o.ft = 2; o.ref = v.ref; } } }
          else if (v && typeof v === "object" && v.richText) { o.p = richDoc(v.richText.map((t) => ({ text: t.text || "", ts: fontToStyle(t.font, theme) }))); o.v = v.richText.map((t) => t.text).join(""); o.t = 1; }
          else if (v && typeof v === "object" && "hyperlink" in v) {
            const runs = v.text?.richText ? v.text.richText.map((t) => ({ text: t.text || "", ts: fontToStyle(t.font, theme) })) : [{ text: String(v.text ?? v.hyperlink ?? ""), ts: fontToStyle(cell.font, theme) }];
            o.p = richDoc(runs, String(v.hyperlink || ""), uid()); o.v = runs.map((x) => x.text).join(""); o.t = 1;
          } else put(v && typeof v === "object" && !(v instanceof Date) && !v.error ? null : v);
          if (cell.note) { const t = typeof cell.note === "string" ? cell.note : (cell.note.texts || []).map((x) => x.text).join(""); if (t) ((note[sid] ||= {})[r] ||= {})[c] = { id: uid(), row: r, col: c, width: 200, height: 90, note: t }; }
        }
        if (Object.keys(o).length) { (cellData[r] ||= {})[c] = o; if (r > maxR) maxR = r; if (c > maxC) maxC = c; }
      }
    }
    const cols = Math.min(16384, (ws._columns || []).length);
    for (let i = 0; i < cols; i++) { const c = ws._columns[i]; if (!c) continue; const cs = c.style && Object.keys(c.style).length ? styleId(c) : null; if (c.width != null || c.hidden || cs) columnData[i] = { ...(c.width != null ? { w: px(c.width) } : {}), ...(c.hidden ? { hd: 1 } : {}), ...(cs ? { s: cs } : {}) }; }
    const merges = (ws.model.merges || []).map(parseRef).filter(Boolean); for (const m of merges) { maxR = Math.max(maxR, m.endRow); maxC = Math.max(maxC, m.endColumn); }
    const v = ws.views?.[0] || {}, fr = v.state === "frozen" && (v.xSplit || v.ySplit) ? { xSplit: v.xSplit || 0, ySplit: v.ySplit || 0, startRow: v.ySplit || -1, startColumn: v.xSplit || -1 } : { xSplit: 0, ySplit: 0, startRow: -1, startColumn: -1 };
    const dw = ws.properties?.defaultColWidth ? px(ws.properties.defaultColWidth) : Math.ceil((8 * mdw + 5) / 8) * 8, dh = Math.round((ws.properties?.defaultRowHeight || 16.5) * 4 / 3);
    book.sheetOrder.push(sid);
    book.sheets[sid] = { id: sid, name: ws.name, tabColor: colorOf(ws.properties?.tabColor, theme) || "", hidden: ws.state === "visible" || !ws.state ? 0 : 1, freeze: fr, rowCount: Math.max(maxR + 101, 1000), columnCount: Math.max(maxC + 7, 26), zoomRatio: (v.zoomScale || 100) / 100, scrollTop: 0, scrollLeft: 0, defaultColumnWidth: dw, defaultRowHeight: dh, mergeData: merges, cellData, rowData, columnData, rowHeader: { width: 46, hidden: 0 }, columnHeader: { height: 20, hidden: 0 }, showGridlines: v.showGridLines === false ? 0 : 1, rightToLeft: v.rightToLeft ? 1 : 0, ...(v.showRowColHeaders === false ? { custom: { mz: { nohead: 1 } } } : {}) };

    if (ws.autoFilter) { const a = ws.autoFilter, r = typeof a === "string" ? parseRef(a) : parseRef(`${typeof a.from === "string" ? a.from : colName(a.from.column - 1) + a.from.row}:${typeof a.to === "string" ? a.to : colName(a.to.column - 1) + a.to.row}`); if (r) filter[sid] = { ref: r }; }
    // 입력 제한 (목록 등): 같은 규칙끼리 묶는다
    const rules = new Map();
    for (const [ref, d] of Object.entries(ws.dataValidations?.model || {})) { const r = parseRef(ref); if (!d?.type || !r) continue; const k = JSON.stringify([d.type, d.operator, d.formulae, d.allowBlank, d.error, d.prompt]); (rules.get(k) || rules.set(k, { d, l: [] }).get(k)).l.push(r); }
    for (const { d, l } of rules.values()) {
      const val = (x) => (x == null ? undefined : x instanceof Date ? String(serial(x)) : String(x)), f1 = val(d.formulae?.[0]);
      (dv[sid] ||= []).push({ uid: uid(), type: d.type, operator: d.operator || (d.type === "list" || d.type === "custom" ? undefined : "between"), ranges: joinRows(l), allowBlank: !!d.allowBlank, formula1: d.type === "list" ? (/^".*"$/s.test(f1 || "") ? f1.slice(1, -1).replace(/""/g, '"') : f1 && "=" + f1.replace(/^=/, "")) : d.type === "custom" ? "=" + (f1 || "").replace(/^=/, "") : f1, formula2: val(d.formulae?.[1]), showErrorMessage: d.showErrorMessage !== false, error: d.error, errorTitle: d.errorTitle, errorStyle: { stop: 1, warning: 2, information: 0 }[d.errorStyle] ?? 1, showInputMessage: !!d.showInputMessage, prompt: d.prompt, promptTitle: d.promptTitle, showDropDown: true });
    }
    for (const g of ws.conditionalFormattings || []) for (const x of [...(g.rules || [])].sort((a, b) => (a.priority || 0) - (b.priority || 0))) {
      const rule = readCF(x, theme, g.ref); const ranges = String(g.ref).split(/[\s,]+/).map(parseRef).filter(Boolean); if (rule && ranges.length) (cf[sid] ||= []).push({ cfId: uid(), ranges, stopIfTrue: !!x.stopIfTrue, rule });
    }
  }
  const res = (n, d) => { if (Object.keys(d).length) book.resources.push({ name: n, data: JSON.stringify(d) }); };
  res("SHEET_CONDITIONAL_FORMATTING_PLUGIN", cf); res("SHEET_DATA_VALIDATION_PLUGIN", dv); res("SHEET_NOTE_PLUGIN", note); res("SHEET_FILTER_PLUGIN", filter);
  return book;
}
export function b64(buf) { const u = new Uint8Array(buf); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }
export function locate(x, y, cw, rh) { let c = 0, r = 0; while (c < 16383 && x >= cw(c)) x -= cw(c++); while (r < 1048575 && y >= rh(r)) y -= rh(r++); return { column: c, columnOffset: Math.round(x), row: r, rowOffset: Math.round(y) }; }
function joinRows(l) {                               // 위아래로 이어진 칸들을 한 범위로
  l.sort((a, b) => a.startColumn - b.startColumn || a.startRow - b.startRow); const out = [];
  for (const r of l) { const p = out.at(-1); if (p && p.startColumn === r.startColumn && p.endColumn === r.endColumn && r.startRow <= p.endRow + 1) p.endRow = Math.max(p.endRow, r.endRow); else out.push({ ...r }); }
  return out;
}
function readCF(x, theme, ref) {
  const st = () => { const s = readStyle({ font: x.style?.font, fill: x.style?.fill }, theme); const f = x.style?.fill; if (f?.bgColor) { const c = colorOf(f.bgColor, theme); if (c) s.bg = { rgb: c }; } delete s.ff; delete s.fs; return s; };
  const num = (v) => { const n = Number(v); return Number.isFinite(n) && v !== "" ? n : null; }, f = (x.formulae || []).map((v) => (v instanceof Date ? serial(v) : v));
  const cfg = (o) => ({ type: { num: "num", min: "min", max: "max", percent: "percent", percentile: "percentile", formula: "formula", autoMin: "min", autoMax: "max" }[o.type] || "num", value: o.type === "formula" ? "=" + o.value : o.value == null ? undefined : +o.value });
  if (x.type === "cellIs" && CFOP[x.operator]) { const v = f.map(num); if (v.slice(0, /etween/.test(x.operator) ? 2 : 1).every((n) => n != null)) return { type: "highlightCell", subType: "number", operator: x.operator, value: /etween/.test(x.operator) ? [v[0], v[1]] : v[0], style: st() }; const at = parseRef(String(ref).split(/[\s,]+/)[0]), c0 = at ? colName(at.startColumn) + (at.startRow + 1) : "A1", o = { greaterThan: ">", greaterThanOrEqual: ">=", lessThan: "<", lessThanOrEqual: "<=", equal: "=", notEqual: "<>" }[x.operator]; return f[0] == null ? null : { type: "highlightCell", subType: "formula", value: o ? `=${c0}${o}${strip(String(f[0]))}` : `=${x.operator === "notBetween" ? "NOT(AND(" : "AND("}${c0}>=${strip(String(f[0]))},${c0}<=${strip(String(f[1]))}${x.operator === "notBetween" ? "))" : ")"}`, style: st() }; }
  if (x.type === "duplicateValues" || x.type === "uniqueValues") return { type: "highlightCell", subType: x.type, style: st() };
  if (x.type === "timePeriod" && x.timePeriod) return { type: "highlightCell", subType: "timePeriod", operator: x.timePeriod, style: st() };
  if (x.type === "expression" && f[0] != null) return { type: "highlightCell", subType: "formula", value: "=" + strip(String(f[0])), style: st() };
  if (x.type === "containsText") { const op = { containsText: "containsText", containsBlanks: "containsBlanks", notContainsBlanks: "notContainsBlanks", containsErrors: "containsErrors", notContainsErrors: "notContainsErrors" }[x.operator]; return op ? { type: "highlightCell", subType: "text", operator: op, value: x.text ?? /"([^"]*)"/.exec(String(f[0] || ""))?.[1] ?? "", style: st() } : null; }
  if (x.type === "top10") return { type: "highlightCell", subType: "rank", isBottom: !!x.bottom, isPercent: !!x.percent, value: x.rank || 10, style: st() };
  if (x.type === "aboveAverage") return { type: "highlightCell", subType: "average", operator: x.aboveAverage === false ? "lessThan" : "greaterThan", style: st() };
  if (x.type === "colorScale" && x.cfvo?.length === x.color?.length) return { type: "colorScale", config: x.cfvo.map((o, i) => ({ index: i, color: colorOf(x.color[i], theme) || "#ffffff", value: cfg(o) })) };
  if (x.type === "dataBar" && x.cfvo?.length >= 2) return { type: "dataBar", isShowValue: x.showValue !== false, config: { min: cfg(x.cfvo[0]), max: cfg(x.cfvo[1]), isGradient: x.gradient !== false, positiveColor: colorOf(Array.isArray(x.color) ? x.color[0] : x.color, theme) || "#638EC6", nativeColor: "#FF555A" } };
  if (x.type === "iconSet" && x.cfvo?.length) { const n = x.cfvo.length, name = x.iconSet || "3TrafficLights1"; return { type: "iconSet", isShowValue: x.showValue !== false, config: x.cfvo.map((_, i) => n - 1 - i).map((k, i) => ({ operator: "greaterThanOrEqual", value: cfg(x.cfvo[k]), iconType: name === "3TrafficLights1" ? "3TrafficLights1" : name, iconId: String(x.reverse ? n - 1 - i : i) })) }; }
  return f[0] != null ? { type: "highlightCell", subType: "formula", value: "=" + strip(String(f[0])), style: st() } : null;
}

/* ───────── 저장 ───────── */
// formulaAt(시트 id, 줄, 칸): 채우기로 만든 수식처럼 다른 칸을 따라가는 수식의 실제 글
export function fromSheetData(book, wb, formulaAt = () => null) {
  const mdw = book.custom?.mdw || 8, base = typeof book.defaultStyle === "string" ? book.styles[book.defaultStyle] || {} : book.defaultStyle || {}, st = (s) => (typeof s === "string" ? book.styles[s] : s) || null;
  const res = Object.fromEntries((book.resources || []).map((r) => { try { return [r.name, JSON.parse(r.data || "{}")]; } catch { return [r.name, {}]; } }));
  const lost = new Set();
  for (const sid of book.sheetOrder) {
    const sh = book.sheets[sid], fz = sh.freeze || {}, view = { showGridLines: sh.showGridlines !== 0, zoomScale: Math.round((sh.zoomRatio || 1) * 100), rightToLeft: sh.rightToLeft === 1, ...(sh.custom?.mz?.nohead ? { showRowColHeaders: false } : {}) };
    if (fz.xSplit > 0 || fz.ySplit > 0) Object.assign(view, { state: "frozen", xSplit: fz.xSplit || 0, ySplit: fz.ySplit || 0 });
    const ws = wb.addWorksheet(sh.name, { views: [view], state: sh.hidden ? "hidden" : "visible", properties: { defaultRowHeight: (sh.defaultRowHeight || 22) * 3 / 4, ...(argb(sh.tabColor) ? { tabColor: { argb: argb(sh.tabColor) } } : {}) } });
    ws.properties.outlineLevelRow = ws.properties.outlineLevelCol = 8; ws.properties.defaultColWidth = (sh.defaultColumnWidth || 72) / mdw; const whole = (q) => { const o = {}; writeStyle(o, q, base); return o; };
    for (const [c, d] of Object.entries(sh.columnData || {})) { if (!d) continue; const col = ws.getColumn(+c + 1); if (d.w != null) col.width = d.w / mdw; if (d.hd) col.hidden = true; if (d.custom?.ol || d.custom?.co) { if (d.custom.ol) col.outlineLevel = d.custom.ol; if (d.w == null) col.width = (sh.defaultColumnWidth || 72) / mdw; } const q = st(d.s); if (q && Object.keys(q).length) { if (d.w == null) col.width = (sh.defaultColumnWidth || 72) / mdw; col.style = whole(q); } }
    for (const [r, d] of Object.entries(sh.rowData || {})) { if (!d) continue; const row = ws.getRow(+r + 1); if (d.h != null && d.ia !== 1) row.height = d.h * 3 / 4; else if (d.ah > (sh.defaultRowHeight || 22)) row.height = d.ah * 3 / 4; else if ((d.hd || d.s || d.custom?.ol || d.custom?.co) && !row.hasValues) row.height = (sh.defaultRowHeight || 22) * 3 / 4;      // 높이가 없는 빈 줄은 파일에서 빠져 숨김 · 그룹 · 줄 모양까지 사라진다
      if (d.hd) row.hidden = true; const q = st(d.s); if (q && Object.keys(q).length) row.style = whole(q); }
    for (const r of [...(res.SHEET_FILTER_PLUGIN?.[sid]?.cachedFilteredOut || []), ...(res.SHEET_TABLE_PLUGIN?.[sid]?.tableFilteredOutRows || [])]) { const row = ws.getRow(+r + 1); row.hidden = true; if (!row.hasValues && !row.height) row.height = (sh.defaultRowHeight || 22) * 3 / 4; }
    const inside = new Set(); for (const m of sh.mergeData || []) for (let r = m.startRow; r <= Math.min(m.endRow, m.startRow + 5000); r++) for (let c = m.startColumn; c <= Math.min(m.endColumn, m.startColumn + 500); c++) if (r !== m.startRow || c !== m.startColumn) inside.add(r + "," + c);
    for (const [r, row] of Object.entries(sh.cellData || {})) for (const [c, o] of Object.entries(row || {})) {
      if (!o) continue; const cell = ws.getCell(+r + 1, +c + 1), s = st(o.s); if (s && Object.keys(s).length) writeStyle(cell, s, base); if (o.custom?.u || o.custom?.h) cell.protection = { locked: !o.custom.u, hidden: !!o.custom.h };
      if (inside.has(r + "," + c)) continue;
      const v = o.t === 3 ? !!Number(o.v) || o.v === true || o.v === "TRUE" : o.t === 2 && o.v !== "" && o.v != null && Number.isFinite(+o.v) ? +o.v : o.v, err = typeof v === "string" && /^#(N\/A|VALUE!|REF!|DIV\/0!|NUM!|NAME\?|NULL!)$/.test(v);
      const f = o.f || (o.si ? formulaAt(sid, +r, +c) : null);
      if (f && f !== "=") { const x = { formula: prefix(f.replace(/^=/, "")), result: err ? { error: v } : v ?? undefined }; if (o.ft === 2 && o.ref) Object.assign(x, { shareType: "array", ref: o.ref }); cell.value = x; }
      else if (o.p?.body) {
        const link = o.p.body.customRanges?.find((x) => x.rangeType === 0 && x.properties?.url), t = plain(o);
        if (link && link.properties.url[0] === "#") cell.value = t; else if (link) cell.value = { text: t, hyperlink: link.properties.url }; else if ((o.p.body.textRuns || []).some((x) => x.ts && Object.keys(x.ts).length)) cell.value = { richText: docRuns(o.p, { ...base, ...s }) }; else cell.value = t;
      } else if (err) cell.value = { error: v }; else if (v !== undefined && v !== null && v !== "") cell.value = o.t === 4 ? String(v) : v;
    }
    for (const m of sh.mergeData || []) try { ws.mergeCellsWithoutStyle(m.startRow + 1, m.startColumn + 1, m.endRow + 1, m.endColumn + 1); } catch { /* 겹친 병합은 건너뜀 */ }
    for (const row of Object.values(res.SHEET_NOTE_PLUGIN?.[sid] || {})) for (const n of Object.values(row || {})) if (n?.note) ws.getCell(n.row + 1, n.col + 1).note = n.note;
    const ft = res.SHEET_FILTER_PLUGIN?.[sid]; if (ft?.ref) ws.autoFilter = refOf(ft.ref);
    for (const d of res.SHEET_DATA_VALIDATION_PLUGIN?.[sid] || []) {
      const types = ["list", "whole", "decimal", "date", "time", "textLength", "custom"], type = d.type === "listMultiple" ? "list" : d.type; if (!types.includes(type)) { if (type !== "none") lost.add("확인란"); continue; }
      const f1 = d.formula1 ?? "", v = (x) => { x = String(x ?? ""); if (x.startsWith("=")) return x.slice(1); const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(x); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) / 86400000 + 25569 : Number.isFinite(+x) && x !== "" ? +x : x; };
      const rule = { type, allowBlank: d.allowBlank !== false, showErrorMessage: d.showErrorMessage !== false, formulae: type === "list" ? [f1.startsWith("=") ? f1.slice(1) : `"${f1.replace(/"/g, '""')}"`] : type === "custom" ? [f1.replace(/^=/, "")] : [v(f1), ...(/etween/.test(d.operator || "") ? [v(d.formula2)] : [])] };
      if (d.operator && type !== "list" && type !== "custom") rule.operator = d.operator; if (d.error) rule.error = d.error; if (d.errorTitle) rule.errorTitle = d.errorTitle; if (d.prompt) { rule.prompt = d.prompt; rule.showInputMessage = true; } if (d.promptTitle) rule.promptTitle = d.promptTitle; rule.errorStyle = ["information", "stop", "warning"][d.errorStyle ?? 1];
      for (const r of d.ranges || []) ws.dataValidations.add(refOf({ ...r, endRow: Math.min(r.endRow, 1048575), endColumn: Math.min(r.endColumn, 16383) }), rule);
    }
    let pr = 1; for (const x of res.SHEET_CONDITIONAL_FORMATTING_PLUGIN?.[sid] || []) { const rule = writeCF(x, x.ranges?.[0]); if (rule) ws.addConditionalFormatting({ ref: x.ranges.map(refOf).join(" "), rules: [{ ...rule, priority: pr++, ...(x.stopIfTrue ? { stopIfTrue: true } : {}) }] }); else lost.add("일부 조건부 서식"); }
  }
   return [...lost];
}
function writeCF(x, at) {
  const r = x.rule, s = r.style || {}, style = {};
  if (r.type === "highlightCell") {
    const f = {}; if (argb(s.cl?.rgb)) f.color = { argb: argb(s.cl.rgb) }; if (s.bl) f.bold = true; if (s.it) f.italic = true; if (s.ul?.s) f.underline = true; if (s.st?.s) f.strike = true; if (Object.keys(f).length) style.font = f;
    const bg = argb(s.bg?.rgb); if (bg) style.fill = { type: "pattern", pattern: "solid", bgColor: { argb: bg } };
    const cell = at ? colName(at.startColumn) + (at.startRow + 1) : "A1", q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    if (r.subType === "number") return { type: "cellIs", operator: r.operator, formulae: Array.isArray(r.value) ? r.value : [r.value ?? 0], style };
    if (r.subType === "formula") return { type: "expression", formulae: [prefix(String(r.value).replace(/^=/, ""))], style };
    if (r.subType === "rank") return { type: "top10", rank: r.value, percent: !!r.isPercent, bottom: !!r.isBottom, style };
    if (r.subType === "timePeriod") return { type: "timePeriod", timePeriod: r.operator, style };
    if (r.subType === "average" && /Than$/.test(r.operator)) return { type: "aboveAverage", aboveAverage: r.operator === "greaterThan", style };
    if (r.subType === "duplicateValues" || r.subType === "uniqueValues") { const g = `$${colName(at.startColumn)}$${at.startRow + 1}:$${colName(at.endColumn)}$${at.endRow + 1}`; return { type: "expression", formulae: [`${r.subType === "uniqueValues" ? "" : "AND(" + cell + '<>"",'}COUNTIF(${g},${cell})${r.subType === "uniqueValues" ? "=1" : ">1)"}`], style }; }
    if (r.subType === "text") {
      const t = { containsText: `NOT(ISERROR(SEARCH(${q(r.value)},${cell})))`, notContainsText: `ISERROR(SEARCH(${q(r.value)},${cell}))`, beginsWith: `LEFT(${cell},${String(r.value ?? "").length})=${q(r.value)}`, endsWith: `RIGHT(${cell},${String(r.value ?? "").length})=${q(r.value)}`, equal: `${cell}=${q(r.value)}`, notEqual: `${cell}<>${q(r.value)}`, containsBlanks: `LEN(TRIM(${cell}))=0`, notContainsBlanks: `LEN(TRIM(${cell}))>0`, containsErrors: `ISERROR(${cell})`, notContainsErrors: `NOT(ISERROR(${cell}))` }[r.operator];
      return t ? { type: "expression", formulae: [t], style } : null;
    }
    return null;
  }
  const vo = (v) => ({ type: v.type, ...(v.type === "min" || v.type === "max" ? {} : { value: v.type === "formula" ? String(v.value).replace(/^=/, "") : +v.value || 0 }) });
  if (r.type === "colorScale") { const c = [...r.config].sort((a, b) => a.index - b.index); return { type: "colorScale", cfvo: c.map((o) => vo(o.value)), color: c.map((o) => ({ argb: argb(o.color) || "FFFFFFFF" })) }; }
  if (r.type === "dataBar") return { type: "dataBar", cfvo: [vo(r.config.min), vo(r.config.max)], color: { argb: argb(r.config.positiveColor) || "FF638EC6" }, showValue: r.isShowValue !== false, gradient: r.config.isGradient !== false, minLength: 0, maxLength: 100 };
  if (r.type === "iconSet") { const n = r.config.length, up = [...r.config].reverse(), rev = r.config[0].iconId === String(n - 1) && n > 1; return { type: "iconSet", iconSet: r.config[0].iconType, showValue: r.isShowValue !== false, reverse: rev, cfvo: up.map((o, i) => (i ? vo(o.value) : { type: "percent", value: 0 })) }; }
  return null;
}

// 저장하면 사라지는 것이 들어 있는지 (원본을 지키기 위한 안내용). names = 압축 안 파일 이름들
export function unsupported(names) {
  const has = (re) => names.some((n) => re.test(n)), out = [];
  if (has(/vbaProject/)) out.push("매크로"); if (has(/^xl\/(ctrlProps|activeX)\//)) out.push("양식 단추 · 확인란"); if (has(/^xl\/threadedComments\//)) out.push("댓글 대화(메모 글만 남아요)"); if (has(/^xl\/(slicers|timelines)\//)) out.push("슬라이서"); if (has(/^xl\/diagrams\//)) out.push("다이어그램"); if (has(/^xl\/externalLinks\//)) out.push("다른 파일 연결");
  return out;
}

/* ───────── 여러 프로그램이 만든 파일을 같은 모양으로 ───────── */
// 읽는 부품(ExcelJS)은 정해진 이름 · 위치의 파일만 알아본다 → 시트 · 메모의 위치와 이름, 태그 앞머리를 표준 모양으로 바꾼다
export async function normalize(u8, { unpack, pack, resolve, relsOf }) {
  const z = await unpack(u8), out = new Map(), get = async (p) => (out.has(p) ? out.get(p) : z.has(p) ? z.get(p).text() : null);
  const plainNs = (s) => { const m = /^\uFEFF?(?:<\?xml[^>]*\?>)?\s*(?:<!--[\s\S]*?-->\s*)*<(\w+):(?:workbook|worksheet|sst|styleSheet|comments)\b/.exec(s); return m ? s.replace(new RegExp(`(</?)${m[1]}:`, "g"), "$1").replace(new RegExp(`xmlns:${m[1]}=`), "xmlns=") : s; };
  const bare = (s) => s.replace(/(<autoFilter\b[^>]*[^/])>[\s\S]*?<\/autoFilter>/g, "$1/>");      // 필터 조건은 xlsx-more.js 가 원래 파일에서 읽는다 (상위 10 같은 조건에서 읽기가 멈춘다)
  const attr = (t, k) => new RegExp(`\\b${k}\\s*=\\s*["']([^"']*)["']`).exec(t)?.[1] ?? "", each = (x, f) => x.replace(/<(?:\w+:)?Relationship\b[^>]*?(\/>|>\s*<\/(?:\w+:)?Relationship>)/g, f), set = (t, v) => t.replace(/\bTarget\s*=\s*["'][^"']*["']/, `Target="${v}"`);
  const wr = "xl/_rels/workbook.xml.rels", w = await get(wr); if (!w) return u8; const sheets = [], drop = new Set(); let n = 1000;
  out.set(wr, each(w, (t) => { if (/External/i.test(attr(t, "TargetMode"))) return t; const p = resolve("xl/workbook.xml", attr(t, "Target")); if (!/\/worksheet$/.test(attr(t, "Type"))) return p.startsWith("xl/") ? set(t, p.slice(3)) : t; const to = /^xl\/worksheets\/sheet\d+\.xml$/.test(p) ? p : `xl/worksheets/sheet${++n}.xml`; sheets.push([p, to]); return set(t, to.slice(3)); }));
  for (const [p, to] of sheets) {
    const s = await get(p); if (s == null) continue; const q = bare(plainNs(s)); if (p !== to || q !== s) out.set(to, q); if (p !== to) drop.add(p);
    const r = await get(relsOf(p)); if (r == null) continue; if (p !== to) drop.add(relsOf(p)); const jobs = [];
    out.set(relsOf(to), each(r, (t) => { if (/External/i.test(attr(t, "TargetMode"))) return t; const type = attr(t, "Type"), f = resolve(p, attr(t, "Target")); if (/\/vmlDrawing$/.test(type)) return ""; if (/\/comments$/.test(type)) { if (!z.has(f)) return ""; const c = `xl/comments${++n}.xml`; jobs.push([f, c]); return set(t, "../" + c.slice(3)); } if (/\/drawing$/.test(type)) { if (!z.has(f)) return ""; const c = `xl/drawings/drawing${++n}.xml`; jobs.push([f, c, 1]); return set(t, "../" + c.slice(3)); } return f.startsWith("xl/") ? set(t, "../" + f.slice(3)) : t; }));
    for (const [f, c, kind] of jobs) {
      const x = await get(f); drop.add(f); if (kind) {                 // 그림: xdr: 앞머리가 없으면 붙이고, 그림 파일 주소를 맞춘다
        out.set(c, /<xdr:wsDr/.test(x) ? x : x.replace(/<(\/?)([A-Za-z]\w*)(?=[\s>/])/g, "<$1xdr:$2").replace(/xmlns=("[^"]*spreadsheetDrawing")/, "xmlns:xdr=$1"));
        const dr = await get(relsOf(f)); drop.add(relsOf(f)); if (dr != null) out.set(relsOf(c), each(dr, (t) => { if (/External/i.test(attr(t, "TargetMode"))) return t; const g = resolve(f, attr(t, "Target")); return g.startsWith("xl/") ? set(t, "../" + g.slice(3)) : t; }));
      } else out.set(c, plainNs(x).replace(/<text>\s*(<t\b[\s\S]*?<\/t>)\s*<\/text>/g, "<text><r>$1</r></text>"));
    }
  }
  for (const p of ["xl/workbook.xml", "xl/styles.xml", "xl/sharedStrings.xml"]) { const s = await get(p); if (s != null) { const q = plainNs(s); if (q !== s) out.set(p, q); } }
  for (const [k, f] of z) if (/^xl\/tables\/.*\.xml$/.test(k) && !out.has(k)) { const s = await f.text(), q = bare(plainNs(s)); if (q !== s) out.set(k, q); }
  const all = new Map(); for (const [k, f] of z) if (!drop.has(k) && !out.has(k) && !/^xl\/(vbaProject|charts|pivot|embeddings|ctrlProps|activeX|threadedComments|persons|customXml)/.test(k)) all.set(k, await f.get()); for (const [k, s] of out) all.set(k, s);
  return pack(all, false);
}
