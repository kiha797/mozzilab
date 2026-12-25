// 차트: 칸의 숫자를 따라가는 그림. 정의(def)는 그림 자료 안(data.mz)에 두어 되돌리기 · 복사 · 저장이 함께 따라간다
import { H, Oops, el, toast, book, sheet, svc, run, runS, uid, sel, active, one, region, clip, raw, has, cellNum, shown, fmtOf, box, group, colName, parseRef, readRef, moveRange } from "./hub.js";
import { drawChart, isRound, isXY, PAL } from "./chart-draw.js";
import { placed, seen, skel, rend, colX, rowY, canvasBox, toPx } from "./geo.js";

/* ───────── 그림 자료 ───────── */
const DS = () => svc("ISheetDrawingService");
export const drawings = (sid = sheet().getSheetId()) => Object.values(DS().getDrawingData(book().getId(), sid) || {});
export const drawing = (id, sid = sheet().getSheetId()) => DS().getDrawingByParam({ unitId: book().getId(), subUnitId: sid, drawingId: id });
export const isChart = (d) => !!d?.data?.mz?.k, charts = (sid) => drawings(sid).filter(isChart);
export const defOf = (d) => ({ ...d.data.mz, w: Math.max(40, Math.round(d.transform.width)), h: Math.max(40, Math.round(d.transform.height)) });
export const uri = (svg) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

/* ───────── 칸 → 값 ───────── */
const sheetBy = (sid) => book().getSheetBySheetId(sid), rng = (r) => box(r[0], r[1], r[2], r[3]);
function cells(ref) {                                    // 숨긴 행 · 열(필터 포함)은 그리지 않는다
  const s = ref?.r && sheetBy(ref.s); if (!s) return null; const w = s.getSheet(), g = clip(rng(ref.r), s), out = []; if (ref.r[2] - ref.r[0] < 5000) g.endRow = Math.min(ref.r[2], s.getMaxRows() - 1); if (ref.r[3] - ref.r[1] < 500) g.endColumn = Math.min(ref.r[3], s.getMaxColumns() - 1);
  const cols = []; for (let c = g.startColumn; c <= g.endColumn; c++) if (w.getColVisible(c)) cols.push(c); for (let r = g.startRow; r <= g.endRow; r++) if (w.getRowVisible(r)) out.push(cols.map((c) => [r, c])); return { s, out, tall: g.endRow - g.startRow >= g.endColumn - g.startColumn };
}
const nums = (ref) => { if (ref?.a) return ref.a.map((v) => (v == null || v === "" ? NaN : +v)); const q = cells(ref); return q ? q.out.flat().map(([r, c]) => { const o = raw(r, c, q.s); if (!has(o)) return NaN; const v = cellNum(o); return Number.isFinite(v) ? v : /^#/.test(o.v) ? NaN : 0; }) : []; };
const text = (s, r, c) => { const t = s.getRange(r, c).getDisplayValue(); return t == null ? "" : String(t); };
const strs = (ref) => { if (!ref) return []; if (ref.a) return ref.a.map((v) => String(v ?? "")); const q = cells(ref); if (!q) return []; const m = q.out; if (m.length > 1 && m[0]?.length > 1) return q.tall ? m.map((l) => l.map(([r, c]) => text(q.s, r, c)).filter(Boolean).join(" ")) : m[0].map((_, i) => m.map((l) => text(q.s, ...l[i])).filter(Boolean).join(" ")); return m.flat().map(([r, c]) => text(q.s, r, c)); };
const fmt = (ref) => { if (!ref?.r) return ""; const s = sheetBy(ref.s); return s ? fmtOf(ref.r[0], ref.r[1], s) : ""; };
export const nameOf = (s, i) => (s.n?.r ? strs(s.n).filter(Boolean).join(" ") : s.n?.t) || `계열${i + 1}`;
export function dataOf(def) {
  const c = def.s.find((s) => s.c)?.c, two = def.s.find((s) => s.y2), base = def.s.find((s) => !s.y2) || def.s[0]; return { cats: strs(c), fmt: def.pfmt || fmt(base?.v), fmt2: fmt(two?.v), fmtX: fmt(def.s[0]?.x), series: def.s.map((s, i) => ({ name: nameOf(s, i), vals: nums(s.v), xs: s.x ? (() => { const x = nums(s.x); return x.some((v) => Number.isFinite(v)) && !(x.every((v) => v === 0 || !Number.isFinite(v)) && x.length > 1) ? x : null; })() : null, zs: s.z ? nums(s.z) : null })) };
}
export const titled = (def, data) => ({ ...def, t: def.auto ? data.series[0]?.name || null : def.t });
export const svgOf = (def, o = {}) => { const d = dataOf(def); return drawChart(titled(def, d), d, { F: H.numfmt, ...o }); };

/* ───────── 고른 칸에서 계열 만들기 ───────── */
const ref = (sid, a, b, c, d) => ({ s: sid, r: [a, b, c, d] }), isText = (r, c, s) => { const o = raw(r, c, s); return has(o) && (!Number.isFinite(cellNum(o)) || /[ymdh]/i.test(fmtOf(r, c, s).replace(/"[^"]*"|\[[^\]]*\]/g, ""))); };
export function guess(g, s = sheet(), xy = false, byRow = null, sizes = false) {
  const sid = s.getSheetId(), R = g.endRow - g.startRow + 1, C = g.endColumn - g.startColumn + 1, r0 = g.startRow, c0 = g.startColumn, corner = !has(raw(r0, c0, s));
  const l = (n, f) => Array.from({ length: n }, (_, i) => f(i)), head = R > 1 && C >= 1 && (l(C, (i) => i).slice(C > 1 ? 1 : 0).every((i) => { const o = raw(r0, c0 + i, s); return has(o) && !Number.isFinite(cellNum(o)); }) || (corner && C > 1 && l(C - 1, (i) => has(raw(r0, c0 + 1 + i, s))).every(Boolean))), left = C > 1 && ((corner && head) || l(R, (i) => i).slice(head ? 1 : 0).every((i) => !has(raw(r0 + i, c0, s)) || isText(r0 + i, c0, s)));
  let a = r0 + (head ? 1 : 0), b = c0 + (left ? 1 : 0); const nr = r0 + R - a, nc = c0 + C - b, rows = byRow ?? (!xy && nc > nr), out = [];
  if (xy && C > 1 && !byRow) { const X = left ? b : c0, st = X + 1, x = ref(sid, a, X, r0 + R - 1, X), k = sizes ? 2 : 1; if (st > g.endColumn) return [{ n: head ? ref(sid, r0, X, r0, X) : { t: "" }, v: x }]; for (let c = st; c <= g.endColumn; c += k) out.push({ n: head ? ref(sid, r0, c, r0, c) : { t: "" }, x, v: ref(sid, a, c, r0 + R - 1, c), ...(sizes && c + 1 <= g.endColumn ? { z: ref(sid, a, c + 1, r0 + R - 1, c + 1) } : {}) }); return out; }
  if (rows) { const cat = head ? ref(sid, r0, b, r0, g.endColumn) : null; for (let r = a; r <= g.endRow; r++) if (l(nc, (i) => Number.isFinite(cellNum(raw(r, b + i, s)))).some(Boolean)) out.push({ n: left ? ref(sid, r, c0, r, c0) : { t: "" }, ...(cat ? { c: cat } : {}), v: ref(sid, r, b, r, g.endColumn) }); }
  else { const cat = left ? ref(sid, a, c0, g.endRow, c0) : null; for (let c = b; c <= g.endColumn; c++) if (l(Math.min(nr, 5000), (i) => Number.isFinite(cellNum(raw(a + i, c, s)))).some(Boolean)) out.push({ n: head ? ref(sid, r0, c, r0, c) : { t: "" }, ...(cat ? { c: cat } : {}), v: ref(sid, a, c, g.endRow, c) }); }
  return out;
}
export const srcRange = () => { const r = sel(); return one(r) ? region(active().r, active().c) : clip(r); };
// 종류에 맞춘 처음 모양 (엑셀의 기본 모양과 같게)
export function fresh(p, s, sid = sheet().getSheetId()) {
  const round = isRound(p.k); if (p.k === "pie") s = s.slice(0, 1); const single = s.length === 1; const { mix, ex, ...q } = p, d = { ...q, own: sid, s: structuredClone(s), ax: {}, lg: round ? "b" : single ? null : "b", ...(single || p.k === "pie" ? { auto: 1, t: null } : { t: "차트 제목" }) }; if (mix && s.length > 1) for (const i of mix === "last" ? [s.length - 1] : s.map((_, i) => i).slice(Math.ceil(s.length / 2))) { d.s[i].k = "line"; if (mix === "last") d.s[i].y2 = 1; } if (ex) d.s[0].ex = ex; return d;
}

/* ───────── 넣기 · 고치기 ───────── */
export async function insert(def, { width = 480, height = 288, at, s = sheet() } = {}) {
  const k = skel(), v = seen(k), g = def.s?.[0]?.v?.s === s.getSheetId() ? def.s[0].v.r : null; let left, top; if (at) ({ left, top } = at); else { left = v.left + Math.max(8, (v.width - width) / 2); top = v.top + Math.max(8, (v.height - height) / 3); if (g) { const x = colX(Math.max(...def.s.filter((q) => q.v?.r).map((q) => q.v.r[3])) + 1, k) + 16, y = rowY(Math.min(g[0] ? g[0] - 1 : 0, g[0]), k) + 4; if (x + Math.min(width, 300) < v.left + v.width) { left = x; top = Math.max(v.top + 4, y); } } }
  const id = uid(def.k ? "chart" : "shape"), svg = def.k ? svgOf({ ...def, w: width, h: height }) : H.on.shapeSvg({ ...def, w: width, h: height }), d = { unitId: book().getId(), subUnitId: s.getSheetId(), drawingId: id, drawingType: 0, imageSourceType: "BASE64", source: uri(svg), anchorType: "1", data: { disablePopup: true, mz: def }, ...placed({ left: Math.round(left), top: Math.round(top), width, height, ...(def.k ? { rotateEnabled: false } : {}) }, k) };
  await run("sheet.command.insert-sheet-image", { unitId: d.unitId, drawings: [d] }); await pick(id); return id;
}
const keyOf = (id, sid) => [book().getId(), sid, id].join("#-#");
// 그림 고르기: 엔진의 크기 조절 손잡이도 함께 보인다 (그림이 뜰 때까지 잠깐 기다린다)
export async function pick(id, sid = sheet().getSheetId()) {
  if (!id) { rend().scene.getTransformerByCreate().clearControls(); return run("drawing.operation.set-drawing-selected", []); }
  for (let i = 0; i < 40; i++) { const o = rend().scene.getObjectIncludeInGroup?.(keyOf(id, sid)) || rend().scene.getObject(keyOf(id, sid)); if (o) { rend().scene.getTransformerByCreate().setSelectedControl(o); break; } await new Promise((r) => setTimeout(r, 25)); }
  return run("drawing.operation.set-drawing-selected", [{ unitId: book().getId(), subUnitId: sid, drawingId: id }]);
}
export async function addChart(p = { k: "column", g: "cluster" }) {
  const s = guess(srcRange(), sheet(), isXY(p.k), null, p.k === "bubble"); if (!s.length) throw new Oops("차트로 만들 숫자가 없어요. 이름과 숫자가 있는 칸들을 먼저 골라 주세요."); const id = await insert(fresh(p, s)); H.on.opened?.("cdesign"); return id;
}
// 차트 정의 고치기 (되돌리기 한 번). f(def) 는 복사본을 고친다
export function edit(f, d = current()) { if (!d) return; const def = structuredClone(d.data.mz); const r = f(def); if (r === false) return; delete def.raw; return write(d, def); }
export function write(d, def, size) { const t = size ? { ...d.transform, ...size } : d.transform, w = { ...def, w: Math.round(t.width), h: Math.round(t.height) }; return run("sheet.command.set-sheet-image", { unitId: d.unitId, drawings: [{ unitId: d.unitId, subUnitId: d.subUnitId, drawingId: d.drawingId, drawingType: 0, data: { ...d.data, mz: def }, source: uri(def.k ? svgOf(w) : H.on.shapeSvg(w)), ...(size ? placed(t) : {}) }] }); }
let chosen = null; export const current = () => !book() ? null : (chosen ? drawing(chosen.id, chosen.sid) : null), choose = (d) => { chosen = d ? { id: d.drawingId, sid: d.subUnitId } : null; };

/* ───────── 숫자가 바뀌면 다시 그리기 (되돌리기 목록에는 남기지 않는다) ───────── */
const apply = (d, key, v) => { const had = key.reduce((o, k) => o?.[k], d) !== undefined; return runS("sheet.mutation.set-drawing-apply", { unitId: d.unitId, subUnitId: d.subUnitId, type: 2, op: [d.unitId, d.subUnitId, "data", d.drawingId, ...key, had ? { r: true, i: v } : { i: v }], objects: [{ unitId: d.unitId, subUnitId: d.subUnitId, drawingId: d.drawingId }] }); };      // had: 없던 자리를 바꾸려 하면 엔진이 거절한다 (예전 판의 차트)
export const patch = (d, mz) => apply(d, ["data", "mz"], mz);
export async function refresh(tell) {
  let n = 0, all = 0; for (const s of book().getSheets()) for (const d of drawings(s.getSheetId())) try {
    const m = d.data?.mz; if (!m) continue; all++;
    if (m.own && m.own !== d.subUnitId && m.k) { const re = (x) => (x?.s === m.own ? { ...x, s: d.subUnitId } : x); patch(d, { ...m, own: d.subUnitId, raw: undefined, s: m.s.map((q) => ({ ...q, n: re(q.n), c: re(q.c), v: re(q.v), x: re(q.x), z: re(q.z) })) }); }          // 시트를 복사하면 새 시트의 칸을 본다
    const q = drawing(d.drawingId, d.subUnitId), src = uri(q.data.mz.k ? svgOf(defOf(q)) : H.on.shapeSvg(defOf(q))); if (src === q.source) continue; apply(q, ["source"], src); n++;
  } catch (e) { console.warn("차트 새로 고침", e); }
  if (tell) toast(all ? (n ? `차트 ${n}개를 새로 그렸어요.` : "이미 최신 값이에요.") : "넣은 차트가 없어요."); return n;
}
// 예전 판에서 임시 저장한 차트(그림으로만 있던 것)를 지금 방식으로 바꾼다
export function adopt(old) {
  for (const [id, c] of Object.entries(old || {})) try {
    const d = drawing(id, c.sheet), s = sheetBy(c.sheet), g = parseRef(c.ref); if (!d || !s || !g || d.data?.mz) continue; const p = { column: { k: "column", g: "cluster" }, stack: { k: "column", g: "stack" }, bar: { k: "bar", g: "cluster" }, line: { k: "line", g: "cluster", mk: 1 }, area: { k: "area", g: "cluster" }, pie: { k: "pie" }, doughnut: { k: "doughnut" }, donut: { k: "doughnut" } }[c.type] || { k: "column", g: "cluster" }, q = guess(clip(g, s), s); if (!q.length) continue;
    const m = fresh(p, q, c.sheet); delete m.auto; m.t = c.title || null; if (c.values) m.dl = p.k === "pie" ? { p: 1 } : { v: 1 }; apply(d, ["data"], { ...d.data, disablePopup: true, mz: m });
  } catch (e) { console.warn("예전 차트", e); }
}
// 행 · 열을 넣거나 지우면 차트가 보는 칸도 옮긴다
export function shiftRefs(sid, how) {
  const mv = (x) => { if (x?.s !== sid || !x.r) return x; const g = moveRange(rng(x.r), how); return g ? { ...x, r: [g.startRow, g.startColumn, g.endRow, g.endColumn] } : { a: [] }; };
  for (const s of book().getSheets()) for (const d of charts(s.getSheetId())) { const m = d.data.mz, t = JSON.stringify(m.s), q = m.s.map((x) => ({ ...x, n: mv(x.n), c: mv(x.c), v: mv(x.v), x: mv(x.x), z: mv(x.z) })); if (JSON.stringify(q) !== t) patch(d, { ...m, s: q }); }
}
export const refText = (x) => { const s = x?.r && sheetBy(x.s); if (!s) return ""; const n = s.getSheetName(), [a, b, c, d] = x.r, q = /^[A-Za-z_가-힣][\w가-힣.]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`, f = (r, k) => `$${colName(k)}$${r + 1}`; return `${q}!${f(a, b)}${a === c && b === d ? "" : ":" + f(c, d)}`; };
export const readBack = (t) => { const q = readRef(t); return q ? ref(q.s.getSheetId(), q.r.startRow, q.r.startColumn, q.r.endRow, q.r.endColumn) : null; };

/* ───────── 차트 안에서 누른 요소 ───────── */
export function hit(d, cx, cy) {                         // 화면 좌표 → 요소 이름 (t 제목, lg 범례, x · y 축, s0 계열, s0:3 한 칸 …)
  const b = canvasBox(), p = toPx(d.transform.left, d.transform.top), z = p.z, w = d.transform.width * z, h = d.transform.height * z, x = cx - b.left - p.x, y = cy - b.top - p.y; if (x < 0 || y < 0 || x > w || y > h) return null; if (!d.data.mz.k) return "area";
  const n = el("div", { style: `position:fixed;z-index:999;opacity:0;left:${b.left + p.x}px;top:${b.top + p.y}px;width:${w}px;height:${h}px` }); n.innerHTML = svgOf(defOf(d), { hit: true }); const v = n.firstChild; v.setAttribute("width", w); v.setAttribute("height", h); document.body.append(n);
  let e = null; for (const [i, j] of [[0, 0], [0, -4], [0, 4], [-4, 0], [4, 0]]) { const q = document.elementsFromPoint(cx + i, cy + j).find((m) => n.contains(m) && m.dataset?.e); if (q) { const k = q.dataset.e; if (!e || (/^(area|pf)$/.test(e) && !/^(area|pf)$/.test(k))) e = k; } } n.remove(); return e || "area";
}
export { isRound, isXY, PAL };
