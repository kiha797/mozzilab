// MozziCell 화면: 위쪽 막대, 열기 · 저장, 인쇄, 차트. 파일은 이 브라우저 안에서만 다룬다.
import { el, Oops, save, stem, btn, toast, fail, menu, dialog, ask, busy, pickFile, onDrop, autosave, offerDraft, fileSafe, printHtml } from "/app/js/office.js";
import { script } from "/app/js/ui.js";
import * as F from "/app/js/fonts.js";
import { chartSvg, svgToPng, fromTable, TYPES } from "/app/js/chart.js";
import { toSheetData, fromSheetData, unsupported, normalize, colName, parseRef, refOf } from "./xlsx.js";
import * as pkg from "/app/js/pkg.js";
import { TEMPLATES } from "./templates.js";

const KEY = "cell", CW = 560, CH = 340, bar = document.getElementById("bar"), host = document.getElementById("sheet");
const lib = { x: async () => { await script("/cell/exceljs.min.js"); return window.ExcelJS; }, old: async () => { await script("/cell/sheetjs.min.js"); return window.XLSX; } };
const fontList = () => F.names().map((n) => ({ value: n, label: F.find(n)?.label || n, category: "sans-serif" }));      // 기본 글꼴 + 내 PC 글꼴
let api, name = "새 문서", charts = {}, quiet = true, lossy = [];

const title = el("input", { class: "nm", "aria-label": "파일 이름", value: name, maxlength: 80, spellcheck: "false", onchange: () => { setName(title.value); draft.touch(); }, onkeydown: (e) => { if (e.key === "Enter") title.blur(); } });
const status = el("span", { class: "st", role: "status" });
const draft = autosave(KEY, () => ({ name, charts, book: book().save() }), (t) => { status.textContent = t; });
const book = () => api.getActiveWorkbook();
const setName = (n) => { name = fileSafe(n); title.value = name; document.title = `${name} — MozziCell`; };
bar.append(
  btn("새 문서", (e) => menu(e.currentTarget, [["빈 문서", () => fresh()], null, ...TEMPLATES.map((t) => [t.name, () => fresh(t)])])),
  btn("열기", () => choose()), title, status,
  btn("차트", (e) => menu(e.currentTarget, [["차트 넣기", () => addChart(), "칸을 고른 뒤"], ["차트 새로 고침", () => refresh(true)]]), "ln"),
  btn("인쇄 · PDF", () => print().catch(fail), "ln"),
  btn("저장", (e) => menu(e.currentTarget, [["표 파일로 저장", () => saveXlsx(), ".xlsx"], ["지금 시트를 글자 파일로", () => saveCsv(), ".csv"], ["인쇄 · PDF 로 저장", () => print().catch(fail), "Ctrl+P"]]), "main"),
);
addEventListener("keydown", (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return; const k = e.key.toLowerCase(), f = { s: saveXlsx, o: choose, p: () => print().catch(fail) }[k];
  if (f && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); if (!document.querySelector("dialog[open]")) f(); }
}, true);
onDrop(document.body, (l) => l[0] && openFile(l[0]));

/* ───────── 문서 바꾸기 ───────── */
const blank = () => ({ id: "wb" + Date.now().toString(36), name: "새 문서", appVersion: "1", locale: "koKR", styles: {}, sheetOrder: ["s1"], sheets: { s1: { id: "s1", name: "시트1", rowCount: 1000, columnCount: 26, defaultRowHeight: 22, defaultColumnWidth: 80 } }, resources: [], defaultStyle: { ff: "맑은 고딕", fs: 11 } });
function load(data, n, ch = {}, first) {
  quiet = true; const old = api.getActiveWorkbook(); if (old) api.disposeUnit(old.getId());
  data.id = "wb" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);               // 같은 번호의 문서를 다시 열 때 섞이지 않게
  for (const r of data.resources || []) if (r.name === "SHEET_DRAWING_PLUGIN" && r.data) try { const d = JSON.parse(r.data); for (const s of Object.values(d)) for (const x of Object.values(s.data || {})) x.unitId = data.id; r.data = JSON.stringify(d); } catch { /* 그림 없음 */ }
  for (const s of Object.values(data.sheets)) s.defaultStyle ??= data.defaultStyle;                  // 새로 쓰는 칸의 글꼴
  data.name = n; api.createWorkbook(data); charts = ch; lossy = []; setName(n); status.textContent = ""; if (!first) draft.clean();
  setTimeout(() => { quiet = false; }, 1200);
}
const okToLeave = async () => !draft.dirty || !!(await ask("저장하지 않은 내용이 있어요", "지금 문서를 닫으면 저장하지 않은 내용이 사라져요.", "닫고 계속"));
async function fresh(t) { if (await okToLeave()) load(t ? t.make() : blank(), t ? t.name : "새 문서"); }
async function choose() { const f = await pickFile(".xlsx,.xlsm,.xltx,.xls,.xlsb,.ods,.csv,.tsv,.txt"); if (f) openFile(f); }


async function openFile(f) {
  try {
    if (!(await okToLeave())) return;
    await busy("파일을 여는 중이에요…", async () => {
      const u8 = new Uint8Array(await f.arrayBuffer()); if (!u8.length) throw new Oops("빈 파일이에요.");
      const zip = u8[0] === 0x50 && u8[1] === 0x4b, old = u8[0] === 0xd0 && u8[1] === 0xcf, text = !zip && !old && /\.(csv|tsv|txt)$/i.test(f.name); let data, lost = [], note = "";
      if (text) data = csvBook(decode(u8), stem(f.name));
      else {
        const X = await lib.x(); let wb = new X.Workbook(), first = null; const names = zip ? await pkg.unpack(u8).then((z) => [...z.keys()], () => []) : [];
        if (names.some((n) => /^xl\/workbook\.xml$/.test(n))) { try { await wb.xlsx.load(await normalize(u8, pkg)); lost = unsupported(names); } catch (e) { first = e; console.warn("다른 방법으로 다시 엽니다", e); } } else first = 1;
        if (first) {
          const O = await lib.old(); let b; try { b = O.read(u8, { type: "array", cellStyles: true, cellNF: true, cellDates: false }); } catch (e) { throw new Oops(/password|encrypt/i.test(e.message) ? "암호가 걸린 파일이에요. 암호를 푼 뒤 다시 열어 주세요." : "표 파일로 읽을 수 없어요. 파일이 손상됐거나 지원하지 않는 형식이에요."); }
          wb = new X.Workbook(); await wb.xlsx.load(O.write(b, { type: "array", bookType: "xlsx", cellStyles: true })); note = "내용과 수식을 불러왔어요. 이 형식은 글꼴 · 색 같은 꾸밈이 일부 빠질 수 있어요.";
        }
        if (!wb.worksheets.length) throw new Oops("표가 들어 있지 않은 파일이에요."); data = toSheetData(wb, stem(f.name));
      }
      load(data, stem(f.name)); lossy = lost;
      document.querySelector(".note")?.remove();
      if (lost.length) { const n = el("div", { class: "note", role: "status" }, el("span", {}, `여기서 보이지 않고, 새로 저장한 파일에도 들어가지 않는 것이 있어요: ${lost.join(", ")}. 원본 파일은 지우지 말고 그대로 두세요.`), btn("확인", () => n.remove(), "ln")); bar.after(n); } else if (note) toast(note);
    });
  } catch (e) { fail(e, "파일을 열지 못했어요."); }
}
const decode = (u8) => { if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder("utf-16le").decode(u8); try { return new TextDecoder("utf-8", { fatal: true }).decode(u8); } catch { return new TextDecoder("euc-kr").decode(u8); } };
function csvBook(t, n) {
  const line = t.slice(0, 5000).split(/\r?\n/)[0], sep = [",", "\t", ";"].map((s) => [line.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1], rows = [[""]]; let q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i], r = rows.at(-1); if (q) { if (c === '"') { if (t[i + 1] === '"') { r[r.length - 1] += '"'; i++; } else q = false; } else r[r.length - 1] += c; } else if (c === '"' && r.at(-1) === "") q = true; else if (c === sep) r.push(""); else if (c === "\n") rows.push([""]); else if (c !== "\r") r[r.length - 1] += c; }
  const b = blank(), s = b.sheets.s1, W = Math.max(...rows.map((r) => r.length)); s.cellData = {}; s.columnData = {}; s.rowCount = Math.max(1000, rows.length + 100); s.columnCount = Math.max(26, W + 5);
  b.styles = { n: { n: { pattern: "#,##0" } }, d: { n: { pattern: "yyyy-mm-dd" } }, nd: { n: { pattern: "#,##0.00" } } };
  // 앞자리가 0인 번호(전화 · 우편번호)와 긴 번호는 글자로 둔다
  rows.forEach((r, i) => r.forEach((v, c) => { if (v === "") return; const z = v.trim(), o = {}; let m;
    if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(z)) { o.v = +z; o.t = 2; } else if (/^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(z)) { o.v = +z.replace(/,/g, ""); o.t = 2; o.s = z.includes(".") ? "nd" : "n"; }
    else if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(z)) && +m[2] <= 12 && +m[3] <= 31) { o.v = Date.UTC(+m[1], m[2] - 1, +m[3]) / 86400000 + 25569; o.t = 2; o.s = "d"; } else { o.v = v; o.t = 1; }
    (s.cellData[i] ||= {})[c] = o; if (i < 200) { const w = Math.min(320, Math.max(80, [...v].reduce((a, x) => a + (x.charCodeAt(0) > 0x2e80 ? 14 : 8), 16))); if (w > (s.columnData[c]?.w || 80)) s.columnData[c] = { w }; } }));
  b.name = n; return b;
}

/* ───────── 저장 ───────── */
const endEdit = async () => { document.activeElement?.blur?.(); await api.getActiveWorkbook().endEditingAsync?.(true).catch?.(() => {}); };
async function saveXlsx() {
  try {
    await endEdit(); await refresh();
    await busy("저장하는 중이에요…", async () => {
      const X = await lib.x(), wb = new X.Workbook(), w = book(), data = w.save(), cache = {}; wb.creator = "MozziCell"; wb.created = new Date();
      const lost = fromSheetData(data, wb, (sid, r, c) => { cache[sid] ??= (() => { const s = w.getSheetBySheetId(sid), g = s?.getDataRange(); return g ? { r: g.getRow(), c: g.getColumn(), f: g.getFormulas() } : { r: 0, c: 0, f: [] }; })(); const q = cache[sid]; return q.f[r - q.r]?.[c - q.c] || null; });
      save(new Blob([await wb.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name + ".xlsx");
      draft.clean(); status.textContent = "저장했어요"; toast(lost.length ? `저장했어요. 파일에 담지 못한 것: ${lost.join(", ")}` : `${name}.xlsx 로 저장했어요.`, false);
    });
  } catch (e) { fail(e, "저장하지 못했어요. 다시 시도해 주세요."); }
}
const used = (s) => { const g = s.getDataRange(); return s.getRange(0, 0, g.getLastRow() + 1, g.getLastColumn() + 1); };
async function saveCsv() {
  try { await endEdit(); const rows = used(book().getActiveSheet()).getDisplayValues(); save(new Blob(["\ufeff" + rows.map((r) => r.map((v) => (/[",\n\r]/.test(v ?? "") ? `"${String(v).replace(/"/g, '""')}"` : v ?? "")).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `${name}.csv`); toast("지금 보고 있는 시트만 저장했어요. 색 · 수식 · 다른 시트는 표 파일로 저장해야 남아요."); } catch (e) { fail(e, "저장하지 못했어요."); }
}

/* ───────── 인쇄 ───────── */
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
async function print() {
  await endEdit(); await refresh(); const w = book(), s = w.getActiveSheet(), data = w.save(), sh = data.sheets[s.getSheetId()], g = used(s), rows = g.getDisplayValues(), sty = (x) => (typeof x === "string" ? data.styles[x] : x) || {}, base = sty(data.defaultStyle);
  let R = 0, C = 0; const cell = (r, c) => sh.cellData?.[r]?.[c], drawn = (o) => { const z = sty(o?.s); return z.bd || z.bg; };
  rows.forEach((r, i) => r.forEach((v, c) => { if ((v !== "" && v != null) || drawn(cell(i, c))) { R = Math.max(R, i + 1); C = Math.max(C, c + 1); } }));
  const pics = Object.values(JSON.parse((data.resources || []).find((r) => r.name === "SHEET_DRAWING_PLUGIN")?.data || "{}")[sh.id]?.data || {}).filter((d) => d.source).map((d) => ({ ...d, sheetTransform: d.sheetTransform || d.axisAlignSheetTransform })); for (const d of pics) { R = Math.max(R, d.sheetTransform.to.row + 1); C = Math.max(C, d.sheetTransform.to.column + 1); }
  if (!R) throw new Oops("인쇄할 내용이 없어요."); if (R * C > 200000) throw new Oops("표가 너무 커서 한 번에 인쇄할 수 없어요. 필요한 부분만 새 시트에 옮겨 주세요.");
  const core = s.getSheet?.(), live = (r, c) => { try { const z = core?.getCell(r, c)?.s; return z && typeof z === "object" ? z : null; } catch { return null; } };   // 조건부 서식까지 들어간 실제 모양
  const extra = {}, cw = (c) => (sh.columnData?.[c]?.hd ? 0 : (sh.columnData?.[c]?.w ?? sh.defaultColumnWidth ?? 80) + (extra[c] || 0)), rh = (r) => (sh.rowData?.[r]?.hd ? 0 : (sh.rowData?.[r]?.ia === 1 ? sh.rowData[r].ah : sh.rowData?.[r]?.h ?? sh.rowData?.[r]?.ah) ?? sh.defaultRowHeight ?? 22);
  const top = new Map(), skip = new Set(); for (const m of sh.mergeData || []) { top.set(m.startRow + "," + m.startColumn, m); for (let r = m.startRow; r <= Math.min(m.endRow, R); r++) for (let c = m.startColumn; c <= Math.min(m.endColumn, C); c++) if (r !== m.startRow || c !== m.startColumn) skip.add(r + "," + c); }
  const BS = [0, "0.7px solid", "0.5px solid", "0.7px dotted", "0.7px dashed", "0.7px dashed", "0.7px dashed", "2.5px double", "1.5px solid", "1.5px dashed", "1.5px dashed", "1.5px dashed", "1.5px dashed", "2.2px solid"], line = (b) => (b?.s ? `${BS[b.s] || BS[1]} ${b.cl?.rgb || "#000"}` : null);
  const css = (o, m, num, lv) => { const z = { ...base, ...sty(o?.s), ...lv }, bd = { ...z.bd }; if (m) { const e = sty(cell(m.endRow, m.endColumn)?.s).bd; bd.r = e?.r || bd.r; bd.b = e?.b || bd.b; } const a = []; if (z.bg?.rgb) a.push(`background:${z.bg.rgb}`); if (z.cl?.rgb) a.push(`color:${z.cl.rgb}`); if (z.bl) a.push("font-weight:700"); if (z.it) a.push("font-style:italic"); const td = [z.ul?.s && "underline", z.st?.s && "line-through"].filter(Boolean); if (td.length) a.push("text-decoration:" + td.join(" ")); if (z.ff && z.ff !== base.ff) a.push(`font-family:'${String(z.ff).replace(/['"<>]/g, "")}'`); if (z.fs && z.fs !== base.fs) a.push(`font-size:${z.fs}pt`);
    a.push("text-align:" + (["", "left", "center", "right", "justify"][z.ht] || (num ? "right" : "left"))); if (z.vt) a.push("vertical-align:" + ["", "top", "middle", "bottom"][z.vt]); a.push(z.tb === 3 ? "white-space:pre-wrap;word-break:break-all" : "white-space:pre"); for (const [k, n] of [["t", "top"], ["r", "right"], ["b", "bottom"], ["l", "left"]]) { const q = line(bd[k]); if (q) a.push(`border-${n}:${q}`); } return a.join(";"); };
  // 숫자가 칸보다 길면 인쇄할 때만 그 칸을 넓힌다 (겹치거나 #### 로 나오지 않게)
  const pen = document.createElement("canvas").getContext("2d"); for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const o = cell(r, c); if (o?.t !== 2 || !cw(c) || top.has(r + "," + c)) continue; const z = { ...base, ...sty(o.s) }; pen.font = `${z.bl ? 700 : 400} ${(z.fs || 11) * 4 / 3}px '${z.ff || "맑은 고딕"}','Malgun Gothic',sans-serif`; const need = pen.measureText(rows[r]?.[c] ?? "").width + 12 - cw(c); if (need > 0) extra[c] = (extra[c] || 0) + Math.ceil(need); }
  let h = "", W = 0; for (let c = 0; c < C; c++) W += cw(c);
  for (let r = 0; r < R; r++) { if (!rh(r)) continue; h += `<tr style="height:${rh(r)}px">`; for (let c = 0; c < C; c++) { if (!cw(c) || skip.has(r + "," + c)) continue; const o = cell(r, c), m = top.get(r + "," + c), v = rows[r]?.[c] ?? ""; h += `<td${m ? ` colspan="${Array.from({ length: Math.min(m.endColumn, C - 1) - m.startColumn + 1 }, (_, i) => cw(m.startColumn + i)).filter(Boolean).length}" rowspan="${Array.from({ length: Math.min(m.endRow, R - 1) - m.startRow + 1 }, (_, i) => rh(m.startRow + i)).filter(Boolean).length}"` : ""} style="${css(o, m, o?.t === 2, live(r, c))}">${esc(v)}</td>`; } h += "</tr>"; }
  const sx = (n, f) => { let t = 0; for (let i = 0; i < n; i++) t += f(i); return t; }, img = pics.map((d) => { const a = d.sheetTransform.from; return `<img src="${esc(d.source)}" style="left:${sx(a.column, cw) + a.columnOffset}px;top:${sx(a.row, rh) + a.rowOffset}px;width:${d.transform.width}px;height:${d.transform.height}px">`; }).join("");
  const wide = W > 760, room = wide ? 1040 : 710, z = Math.min(1, room / W);
  await printHtml(await F.css(h + base.ff) + `@page{size:A4 ${wide ? "landscape" : "portrait"};margin:10mm}*{box-sizing:border-box}body{margin:0;font:${base.fs || 11}pt '${String(base.ff || "맑은 고딕").replace(/['"<>]/g, "")}','Malgun Gothic',sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.p{position:relative;width:${W}px;zoom:${z.toFixed(3)}}table{border-collapse:collapse;table-layout:fixed;width:${W}px}td{padding:1px 4px;overflow:visible;line-height:1.25;vertical-align:bottom}tr{break-inside:avoid}img{position:absolute}`, `<div class="p"><table><colgroup>${Array.from({ length: C }, (_, c) => (cw(c) ? `<col style="width:${cw(c)}px">` : "")).join("")}</colgroup>${h}</table>${img}</div>`, name);
}

/* ───────── 차트 ───────── */
const values = (sid, ref) => { const s = book().getSheetBySheetId(sid), r = parseRef(ref); return s && r ? s.getRange(r.startRow, r.startColumn, r.endRow - r.startRow + 1, r.endColumn - r.startColumn + 1).getRawValues?.() ?? s.getRange(r.startRow, r.startColumn, r.endRow - r.startRow + 1, r.endColumn - r.startColumn + 1).getValues() : null; };
const shown = (sid, ref) => { const s = book().getSheetBySheetId(sid), r = parseRef(ref), g = s.getRange(r.startRow, r.startColumn, r.endRow - r.startRow + 1, r.endColumn - r.startColumn + 1); return g.getDisplayValues(); };
// 이름은 화면에 보이는 글(날짜 등), 값은 숫자 그대로
const tableOf = (c) => { const v = values(c.sheet, c.ref), d = v && shown(c.sheet, c.ref); if (!v) return null; const head = v.length > 1 && v[0].some((x, i) => i && x !== null && x !== "" && !Number.isFinite(+x)); return fromTable(v.map((r, i) => r.map((x, k) => ((i === 0 && head) || (k === 0 && r.length > 1 && d[i][k] !== String(x))) && d[i][k] !== "" && d[i][k] != null ? d[i][k] : x))); };
const draw = (c) => chartSvg({ type: c.type, title: c.title, values: c.values, ...tableOf(c), w: CW, h: CH });
async function addChart() {
  try {
    const w = book(), s = w.getActiveSheet(), g = s.getActiveRange(); let r = g?.getRange?.() || null; if (!r || (r.startRow === r.endRow && r.startColumn === r.endColumn)) { const u = s.getDataRange().getRange(); r = u; }
    const lim = used(s).getRange(), c = { sheet: s.getSheetId(), ref: refOf({ ...r, endRow: Math.min(r.endRow, lim.endRow), endColumn: Math.min(r.endColumn, lim.endColumn) }), type: "column", title: "", values: false };
    if (!tableOf(c)?.series.length) throw new Oops("차트로 만들 숫자가 없어요. 이름과 숫자가 있는 칸들을 먼저 골라 주세요.");
    const view = el("div", { class: "cprev" }), re = () => { try { view.innerHTML = draw(c); } catch { view.textContent = "이 범위로는 그릴 수 없어요."; } };
    const sel = el("select", { class: "in", onchange: () => { c.type = sel.value; re(); } }, TYPES.map(([v, t]) => el("option", { value: v }, t))), ti = el("input", { class: "in", placeholder: "예: 월별 매출", oninput: () => { c.title = ti.value; re(); } }), rf = el("input", { class: "in", value: c.ref, onchange: () => { const p = parseRef(rf.value.toUpperCase().trim()); if (p) { c.ref = refOf(p); re(); } rf.value = c.ref; } }), ck = el("input", { type: "checkbox", onchange: () => { c.values = ck.checked; re(); } }); re();
    if (!(await dialog("차트 넣기", el("div", {}, view, el("div", { class: "frm" }, el("label", {}, "모양", sel), el("label", {}, "값이 있는 칸", rf), el("label", { class: "w" }, "제목", ti), el("label", { class: "w chk" }, ck, "값도 함께 표시"))), [["취소", null], ["넣기", true, "main"]]))) return;
    const src = await svgToPng(draw(c), CW, CH), p = parseRef(c.ref), im = await s.newOverGridImage().setSource(src, api.Enum.ImageSourceType.BASE64).setColumn(Math.min(p.endColumn + 1, 60)).setRow(p.startRow).setColumnOffset(12).setRowOffset(6).setWidth(CW).setHeight(CH).buildAsync();
    s.insertImages([im]); charts[im.drawingId] = { ...c, src: hash(src) }; draft.touch(); toast("차트를 넣었어요. 표의 숫자를 바꾸면 차트도 따라 바뀌어요.");
  } catch (e) { fail(e, "차트를 넣지 못했어요."); }
}
const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i += 7) h = (h * 31 + s.charCodeAt(i)) | 0; return h + ":" + s.length; };
// 숫자가 바뀐 차트만 다시 그린다. 되돌리기 목록에는 남기지 않는다(되돌리기는 숫자에만)
async function refresh(tell) {
  let n = 0; const w = book(), uid = w.getId();
  for (const [id, c] of Object.entries(charts)) try {
    const s = w.getSheetBySheetId(c.sheet), im = s?.getImageById?.(id); if (!im) continue; if (!tableOf(c)?.series.length) continue;
    const src = await svgToPng(draw(c), CW, CH), h = hash(src); if (h === c.src) continue; const old = im.toBuilder().getSource?.() ?? im.getImage?.()?.source; c.src = h; n++;
    api.syncExecuteCommand("sheet.mutation.set-drawing-apply", { unitId: uid, subUnitId: c.sheet, type: 2, op: [uid, c.sheet, "data", id, "source", { r: old ?? true, i: src }], objects: [{ unitId: uid, subUnitId: c.sheet, drawingId: id }] });
  } catch (e) { console.warn("차트 새로 고침", e); }
  if (tell) toast(Object.keys(charts).length ? (n ? `차트 ${n}개를 새로 그렸어요.` : "이미 최신 값이에요.") : "넣은 차트가 없어요."); return n;
}

/* ───────── 시작 ───────── */
try {
  const E = await import("./engine.js"); host.replaceChildren(el("div"));
  api = E.start(host.firstChild, { ribbonType: "classic", customFontFamily: { override: true, list: fontList() } });
  load(blank(), "새 문서", {}, true); let t = 0; const skip = /^sheet\.mutation\.(set-worksheet-row-auto-height|set-tab)|formula|-calculation/;
  api.addEvent(api.Event.CommandExecuted, (e) => { if (quiet || e.type !== 2 || !e.id.startsWith("sheet") && !e.id.startsWith("data-validation") || skip.test(e.id) || e.options?.onlyLocal && !e.id.includes("range-values")) return; draft.touch(); if (Object.keys(charts).length && /range-values|remove-|insert-|move-/.test(e.id)) { clearTimeout(t); t = setTimeout(refresh, 500); } });
  api.addEvent(api.Event.CommandExecuted, (e) => { if (!quiet && e.type === 2 && /formula.*result|set-array-formula/.test(e.id) && Object.keys(charts).length) { clearTimeout(t); t = setTimeout(refresh, 500); } });
  const have = new Set(F.names()); F.onChange(() => { const l = fontList().filter((f) => !have.has(f.value)); for (const f of l) have.add(f.value); if (l.length) api.addFonts(l); });
  document.fonts.addEventListener("loadingdone", () => { try { book().getActiveSheet().refreshCanvas(); } catch { /* 아직 표가 없음 */ } });
  window.mozzi = { api, load, charts: () => charts };
  offerDraft(KEY, bar, (d) => { load(d.book, d.name, d.charts); setTimeout(() => draft.touch(), 1300); });
} catch (e) { console.error(e); host.replaceChildren(el("p", { class: "wait" }, "표 프로그램을 불러오지 못했어요. 새로고침해 주세요.")); }
