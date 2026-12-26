// 파일: 새 문서 · 열기 · 저장. 파일은 이 브라우저 안에서만 다룬다 (서버로 보내지 않는다)
import { save, stem, btn, ask, busy, pickFile, autosave, fileSafe } from "/app/js/office.js";
import { script } from "/app/js/ui.js";
import * as pkg from "/app/js/pkg.js";
import { H, Oops, el, toast, fail, book, sheet, endEdit, field, text, choose as pick, win } from "./hub.js";
import { toSheetData, fromSheetData, unsupported, normalize } from "./xlsx.js";
import { addParts, readParts } from "./xlsx-parts.js";
import { prepare } from "./xlsx-more.js";
import { adopt, refresh } from "./charts.js";

const KEY = "cell", lib = { x: async () => { await script("/cell/exceljs.min.js"); return window.ExcelJS; }, old: async () => { await script("/cell/sheetjs.min.js"); return window.XLSX; } };
export let quiet = true; let status = () => {}, titled = () => {}; H.name = "새 문서";
export const draft = autosave(KEY, () => ({ name: H.name, book: book().save() }), (t) => status(t));
export const onTitle = (name, st) => { titled = name; status = st; };
export const setName = (n) => { H.name = fileSafe(n); titled(H.name); document.title = `${H.name} — MozziCell`; };

/* ───────── 문서 바꾸기 ───────── */
export const blank = () => ({ id: "wb" + Date.now().toString(36), name: "새 문서", appVersion: "1", locale: "koKR", styles: {}, sheetOrder: ["s1"], sheets: { s1: { id: "s1", name: "Sheet1", rowCount: 1000, columnCount: 26, defaultRowHeight: 22, defaultColumnWidth: 72 } }, resources: [], defaultStyle: { ff: "맑은 고딕", fs: 11 } });
export function load(data, n, ch = {}, first) {
  quiet = true; const api = H.api, old = api.getActiveWorkbook(); if (old) api.disposeUnit(old.getId());
  data.id = "wb" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);               // 같은 번호의 문서를 다시 열 때 섞이지 않게
  for (const r of data.resources || []) if (r.name === "SHEET_DRAWING_PLUGIN" && r.data) try { const d = JSON.parse(r.data); for (const s of Object.values(d)) for (const x of Object.values(s.data || {})) x.unitId = data.id; r.data = JSON.stringify(d); } catch { /* 그림 없음 */ }
  for (const s of Object.values(data.sheets)) { s.defaultStyle ??= data.defaultStyle; s.rowHeader ||= { width: 46, hidden: 0 }; s.columnHeader ||= { height: 20, hidden: 0 }; }      // 새로 쓰는 칸의 글꼴 · 머리글 크기
  H.mdw = data.custom?.mdw || 8; data.name = n; api.createWorkbook(data); const tab = data.custom?.tab && book().getSheetBySheetId(data.custom.tab); if (tab) book().setActiveSheet(tab); adopt(ch); refresh().catch(() => {}); setName(n); status("새 문서"); if (!first) draft.clean(); H.on.loaded?.();
  setTimeout(() => { quiet = false; }, 1200);
}
const okToLeave = async () => !draft.dirty || !!(await ask("저장하지 않은 내용이 있어요", "지금 문서를 닫으면 저장하지 않은 내용이 사라져요.", "닫고 계속"));
export async function fresh(t) { if (await okToLeave()) load(t ? t.make() : blank(), t ? t.name : "새 문서"); }
export async function choose() { const f = await pickFile(".xlsx,.xlsm,.xltx,.xls,.xlsb,.ods,.csv,.tsv,.txt"); if (f) openFile(f); }
export async function openFile(f) {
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
        if (!wb.worksheets.length) throw new Oops("표가 들어 있지 않은 파일이에요."); data = toSheetData(wb, stem(f.name), await baseFont(first === null ? u8 : null)); if (first === null && zip) lost.push(...(await readParts(u8, data)));
      }
      load(data, stem(f.name));
      document.querySelector(".note")?.remove();
      const kept = lost.filter((t) => /\(저장은 그대로\)$/.test(t)).map((t) => t.replace(/\(.*\)$/, "")), gone = [...new Set(lost.filter((t) => !/\(저장은 그대로\)$/.test(t)))];      // kept: 화면 모양만 조금 다르고 저장하면 그대로 남는 것
      const locked = Object.values(data.sheets).filter((s) => s.custom?.mz?.protect).map((s) => s.name);
      if (lost.length || locked.length) { const n = el("div", { class: "note", role: "status" }, el("span", {}, [locked.length && `보호된 시트예요(${locked.slice(0, 3).join(", ")}${locked.length > 3 ? ` 외 ${locked.length - 3}개` : ""}). 잠긴 칸은 고칠 수 없어요. 고치려면 검토 탭의 「시트 보호」를 눌러 풀어 주세요.`, gone.length && `새로 저장한 파일에 들어가지 않는 것이 있어요: ${gone.join(", ")}. 원본 파일은 지우지 말고 그대로 두세요.`, kept.length && `화면에서 조금 다르게 보일 수 있어요: ${kept.join(", ")}. 저장하면 원래대로 남아요.`].filter(Boolean).join(" ")), btn("확인", () => n.remove(), "ln")); document.getElementById("rib").after(n); } else if (note) toast(note);
    });
  } catch (e) { fail(e, "파일을 열지 못했어요."); }
}
// 파일의 기본 글꼴. 글꼴을 따로 정하지 않은 칸과 열 너비의 기준이다
async function baseFont(u8) {
  const o = { ff: "맑은 고딕", fs: 11 }; if (!u8) return o;
  try {
    const x = await (await pkg.unpack(u8)).get("xl/styles.xml").text(), id = +(/<(?:\w+:)?cellStyleXfs[\s\S]*?<(?:\w+:)?xf\s[^>]*fontId="(\d+)"/.exec(x)?.[1] || 0), l = [.../<(?:\w+:)?fonts\b[\s\S]*?<\/(?:\w+:)?fonts>/.exec(x)[0].matchAll(/<(?:\w+:)?font>([\s\S]*?)<\/(?:\w+:)?font>/g)];
    const g = (k) => new RegExp(`<(?:\\w+:)?${k}\\b[^>]*\\bval="([^"]+)"`).exec(l[id]?.[1] || "")?.[1]; return { ff: g("name") || o.ff, fs: +g("sz") || o.fs };
  } catch { return o; }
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
    (s.cellData[i] ||= {})[c] = o; if (i < 200) { const w = Math.min(320, Math.max(72, [...v].reduce((a, x) => a + (x.charCodeAt(0) > 0x2e80 ? 14 : 8), 16))); if (w > (s.columnData[c]?.w || 72)) s.columnData[c] = { w }; } }));
  b.name = n; return b;
}


/* ───────── 저장 ───────── */
export async function saveXlsx() {
  try {
    await endEdit(); await refresh();
    await busy("저장하는 중이에요…", async () => {
      const X = await lib.x(), wb = new X.Workbook(), w = book(), data = prepare(w.save()), cache = {}; data.custom = { ...data.custom, tab: w.getActiveSheet().getSheetId() }; wb.creator = "MozziCell"; wb.created = new Date();
      const lost = fromSheetData(data, wb, (sid, r, c) => { cache[sid] ??= (() => { const s = w.getSheetBySheetId(sid), g = s?.getDataRange(); return g ? { r: g.getRow(), c: g.getColumn(), f: g.getFormulas() } : { r: 0, c: 0, f: [] }; })(); const q = cache[sid]; return q.f[r - q.r]?.[c - q.c] || null; });
      const done = await addParts(new Uint8Array(await wb.xlsx.writeBuffer()), data); lost.push(...done.lost);
      save(new Blob([done.u8], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), H.name + ".xlsx");
      draft.clean(); status("저장됨"); toast(lost.length ? `저장했어요. 파일에 담지 못한 것: ${lost.join(", ")}` : `${H.name}.xlsx 로 저장했어요.`, false);
    });
  } catch (e) { fail(e, "저장하지 못했어요. 다시 시도해 주세요."); }
}
const used = (s) => { const g = s.getDataRange(); return s.getRange(0, 0, g.getLastRow() + 1, g.getLastColumn() + 1); };
export async function saveCsv() {
  try { await endEdit(); const rows = used(sheet()).getDisplayValues(); save(new Blob(["\ufeff" + rows.map((r) => r.map((v) => (/[",\n\r]/.test(v ?? "") ? `"${String(v).replace(/"/g, '""')}"` : v ?? "")).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `${H.name}.csv`); toast("지금 보고 있는 시트만 저장했어요. 색 · 수식 · 다른 시트는 표 파일로 저장해야 남아요."); } catch (e) { fail(e, "저장하지 못했어요."); }
}
export async function saveAs() {
  let n = H.name, k = "x"; if (await win("다른 이름으로 저장", el("div", {}, field("파일 이름", text(n, (v) => { n = v; }, { autofocus: true })), field("파일 형식", pick([["x", "표 파일 (.xlsx)"], ["c", "지금 시트를 글자 파일로 (.csv)"]], k, (v) => { k = v; }))), [["저장", true, "main"], ["취소", null]])) { setName(n); await (k === "x" ? saveXlsx() : saveCsv()); }
}
