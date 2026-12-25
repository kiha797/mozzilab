// 표 파일의 나머지 부분: 읽고 쓰는 부품(ExcelJS)이 모르는 것을 압축 묶음에 직접 넣고 꺼낸다 (차트 · 도형 · 피벗 · 스파크라인 …)
import * as pkg from "/app/js/pkg.js";
import { themeColors, parseRef } from "./xlsx.js";
import { readDrawing, writeDrawing, rels } from "./xlsx-draw.js";
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
// 시트 문서 안의 정해진 순서 자리에 넣기 (순서가 틀리면 다른 프로그램이 파일을 고치겠다고 묻는다)
const ORDER = "sheetPr dimension sheetViews sheetFormatPr cols sheetData sheetCalcPr sheetProtection protectedRanges scenarios autoFilter sortState dataConsolidate customSheetViews mergeCells phoneticPr conditionalFormatting dataValidations hyperlinks printOptions pageMargins pageSetup headerFooter rowBreaks colBreaks customProperties cellWatches ignoredErrors smartTags drawing legacyDrawing legacyDrawingHF drawingHF picture oleObjects controls webPublishItems tableParts extLst".split(" ");
export function insertEl(xml, tag, content) {
  const from = tag === "sheetPr" || ORDER.indexOf(tag) < 5 ? xml.indexOf(">", xml.indexOf("<worksheet")) + 1 : Math.max(xml.indexOf("</sheetData>"), xml.search(/<sheetData\s*\/>/)); let at = -1;
  for (const t of ORDER.slice(ORDER.indexOf(tag) + 1)) { const m = new RegExp(`<${t}[\\s>/]`).exec(xml.slice(from)); if (m) { at = from + m.index; break; } } if (at < 0) at = xml.lastIndexOf("</worksheet>"); return xml.slice(0, at) + content + xml.slice(at);
}
export const dropEl = (xml, tag) => xml.replace(new RegExp(`<${tag}(\\s[^>]*)?(/>|>[\\s\\S]*?</${tag}>)`), "");

/* ───────── 저장 ───────── */
// steps = [async (ctx) => {}] : 다른 기능(피벗 · 스파크라인 …)이 자기 부분을 넣는다
export const savers = [], loaders = [];
export async function addParts(u8, book) {
  const z = await pkg.unpack(u8), files = new Map(), lost = []; for (const [k, f] of z) files.set(k, await f.get());
  const text = (p) => { const v = files.get(p); return v == null ? null : typeof v === "string" ? v : new TextDecoder().decode(v); }, types = [], exts = new Set(), num = {}; const next = (k) => (num[k] = (num[k] || 0) + 1);
  const add = (p, v, type, ext) => { files.set(p, v); if (type) types.push([p, type]); if (ext) exts.add(ext); };
  const relate = (part, type, target) => { const r = pkg.relsOf(part), old = text(r) || rels([]), id = "rIdM" + next("rel"); files.set(r, old.replace("</Relationships>", rels([[id, type, target]]).replace(/^[\s\S]*?<Relationships[^>]*>/, ""))); return id; };
  const sheets = book.sheetOrder.map((sid, i) => ({ sid, sh: book.sheets[sid], path: `xl/worksheets/sheet${i + 1}.xml`, i })), res = Object.fromEntries((book.resources || []).map((r) => { try { return [r.name, JSON.parse(r.data || "{}")]; } catch { return [r.name, {}]; } }));
  const ctx = { book, res, sheets, text, set: (p, v) => files.set(p, v), add, next, relate, lost, insertEl, dropEl, rels };
  for (const s of sheets) { const d = res.SHEET_DRAWING_PLUGIN?.[s.sid], list = (d?.order || Object.keys(d?.data || {})).map((k) => d.data[k]).filter((x) => x && x.transform); if (!list.length) continue; const r = writeDrawing(list, s.sh, s.i + 1, { add, next }); lost.push(...r.lost); if (r.path) files.set(s.path, insertEl(text(s.path), "drawing", `<drawing r:id="${relate(s.path, "drawing", "../" + r.path.slice(3))}"/>`)); }
  for (const f of savers) await f(ctx);
  let ct = text("[Content_Types].xml"); for (const e of exts) if (!new RegExp(`Extension="${e}"`, "i").test(ct)) ct = ct.replace(/<Override|<\/Types>/, (m) => `<Default Extension="${e}" ContentType="image/${e}"/>${m}`); ct = ct.replace("</Types>", types.map(([p, t]) => `<Override PartName="/${p}" ContentType="${t}"/>`).join("") + "</Types>"); files.set("[Content_Types].xml", ct);
  return { u8: await pkg.pack(files), lost: [...new Set(lost)] };
}

/* ───────── 열기 ───────── */
const dom = (x) => new DOMParser().parseFromString(x.replace(/^\uFEFF/, ""), "application/xml"), tags = (d, n) => [...d.getElementsByTagNameNS("*", n)];
export async function linksOf(z, p) { const r = z.get(pkg.relsOf(p)), o = {}, t = {}; if (r) for (const e of tags(dom(await r.text()), "Relationship")) { if (e.getAttribute("TargetMode") === "External") continue; const to = pkg.resolve(p, e.getAttribute("Target")); o[e.getAttribute("Id")] = to; (t[e.getAttribute("Type").split("/").pop()] ||= []).push(to); } return { byId: o, byType: t }; }
let seq = 0; const uid = () => "d" + Date.now().toString(36) + (seq++).toString(36);
// 원래 파일에서 그림 층 · 피벗 등을 읽어 book 에 채운다. 담지 못한 것의 이름을 돌려준다
export async function readParts(u8, book) {
  const z = await pkg.unpack(u8), lost = new Set(), W = "xl/workbook.xml"; if (!z.has(W)) return []; const wb = dom(await z.get(W).text()), wl = await linksOf(z, W), th = wl.byType.theme?.[0], theme = themeColors(th && z.has(th) ? await z.get(th).text() : ""); const bySheet = new Map(Object.values(book.sheets).map((s) => [s.name, s]));
  const ref = (t) => { t = String(t || "").replace(/^=/, "").trim(); const i = t.lastIndexOf("!"); if (i < 0) { const dn = tags(wb, "definedName").find((x) => x.getAttribute("name") === t); return dn ? ref(dn.textContent) : null; } if (/^\(|\[/.test(t)) return null; const s = bySheet.get(t.slice(0, i).replace(/^'|'$/g, "").replace(/''/g, "'")), r = s && parseRef(t.slice(i + 1).toUpperCase()); return r ? { s: s.id, r: [r.startRow, r.startColumn, r.endRow, r.endColumn] } : null; };
  const ctx = { z, wb, wl, theme, book, ref, lost, dom, tags, linksOf, uid, sheets: [] }, draw = {};
  for (const e of tags(wb, "sheet")) { const p = wl.byId[e.getAttribute("r:id")], s = bySheet.get(e.getAttribute("name")); if (!p || !s || !z.has(p)) continue; ctx.sheets.push({ sh: s, path: p, xml: await z.get(p).text(), links: await linksOf(z, p) }); }
  for (const s of ctx.sheets) for (const p of s.links.byType.drawing || []) { if (!z.has(p)) continue; const l = await readDrawing(await z.get(p).text(), { get: (f) => z.get(f), links: (await linksOf(z, p)).byId, sheet: s.sh, sid: s.sh.id, unit: book.id, theme, ref, lost, uid }); if (l.length) draw[s.sh.id] = { data: Object.fromEntries(l.map((d) => [d.drawingId, d])), order: l.map((d) => d.drawingId) }; }
  if (Object.keys(draw).length) book.resources.push({ name: "SHEET_DRAWING_PLUGIN", data: JSON.stringify(draw) }); for (const f of loaders) try { await f(ctx); } catch (e) { console.warn("파일의 일부를 읽지 못함", e); } return [...lost];
}
