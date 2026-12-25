// 표 파일의 나머지 자료: 기본 글꼴 · 색 묶음, 표, 필터 조건, 문서 안 링크, 이름, 페이지 설정, 보호, 그룹. xlsx-parts.js 의 저장 · 열기 단계에 끼운다
import { H, book, moveRange } from "./hub.js";
import { parseRef, refOf, colName, plain, richDoc, prefix, strip } from "./xlsx.js";
import { savers, loaders, insertEl, dropEl } from "./xlsx-parts.js";
import { joinTheme, splitTheme } from "./styles.js";

export const esc = (s) => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/\r?\n/g, "&#10;");
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const quote = (n) => `'${String(n).replace(/'/g, "''")}'`, abs = (r) => refOf(r).replace(/([A-Z]+)(\d+)/g, "$$$1$$$2");
const box = (r0, c0, r1, c1) => ({ startRow: r0, startColumn: c0, endRow: r1, endColumn: c1 });
const attrs = (o) => Object.entries(o).filter(([, v]) => v != null && v !== false).map(([k, v]) => ` ${k}="${esc(v)}"`).join(""), rgb = (c) => "FF" + String(c).replace("#", "").slice(0, 6).toUpperCase();
const mzOf = (sh) => ((sh.custom ||= {}).mz ||= {});
const addDxf = (ctx, inner) => { const P = "xl/styles.xml", x = ctx.text(P), m = /<dxfs count="(\d+)"\s*(\/>|>)/.exec(x), n = +m[1]; ctx.set(P, m[2] === "/>" ? x.replace(m[0], () => `<dxfs count="1"><dxf>${inner}</dxf></dxfs>`) : x.replace(m[0], `<dxfs count="${n + 1}">`).replace("</dxfs>", () => `<dxf>${inner}</dxf></dxfs>`)); return n; };
// 파일 자료만으로 화면에 보일 글 만들기 (필터 값 · 머리글처럼 글로 적어야 하는 곳)
export function disp(book, sh, r, c) {
  const o = sh.cellData?.[r]?.[c]; if (!o) return ""; if (o.p?.body) return plain(o); if (o.v == null) return ""; if (o.t === 3) return +o.v || o.v === true || o.v === "TRUE" ? "TRUE" : "FALSE"; if (o.t !== 2) return String(o.v);
  const s = typeof o.s === "string" ? book.styles[o.s] : o.s, p = s?.n?.pattern; try { return p && p !== "General" ? H.numfmt.format(p, +o.v) : String(+(+o.v).toPrecision(15)); } catch { return String(o.v); }
}

/* ───────── 저장하기 전: 표의 머리글은 글자여야 하고 서로 달라야 한다 ───────── */
export function prepare(book) {
  const res = (book.resources || []).find((r) => r.name === "SHEET_TABLE_PLUGIN"); if (!res?.data) return book; let d; try { d = JSON.parse(res.data); } catch { return book; }
  for (const [sid, x] of Object.entries(d)) for (const t of x.tables || []) {
    const sh = book.sheets[sid]; if (!sh || t.options?.showHeader === false) continue; const seen = new Set(), g = t.range; t.heads = [];
    for (let c = g.startColumn; c <= g.endColumn; c++) {
      const v = disp(book, sh, g.startRow, c), b = v || `열${c - g.startColumn + 1}`; let n = b, k = 2; while (seen.has(n.toLowerCase())) n = b + k++; seen.add(n.toLowerCase()); t.heads.push(n);
      const o = sh.cellData?.[g.startRow]?.[c]; if (n !== v || o?.t !== 1 || o.f) ((sh.cellData ||= {})[g.startRow] ||= {})[c] = { ...(o?.s ? { s: o.s } : {}), v: n, t: 1 };
    }
  }
  res.data = JSON.stringify(d); return book;
}

/* ───────── 저장 ───────── */
const fcol = (i, body) => `<filterColumn colId="${i}">${body}</filterColumn>`, flist = (l) => { const u = [...new Set(l)]; return `<filters${u.includes("") ? ' blank="1"' : ""}>${u.filter((v) => v !== "").map((v) => `<filter val="${esc(v)}"/>`).join("")}</filters>`; };
function criteria(ctx, f) {
  if (f.filters) return fcol(f.colId, flist([...(f.filters.filters || []), ...(f.filters.blank ? [""] : [])]));
  if (f.customFilters?.customFilters?.length) return fcol(f.colId, `<customFilters${f.customFilters.and ? ' and="1"' : ""}>${f.customFilters.customFilters.slice(0, 2).map((x) => `<customFilter${attrs({ operator: x.operator && x.operator !== "equal" ? x.operator : null, val: x.val })}/>`).join("")}</customFilters>`);
  const q = f.colorFilters, bg = !!q?.cellFillColors, c = q?.cellFillColors || q?.cellTextColors; if (c?.length !== 1 || !c[0]) { ctx.lost.push("여러 색으로 거른 필터 조건(걸러진 행은 숨긴 채 저장돼요)"); return ""; }
  return fcol(f.colId, `<colorFilter dxfId="${addDxf(ctx, bg ? `<fill><patternFill patternType="solid"><fgColor rgb="${rgb(c[0])}"/><bgColor rgb="${rgb(c[0])}"/></patternFill></fill>` : `<font><color rgb="${rgb(c[0])}"/></font>`)}"${bg ? "" : ' cellColor="0"'}/>`);
}
/* 표 안의 필터 조건: 엔진의 조건 ↔ 파일의 조건. 엔진에 없는 조건은 파일에 있던 그대로 들고 있다가(mz.keep) 손대지 않았으면 다시 적는다 */
const OPS = ["equal", "notEqual", "greaterThan", "greaterThanOrEqual", "lessThan", "lessThanOrEqual"], sorted = (v) => JSON.stringify(v, (_, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const rawXml = (e) => `<${e.localName}${[...e.attributes].filter((a) => !/:|^xmlns/.test(a.name)).map((a) => ` ${a.name}="${esc(a.value)}"`).join("")}${e.children.length ? `>${[...e.children].map(rawXml).join("")}</${e.localName}>` : "/>"}`;
const kept = (k, f) => (k && k.j === sorted(f) ? k.x : null), cf = (l, and) => `<customFilters${and ? ' and="1"' : ""}>${l.map(([o, v]) => `<customFilter${o === "equal" ? "" : ` operator="${o}"`} val="${esc(v)}"/>`).join("")}</customFilters>`;
function condXml({ conditionType: k, compareType: o, expectedValue: v }) {
  if (k === "number") return o === "between" ? cf([["greaterThanOrEqual", Math.min(...v)], ["lessThanOrEqual", Math.max(...v)]], true) : o === "notBetween" ? cf([["lessThan", Math.min(...v)], ["greaterThan", Math.max(...v)]]) : o === "topN" ? `<top10 val="${+v || 10}"/>` : o === "above" || o === "below" ? `<dynamicFilter type="${o}Average"/>` : OPS.includes(o) ? cf([[o, +v]]) : null;
  if (k === "string") { const w = { contains: `*${v}*`, notContains: `*${v}*`, startsWith: v + "*", endsWith: "*" + v }[o] ?? v; return cf([[/^not/.test(o) ? "notEqual" : "equal", w]]); }
  if (k !== "date") return null; const d = (x) => { const t = new Date(x); return Math.round(((t - t.getTimezoneOffset() * 6e4) / 864e5 + 25569) * 1e6) / 1e6; };
  const q = { equal: () => cf([["greaterThanOrEqual", d(v)], ["lessThanOrEqual", d(v)]], true), notEqual: () => cf([["lessThan", d(v)], ["greaterThan", d(v)]]), after: () => cf([["greaterThan", d(v)]]), afterOrEqual: () => cf([["greaterThanOrEqual", d(v)]]), before: () => cf([["lessThan", d(v)]]), beforeOrEqual: () => cf([["lessThanOrEqual", d(v)]]), between: () => cf([["greaterThanOrEqual", d(v[0])], ["lessThanOrEqual", d(v[1])]], true), notBetween: () => cf([["lessThan", d(v[0])], ["greaterThan", d(v[1])]]) }[o]; if (q) return q();
  return `<dynamicFilter type="${/^[mq]\d+$/.test(o) ? o.toUpperCase() : o}"/>`;
}
// 파일의 조건 → 엔진의 조건. 엔진이 거른 결과가 파일과 다르면 쓰지 않는다
function condOf(x, tags, cells, shownAt) {
  if (x?.localName !== "customFilters") return null; const l = tags(x, "customFilter").map((c) => [c.getAttribute("operator") || "equal", c.getAttribute("val") ?? ""]), and = /^(1|true)$/.test(x.getAttribute("and") || ""), n = l.length > 0 && l.every(([, v]) => v.trim() !== "" && Number.isFinite(+v)); let i = null, f = null; const by = (o) => l.find(([p]) => p === o)?.[1];
  if (n) { const v = +l[0][1]; if (l.length === 1) { i = { compareType: l[0][0], expectedValue: v }; f = { equal: (a) => a === v, notEqual: (a) => a !== v, greaterThan: (a) => a > v, greaterThanOrEqual: (a) => a >= v, lessThan: (a) => a < v, lessThanOrEqual: (a) => a <= v }[l[0][0]]; }
    else { const [p, q, o] = and ? [by("greaterThanOrEqual"), by("lessThanOrEqual"), "between"] : [by("lessThan"), by("greaterThan"), "notBetween"]; if (p != null && q != null && +p <= +q) { i = { compareType: o, expectedValue: [+p, +q] }; f = and ? (a) => a >= +p && a <= +q : (a) => a < +p || a > +q; } }
    if (!f || !cells.every((o, k) => f(o && o.t !== 1 && o.t !== 3 && o.v != null && o.v !== "" ? +o.v : null) === shownAt[k] || shownAt[k] == null)) return null; return { filterType: "condition", filterInfo: { conditionType: "number", ...i } }; }
  if (l.length !== 1 || !/^(equal|notEqual)$/.test(l[0][0]) || l[0][1].trim() === "") return null; const no = l[0][0] === "notEqual", m = /^(\*?)([^*?~]+)(\*?)$/.exec(l[0][1]); if (!m) return null; const [, a, w, b] = m, o = a && b ? (no ? "notContains" : "contains") : no ? (a || b ? null : "notEqual") : a ? "endsWith" : b ? "startsWith" : "equal", z = w.toLowerCase(); if (!o) return null;
  const hit = (s) => (a && b ? s.includes(z) : a ? s.endsWith(z) : b ? s.startsWith(z) : s === z); if (!cells.every((c, k) => (hit(String(valOf(c) ?? "").toLowerCase()) !== no) === shownAt[k] || shownAt[k] == null)) return null; return { filterType: "condition", filterInfo: { conditionType: "string", compareType: o, expectedValue: w } };
}
const TF = { 101: "average", 102: "countNums", 103: "count", 104: "max", 105: "min", 107: "stdDev", 109: "sum", 110: "var" };
const kindKey = (v) => (v == null || v === "" ? "z" : typeof v + String(v)), valOf = (o) => (!o || o.v == null || o.v === "" ? null : o.p ? plain(o) : o.t === 2 ? +o.v : o.t === 3 ? !!+o.v : String(o.v));
function tables(ctx, s, list, used) {
  const parts = [], { book } = ctx, sh = s.sh, out = new Set(ctx.res.SHEET_TABLE_PLUGIN[s.sid].tableFilteredOutRows || []); let xml = ctx.text(s.path);
  for (const t of list) {
    const id = ctx.next("table"), g = t.range, o = t.options || {}, head = o.showHeader !== false, r0 = g.startRow + (head ? 1 : 0), foot = !!o.showFooter && g.endRow > r0, last = foot ? g.endRow - 1 : g.endRow, th = splitTheme(o.tableStyleId);
    let nm = String(t.name || "표" + id).replace(/[^\p{L}\p{N}_.\\]/gu, "_"); if (!/^[\p{L}_\\]/u.test(nm)) nm = "_" + nm; while (used.has(nm.toLowerCase())) nm += "_"; used.add(nm.toLowerCase());
    const seen = new Set(), xn = (n) => esc(n).replace(/&#10;/g, "_x000a_"), old = head ? t.heads : sh.custom?.mz?.thead?.[t.id];
    const cols = Array.from({ length: g.endColumn - g.startColumn + 1 }, (_, i) => { const b = old?.[i] || t.columns?.[i]?.displayName || `열${i + 1}`; let n = b, k = 2; while (seen.has(n.toLowerCase())) n = b + k++; seen.add(n.toLowerCase()); return n; });
    const body = cols.map((n, i) => {
      const one = (a = "") => `<tableColumn id="${i + 1}" name="${xn(n)}"${a}/>`; if (!foot) return one(); const c = g.startColumn + i, q = sh.cellData?.[g.endRow]?.[c]; if (!q?.f) { const v = disp(book, sh, g.endRow, c); return one(v ? ` totalsRowLabel="${esc(v)}"` : ""); }
      const m = /^=SUBTOTAL\((\d+),\s*(.+)\)$/i.exec(q.f), r = m && !m[2].includes("[") && parseRef(m[2].toUpperCase()), own = m && (m[2].includes("[") || (r && r.startColumn === c && r.endColumn === c && r.startRow === r0 && r.endRow === last));
      if (!own || !TF[m[1]]) return `<tableColumn id="${i + 1}" name="${xn(n)}" totalsRowFunction="custom"><totalsRowFormula>${esc(prefix(q.f.slice(1)))}</totalsRowFormula></tableColumn>`;
      const at = colName(c) + (g.endRow + 1), f = `SUBTOTAL(${m[1]},${nm}[${n.replace(/(['[\]#@])/g, "'$1")}])`; xml = xml.replace(new RegExp(`(<c r="${at}"[^>]*>)<f>[^<]*</f>`), (_, a) => `${a}<f>${esc(f)}</f>`); return one(` totalsRowFunction="${TF[m[1]]}"`);
    }).join("");
    const fl = (t.filters?.tableColumnFilterList || []).map((f, i) => {
      if (!f || i >= cols.length) return ""; const same = kept(sh.custom?.mz?.keep?.[t.id]?.[i], f) || (f.filterType === "condition" ? condXml(f.filterInfo) : null); if (same) return fcol(i, same); if (f.filterType === "color") return criteria(ctx, { colId: i, colorFilters: f }); if (f.filterType !== "record") ctx.lost.push("표의 일부 필터 조건(걸러진 값 목록으로 저장돼요)");
      const l = [], c = g.startColumn + i, keep = f.filterType === "record" ? new Set(f.values.map((v) => (v.type === "blank" ? "z" : kindKey(v.value)))) : null; for (let r = r0; r <= last; r++) if (keep ? keep.has(kindKey(valOf(sh.cellData?.[r]?.[c]))) === (f.mode !== "exclude") : !out.has(r)) l.push(disp(book, sh, r, c)); return fcol(i, flist(l)); }).join("");
    ctx.add(`xl/tables/table${id}.xml`, `${XML}<table ${NS} id="${id}" name="${esc(nm)}" displayName="${esc(nm)}" ref="${refOf(g)}"${head ? "" : ' headerRowCount="0"'}${foot ? ' totalsRowCount="1"' : ' totalsRowShown="0"'}>${head && o.showAutoFilter !== false ? `<autoFilter ref="${refOf({ ...g, endRow: last })}"${fl ? `>${fl}</autoFilter>` : "/>"}` : ""}<tableColumns count="${cols.length}">${body}</tableColumns><tableStyleInfo${th.name ? ` name="${th.name}"` : ""} showFirstColumn="0" showLastColumn="0" showRowStripes="${th.bands ? 1 : 0}" showColumnStripes="0"/></table>`, "application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml");
    parts.push(`<tablePart r:id="${ctx.relate(s.path, "table", `../tables/table${id}.xml`)}"/>`);
  }
  return insertEl(xml, "tableParts", `<tableParts count="${parts.length}">${parts.join("")}</tableParts>`);
}
export const PAGE = { m: { l: .7, r: .7, t: .75, b: .75, h: .3, f: .3 }, o: "p", size: 9, scale: 100 };
export const LOCKS = ["selectLockedCells", "selectUnlockedCells", "formatCells", "formatColumns", "formatRows", "insertColumns", "insertRows", "insertHyperlinks", "deleteColumns", "deleteRows", "sort", "autoFilter", "pivotTables", "objects", "scenarios"];
const keyName = (wb, x) => (wb ? "workbook" + x : x[0].toLowerCase() + x.slice(1));
const keyAttrs = (k, wb) => (!k ? {} : k.pw ? { [wb ? "workbookPassword" : "password"]: k.pw } : { [keyName(wb, "AlgorithmName")]: k.alg || "SHA-512", [keyName(wb, "HashValue")]: k.hash, [keyName(wb, "SaltValue")]: k.salt, [keyName(wb, "SpinCount")]: k.spin });
savers.push((ctx) => {
  const { book, res } = ctx, names = [], used = new Set(), base = (typeof book.defaultStyle === "string" ? book.styles[book.defaultStyle] : book.defaultStyle) || {}, ff = base.ff || "맑은 고딕", ko = /[가-힣]|malgun/i.test(ff), idx = new Map(ctx.sheets.map((s) => [s.sid, s]));
  ctx.set("xl/styles.xml", ctx.text("xl/styles.xml").replace(/(<fonts\b[^>]*>)\s*<font>[\s\S]*?<\/font>/, (_, a) => `${a}<font><sz val="${base.fs || 11}"/><color theme="1"/><name val="${esc(ff)}"/><family val="${ko ? 3 : 2}"/>${ko ? '<charset val="129"/>' : ""}</font>`));
  if (book.custom?.theme) ctx.set("xl/theme/theme1.xml", book.custom.theme);
  for (const s of ctx.sheets) {
    const { sh, path } = s, mz = sh.custom?.mz || {}, p = mz.page, q = quote(sh.name); let x = ctx.text(path); const put = (tag, body) => { x = dropEl(x, tag); if (body) x = insertEl(x, tag, body); };
    /* 행: 자동 높이 · 그룹 */
    const rd = sh.rowData || {}; let lv = 0, cv = 0; for (const d of Object.values(sh.columnData || {})) cv = Math.max(cv, d?.custom?.ol || 0);
    x = x.replace(/<row r="(\d+)"([^>]*?)(\/?)>/g, (m, r, a, e) => { const d = rd[r - 1]; if (!d) return m; if (d.ia === 1 || d.h == null) a = a.replace(/ customHeight="1"/, ""); a = a.replace(/ (outlineLevel|collapsed)="\d"/g, ""); const o = d.custom?.ol || 0; if (d.h == null && !(d.ah > (sh.defaultRowHeight || 22))) a = a.replace(/ ht="[^"]*"/, ""); if (o) { lv = Math.max(lv, o); a += ` outlineLevel="${o}"`; } if (d.custom?.co) a += ' collapsed="1"'; return `<row r="${r}"${a}${e}>`; });
    const cd = sh.columnData || {}; x = x.replace(/<col min="(\d+)" max="(\d+)"([^>]*?)\/>/g, (m, a, b, t) => { if (+b - a > 500) return m; let o = "", any = false; t = t.replace(/ collapsed="\d"/, ""); for (let i = +a; i <= +b; i++) { const co = cd[i - 1]?.custom?.co; any ||= !!co; o += `<col min="${i}" max="${i}"${t}${co ? ' collapsed="1"' : ""}/>`; } return any ? o : `<col min="${a}" max="${b}"${t}/>`; });
    x = x.replace(/<sheetFormatPr[^>]*>/, (m) => (mz.dh?.px === sh.defaultRowHeight ? m.replace(/ customHeight="1"/, "").replace(/defaultRowHeight="[^"]*"/, `defaultRowHeight="${mz.dh.pt}"`) : m).replace(/ outlineLevel(Row|Col)="\d+"/g, "").replace("<sheetFormatPr", `<sheetFormatPr${lv ? ` outlineLevelRow="${lv}"` : ""}${cv ? ` outlineLevelCol="${cv}"` : ""}`));
    if (mz.showf) x = x.replace(/<sheetView /, '<sheetView showFormulas="1" ');
    /* 시트 속성 · 보호 · 필터 */
    const tab = /<tabColor[^>]*\/>/.exec(x)?.[0] || "", ol = mz.outline, fit = p?.fit; put("sheetPr", tab || ol || fit ? `<sheetPr>${tab}${ol ? `<outlinePr${attrs({ summaryBelow: ol.below === false ? "0" : null, summaryRight: ol.right === false ? "0" : null })}/>` : ""}${fit ? '<pageSetUpPr fitToPage="1"/>' : ""}</sheetPr>` : "");
    const pt = mz.protect; if (pt) put("sheetProtection", `<sheetProtection${attrs({ ...keyAttrs(pt.key), sheet: 1, objects: pt.allow?.objects ? null : 1, scenarios: pt.allow?.scenarios ? null : 1 })}${LOCKS.slice(0, 13).map((k, i) => (i < 2 ? (pt.allow?.[k] === 0 ? ` ${k}="1"` : "") : pt.allow?.[k] ? ` ${k}="0"` : "")).join("")}/>`);
    const f = res.SHEET_FILTER_PLUGIN?.[s.sid]; if (f?.ref) { const c = (f.filterColumns || []).map((z) => { const k = kept(mz.keep?.f?.[z.colId], z); return k ? fcol(z.colId, k) : criteria(ctx, z); }).join(""); put("autoFilter", `<autoFilter ref="${refOf(f.ref)}"${c ? `>${c}</autoFilter>` : "/>"}`); names.push({ n: "_xlnm._FilterDatabase", i: s.i, r: `${q}!${abs(f.ref)}`, hide: 1 }); }
    /* 페이지 설정 */
    const P = { ...PAGE, ...p }, m = { ...PAGE.m, ...P.m };
    put("printOptions", P.hc || P.vc || P.hd || P.gl ? `<printOptions${attrs({ horizontalCentered: P.hc ? 1 : null, verticalCentered: P.vc ? 1 : null, headings: P.hd ? 1 : null, gridLines: P.gl ? 1 : null })}/>` : "");
    put("pageMargins", `<pageMargins left="${m.l}" right="${m.r}" top="${m.t}" bottom="${m.b}" header="${m.h}" footer="${m.f}"/>`);
    put("pageSetup", `<pageSetup${attrs({ paperSize: P.size, scale: !P.fit && P.scale !== 100 ? P.scale : null, firstPageNumber: P.first ?? null, fitToWidth: P.fit && P.fitW !== 1 ? P.fitW ?? 1 : null, fitToHeight: P.fit && P.fitH !== 1 ? P.fitH ?? 1 : null, pageOrder: P.order === "over" ? "overThenDown" : null, orientation: P.o === "l" ? "landscape" : "portrait", blackAndWhite: P.bw ? 1 : null, useFirstPageNumber: P.first != null ? 1 : null })}/>`);
    put("headerFooter", P.hf?.h || P.hf?.f ? `<headerFooter>${P.hf.h ? `<oddHeader>${esc(P.hf.h)}</oddHeader>` : ""}${P.hf.f ? `<oddFooter>${esc(P.hf.f)}</oddFooter>` : ""}</headerFooter>` : "");
    const brk = (tag, l, max) => put(tag, l?.length ? `<${tag} count="${l.length}" manualBreakCount="${l.length}">${[...l].sort((a, b) => a - b).map((i) => `<brk id="${i}" max="${max}" man="1"/>`).join("")}</${tag}>` : ""); brk("rowBreaks", P.rb, 16383); brk("colBreaks", P.cb, 1048575);
    if (P.area?.length) names.push({ n: "_xlnm.Print_Area", i: s.i, r: P.area.map((a) => `${q}!${abs(box(...a))}`).join(",") });
    if (P.tr || P.tc) names.push({ n: "_xlnm.Print_Titles", i: s.i, r: [P.tc && `${q}!$${colName(P.tc[0])}:$${colName(P.tc[1])}`, P.tr && `${q}!$${P.tr[0] + 1}:$${P.tr[1] + 1}`].filter(Boolean).join(",") });
    /* 문서 안 링크 */
    let lk = ""; for (const [r, row] of Object.entries(sh.cellData || {})) for (const [c, o] of Object.entries(row || {})) { const u = o?.p?.body?.customRanges?.find((z) => z.rangeType === 0 && z.properties?.url)?.properties.url, g = u && /^#gid=([^&]+)(?:&range=(.+))?$/.exec(u), to = g && idx.get(g[1]); if (to) lk += `<hyperlink ref="${colName(+c)}${+r + 1}" location="${esc(`${quote(to.sh.name)}!${g[2] || "A1"}`)}" display="${esc(plain(o))}"/>`; else if (u?.[0] === "#") ctx.lost.push("없어진 시트로 가는 링크"); }
    if (lk) x = /<hyperlinks>/.test(x) ? x.replace("</hyperlinks>", () => lk + "</hyperlinks>") : insertEl(x, "hyperlinks", `<hyperlinks>${lk}</hyperlinks>`);
    ctx.set(path, x); const tb = (res.SHEET_TABLE_PLUGIN?.[s.sid]?.tables || []).filter((t) => t.range); if (tb.length) ctx.set(path, tables(ctx, s, tb, used));
  }
  /* 이름 · 문서 보호 · 열려 있던 시트 */
  for (const d of Object.values(res.SHEET_DEFINED_NAME_PLUGIN || {})) { if (!d?.name || !d.formulaOrRefString) continue; const l = d.localSheetId && idx.get(d.localSheetId); names.push({ n: d.name, i: l ? l.i : null, r: prefix(String(d.formulaOrRefString).replace(/^=/, "")), hide: d.hidden ? 1 : 0, c: d.comment }); }
  let w = ctx.text("xl/workbook.xml").replace(/<definedNames>[\s\S]*?<\/definedNames>|<definedNames\/>/, "");
  if (names.length) { const xml = names.sort((a, b) => (a.n.toLowerCase() < b.n.toLowerCase() ? -1 : 1)).map((n) => `<definedName${attrs({ name: n.n, comment: n.c || null, localSheetId: n.i, hidden: n.hide ? 1 : null })}>${esc(n.r)}</definedName>`).join(""); w = w.replace("</sheets>", () => `</sheets><definedNames>${xml}</definedNames>`); }
  const at = idx.get(book.custom?.tab)?.i || 0, wp = book.custom?.protect, as = ctx.sheets[at];
  w = w.replace(/<bookViews>[\s\S]*?<\/bookViews>|<bookViews\/>/, "").replace("<sheets>", () => `${wp ? `<workbookProtection${attrs({ ...keyAttrs(wp.key, true), lockStructure: 1 })}/>` : ""}<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"${at ? ` activeTab="${at}"` : ""}/></bookViews><sheets>`).replace(/ filterPrivacy="1"/, "");
  ctx.set("xl/workbook.xml", w); if (as) ctx.set(as.path, ctx.text(as.path).replace("<sheetView ", '<sheetView tabSelected="1" '));
});

// 줄 · 칸을 넣거나 지우면 인쇄 영역 · 반복할 제목 · 페이지 나눔도 함께 옮긴다. 되돌리기도 넣기 · 지우기로 오므로 여기서 다시 맞는다
H.on.shifted = (sid, how) => {
  const mz = book().getSheetBySheetId(sid)?.getSheet().getConfig().custom?.mz, p = mz?.page; if (!p) return; const q = { ...p }, k = how.row ? "tr" : "tc", b = how.row ? "rb" : "cb", span = (l) => (how.row ? box(l[0], 0, l[1], 0) : box(0, l[0], 0, l[1]));
  if (p.area) { q.area = p.area.map((a) => moveRange(box(...a), how)).filter(Boolean).map((r) => [r.startRow, r.startColumn, r.endRow, r.endColumn]); if (!q.area.length) delete q.area; }
  if (p[k]) { const r = moveRange(span(p[k]), how); if (r) q[k] = how.row ? [r.startRow, r.endRow] : [r.startColumn, r.endColumn]; else delete q[k]; }
  if (p[b]) q[b] = [...new Set(p[b].map((i) => (i < how.at ? i : how.n > 0 ? i + how.n : Math.max(how.at, i + how.n))))]; mz.page = q;
};

/* ───────── 열기 ───────── */
const A = (e, k) => e?.getAttribute(k), yes = (v) => /^(1|true)$/.test(v || ""), on = (e, k) => yes(A(e, k)), kid = (e, n) => [...(e?.children || [])].find((x) => x.localName === n), num = (e, k, d) => (A(e, k) != null && Number.isFinite(+A(e, k)) ? +A(e, k) : d);
const keyOf = (e, wb) => { const g = (k) => A(e, keyName(wb, k)), pw = A(e, wb ? "workbookPassword" : "password"); return g("HashValue") ? { alg: g("AlgorithmName"), hash: g("HashValue"), salt: g("SaltValue"), spin: +g("SpinCount") || 1e5 } : pw ? { pw } : null; };
const commas = (t) => t.split(/,(?=(?:[^']*'[^']*')*[^']*$)/);
function pageOf(el, pr) {
  const ps = el("pageSetup"), pm = el("pageMargins"), po = el("printOptions"), hf = el("headerFooter"), g = {}, brk = (t) => [...(el(t)?.children || [])].filter((x) => on(x, "man")).map((x) => +A(x, "id"));
  if (pm) { const m = Object.fromEntries([["l", "left"], ["r", "right"], ["t", "top"], ["b", "bottom"], ["h", "header"], ["f", "footer"]].map(([k, q]) => [k, num(pm, q, PAGE.m[k])])); if (JSON.stringify(m) !== JSON.stringify(PAGE.m)) g.m = m; }
  if (ps) { if (A(ps, "orientation") === "landscape") g.o = "l"; if (num(ps, "paperSize", 9) !== 9) g.size = num(ps, "paperSize", 9); if (num(ps, "scale", 100) !== 100) g.scale = num(ps, "scale", 100); if (A(ps, "pageOrder") === "overThenDown") g.order = "over"; if (on(ps, "blackAndWhite")) g.bw = 1; if (on(ps, "useFirstPageNumber")) g.first = num(ps, "firstPageNumber", 1); }
  if (on(kid(pr, "pageSetUpPr"), "fitToPage")) { g.fit = 1; g.fitW = num(ps, "fitToWidth", 1); g.fitH = num(ps, "fitToHeight", 1); } if (po) for (const [k, q] of [["hc", "horizontalCentered"], ["vc", "verticalCentered"], ["hd", "headings"], ["gl", "gridLines"]]) if (on(po, q)) g[k] = 1;
  const h = kid(hf, "oddHeader")?.textContent || "", f = kid(hf, "oddFooter")?.textContent || "", rb = brk("rowBreaks"), cb = brk("colBreaks"); if (h || f) g.hf = { h, f }; if (rb.length) g.rb = rb; if (cb.length) g.cb = cb; return Object.keys(g).length ? g : null;
}
loaders.push(async (ctx) => {
  const { z, wb, wl, book, tags, dom, ref, lost } = ctx, th = wl.byType.theme?.[0], tb = {}, filt = book.resources.find((r) => r.name === "SHEET_FILTER_PLUGIN"), F = filt ? JSON.parse(filt.data) : {}; if (th && z.has(th)) { const t = await z.get(th).text(); if (t.length < 60000 && !/r:(embed|link)=/.test(t)) (book.custom ||= {}).theme = t; }
  for (const s of ctx.sheets) {
    const { sh, xml } = s, a = xml.search(/<(\w+:)?sheetData[\s>/]/), b = xml.search(/<\/(\w+:)?sheetData>/), cut = (t) => t.replace(/^<[^>]*>/, ""), doc = s.doc = dom(a < 0 ? xml : xml.slice(0, a) + cut(xml.slice(b < 0 ? a : b))).documentElement, mz = {}, rd = sh.rowData, cd = sh.columnData, el = (n) => kid(doc, n);
    /* 행 · 열 */
    let n = 0; for (const m of xml.matchAll(/<(?:\w+:)?row(\s[^>]*)>/g)) { const g = (k) => new RegExp(`\\s${k}="([^"]*)"`).exec(m[1])?.[1]; n = +(g("r") || n + 1); const d = rd[n - 1]; if (d?.h != null && !yes(g("customHeight"))) { d.ah = d.h; d.ia = 1; delete d.h; } const o = +g("outlineLevel") || 0, co = yes(g("collapsed")); if (o || co) (rd[n - 1] ||= {}).custom = { ...(o ? { ol: o } : {}), ...(co ? { co: 1 } : {}) }; }
    for (const c of el("cols")?.children || []) { const o = num(c, "outlineLevel", 0), co = on(c, "collapsed"); if (o || co) for (let i = +A(c, "min") - 1; i < Math.min(+A(c, "max"), sh.columnCount + 50); i++) (cd[i] ||= {}).custom = { ...(o ? { ol: o } : {}), ...(co ? { co: 1 } : {}) }; }
    const fp = el("sheetFormatPr"), pt0 = num(fp, "defaultRowHeight", 0); if (pt0 && !on(fp, "customHeight") && Math.round(pt0 * 4 / 3) === sh.defaultRowHeight) mz.dh = { px: sh.defaultRowHeight, pt: pt0 };
    if (on(kid(el("sheetViews"), "sheetView"), "showFormulas")) mz.showf = 1;
    /* 속성 · 보호 · 페이지 */
    const pr = el("sheetPr"), op = kid(pr, "outlinePr"), pt = el("sheetProtection"), pg = pageOf(el, pr), off = (k) => /^(0|false)$/.test(A(op, k) || ""); if (off("summaryBelow") || off("summaryRight")) mz.outline = { ...(off("summaryBelow") ? { below: false } : {}), ...(off("summaryRight") ? { right: false } : {}) };
    if (pt && on(pt, "sheet")) { const al = {}; LOCKS.forEach((k, i) => { const v = A(pt, k), lock = v == null ? i >= 2 && i < 13 : yes(v); if (i < 2 ? lock : !lock) al[k] = i < 2 ? 0 : 1; }); mz.protect = { allow: al, key: keyOf(pt) }; } if (pg) mz.page = pg;
    if (el("extLst") && /sparklineGroup/.test(xml)) lost.add("스파크라인"); if (el("protectedRanges")) lost.add("범위별 편집 허용");
    /* 필터: 걸러진 줄은 「숨긴 줄」이 아니라 「필터로 가려진 줄」로 */
    const seenRows = (r0, r1) => { const l = []; for (let r = r0; r <= r1; r++) if (!rd[r]?.hd) l.push(r); return l; }, unhide = (r0, r1) => { const l = []; for (let r = r0; r <= r1; r++) if (rd[r]?.hd) { l.push(r); delete rd[r].hd; } return l; };
    const crit = (fc, c, r0, r1) => {
      const x = fc.children[0], k = x?.localName; if (k === "filters" && !tags(x, "dateGroupItem").length) { const l = tags(x, "filter").map((v) => A(v, "val")); return { filters: { ...(l.length ? { filters: l } : {}), ...(on(x, "blank") ? { blank: true } : {}) } }; }
      if (k === "customFilters") return { customFilters: { ...(on(x, "and") ? { and: 1 } : {}), customFilters: tags(x, "customFilter").map((v) => ({ ...(A(v, "operator") ? { operator: A(v, "operator") } : {}), val: A(v, "val") })) } }; const rows = seenRows(r0, r1);
      if (k === "colorFilter") { const st = sh.cellData[rows[0]]?.[c]?.s, y = (typeof st === "string" ? book.styles[st] : st) || {}, bg = A(x, "cellColor") !== "0"; return { colorFilters: { [bg ? "cellFillColors" : "cellTextColors"]: [(bg ? y.bg : y.cl)?.rgb || null] } }; } const v = [...new Set(rows.map((r) => disp(book, sh, r, c)))]; return { filters: { filters: v.filter((q) => q !== ""), ...(v.includes("") ? { blank: true } : {}) } };
    }, conds = (e) => [...(e?.children || [])].filter((x) => x.localName === "filterColumn" && x.children.length);
    const fr = F[sh.id]?.ref, cs = conds(el("autoFilter")); if (fr && cs.length) { const e = Math.min(fr.endRow, sh.rowCount - 1); F[sh.id].filterColumns = cs.map((c) => { const i = +A(c, "colId"), o = { colId: i, ...crit(c, fr.startColumn + i, fr.startRow + 1, e) }; if (/^(dynamicFilter|top10)$/.test(c.children[0].localName) || tags(c, "dateGroupItem").length) ((mz.keep ||= {}).f ||= {})[i] = { x: rawXml(c.children[0]), j: sorted(o) }; return o; }); F[sh.id].cachedFilteredOut = unhide(fr.startRow + 1, e); }
    /* 표 */
    for (const p of s.links.byType.table || []) {
      if (!z.has(p)) continue; const t = dom(await z.get(p).text()).documentElement, g = parseRef(A(t, "ref") || ""); if (!g) continue; const si = kid(t, "tableStyleInfo"), head = A(t, "headerRowCount") !== "0", foot = num(t, "totalsRowCount", 0) > 0, ta = kid(t, "autoFilter"), y = (tb[sh.id] ||= { tables: [], tableFilteredOutRows: [] }), r0 = g.startRow + (head ? 1 : 0), r1 = g.endRow - (foot ? 1 : 0), fc = conds(ta), fl = [], id = ctx.uid(), heads = tags(t, "tableColumn").map((c) => String(A(c, "name") || "").replace(/_x000a_/gi, "\n"));
      const vis = fc.length ? Array.from({ length: r1 - r0 + 1 }, (_, i) => !rd[r0 + i]?.hd) : [];
      for (const c of fc) {
        const i = +A(c, "colId"), col = g.startColumn + i, x = c.children[0], m = new Map(), q = condOf(x, tags, vis.map((_, k) => sh.cellData[r0 + k]?.[col]), fc.length === 1 ? vis : vis.map((v) => v || null)); if (q) { fl[i] = q; continue; } for (const r of seenRows(r0, r1)) { const v = valOf(sh.cellData[r]?.[col]); m.set(kindKey(v), v == null ? { type: "blank" } : { type: typeof v, value: v }); } fl[i] = { filterType: "record", mode: "include", values: [...m.values()] };
        if (x.localName !== "filters" || tags(x, "dateGroupItem").length) { if (/^(colorFilter|iconFilter)$/.test(x.localName)) lost.add("표의 색 필터 조건(값 목록으로 바뀌어요)"); else ((mz.keep ||= {})[id] ||= {})[i] = { x: rawXml(x), j: sorted(fl[i]) }; }
      } if (fc.length) y.tableFilteredOutRows.push(...unhide(r0, r1));
      if (!head) mz.thead = { ...mz.thead, [id]: heads }; if (on(si, "showFirstColumn") || on(si, "showLastColumn") || on(si, "showColumnStripes")) lost.add("표의 첫 열 · 마지막 열 · 줄무늬 열 강조"); if (si && A(si, "name") && !/^TableStyle(Light|Medium|Dark)\d+$/.test(A(si, "name"))) lost.add("직접 만든 표 스타일");
      y.tables.push({ id, name: A(t, "displayName") || A(t, "name"), range: g, options: { showHeader: head, showFooter: foot, showAutoFilter: head && !!ta, tableStyleId: joinTheme((si && A(si, "name")) || "", !si || on(si, "showRowStripes")) }, filters: { tableColumnFilterList: Array.from(fl, (v) => v || null) }, columns: heads.map((displayName) => ({ id: ctx.uid(), displayName, dataType: "string", formula: "", showFilterButton: true, meta: {}, style: {} })) });
    }
    /* 문서 안 링크 */
    for (const h of tags(doc, "hyperlink")) { const loc = A(h, "location"); if (!loc || h.getAttribute("r:id")) continue; const to = ref(loc.replace(/^#/, "")), at = parseRef((A(h, "ref") || "").split(":")[0]), o = at && sh.cellData[at.startRow]?.[at.startColumn]; if (!to || !o || o.f) { lost.add("일부 문서 안 링크"); continue; } const t = disp(book, sh, at.startRow, at.startColumn); if (t) { o.p = richDoc([{ text: t, ts: {} }], `#gid=${to.s}&range=${refOf(box(...to.r))}`, ctx.uid()); o.v = t; o.t = 1; } }
    if (Object.keys(mz).length) Object.assign(mzOf(sh), mz);
  }
  if (filt) filt.data = JSON.stringify(F); if (Object.keys(tb).length) book.resources.push({ name: "SHEET_TABLE_PLUGIN", data: JSON.stringify(tb) });
  /* 이름 · 인쇄 영역 */
  const nm = {}, byName = new Map(ctx.sheets.map((s) => [s.sh.name, s.sh])), order = tags(wb, "sheet").map((e) => byName.get(A(e, "name")));
  for (const d of tags(wb, "definedName")) {
    const n = A(d, "name"), li = A(d, "localSheetId"), t = d.textContent.trim(), sh = li == null ? null : order[+li]; if (/^_xlnm\.Print_Area$/i.test(n)) { const l = commas(t).map((x) => ref(x)).filter((r) => r && r.s === sh?.id); if (l.length) (mzOf(sh).page ||= {}).area = l.map((r) => r.r); continue; }
    if (/^_xlnm\.Print_Titles$/i.test(n)) { if (sh) for (const x of commas(t)) { const m = /!\$?(\d+):\$?(\d+)$/.exec(x), c = /!\$?([A-Z]+):\$?([A-Z]+)$/.exec(x), p = (mzOf(sh).page ||= {}); if (m) p.tr = [m[1] - 1, m[2] - 1]; else if (c) { const r = parseRef(`${c[1]}1:${c[2]}1`); p.tc = [r.startColumn, r.endColumn]; } } continue; }
    if (/^_xl/i.test(n) || !t) continue; if (/#REF!|\[\d+\]/.test(t)) { lost.add("깨졌거나 다른 파일을 가리키는 이름"); continue; } const id = ctx.uid(); nm[id] = { id, name: n, formulaOrRefString: /^('[^']+'|[^'(),+*/^&=<>\s-]+)!\$?[A-Z]+\$?\d+(:\$?[A-Z]+\$?\d+)?$/i.test(t) ? t : "=" + strip(t), localSheetId: sh ? sh.id : "AllDefaultWorkbook", ...(A(d, "comment") ? { comment: A(d, "comment") } : {}), ...(on(d, "hidden") ? { hidden: true } : {}) };
  }
  if (Object.keys(nm).length) book.resources.push({ name: "SHEET_DEFINED_NAME_PLUGIN", data: JSON.stringify(nm) });
  const act = order[num(tags(wb, "workbookView")[0], "activeTab", 0)], wp = tags(wb, "workbookProtection")[0]; if (act && !act.hidden) (book.custom ||= {}).tab = act.id; if (wp && on(wp, "lockStructure")) (book.custom ||= {}).protect = { key: keyOf(wp, true) };
});
