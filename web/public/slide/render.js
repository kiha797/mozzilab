// 슬라이드를 화면에 그리기 (편집 · 미리 보기 · 발표 · 인쇄가 모두 같은 그림을 쓴다)
import { chartSvg } from "/app/js/chart.js";
import { col, isEmpty, PT } from "./model.js";
import { HOLLOW, linePath, shapeOf, shapePath } from "./shapes.js";
const NS = "http://www.w3.org/2000/svg", svg = (t, a = {}, ...k) => { const e = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a)) if (v != null) e.setAttribute(n, v); e.append(...k); return e; };
const div = (c) => { const e = document.createElement("div"); if (c) e.className = c; return e; };
const face = (f) => `"${String(f || "").replace(/["\\;{}<>]/g, "")}","맑은 고딕","Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
export const DASH = { solid: null, dash: [4, 3], dot: [1, 2], dashDot: [4, 2, 1, 2], longDash: [8, 3] };
let gid = 0;

export function gradCss(g, th) { return `linear-gradient(${90 + (g.a || 0)}deg,${g.s.map(([p, c]) => `${col(c, th)} ${Math.round(p * 100)}%`).join(",")})`; }
function paint(box, f, th, w, h) {                     // 채우기 → 색 이름. 그라데이션은 defs 에 넣는다
  if (!f || f === "none") return "none"; if (typeof f === "string") return col(f, th);
  const id = "g" + ++gid, t = ((f.a || 0) * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), k = (Math.abs(c) * w + Math.abs(s) * h) / 2;
  box.append(svg("defs", {}, svg("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: w / 2 - c * k, y1: h / 2 - s * k, x2: w / 2 + c * k, y2: h / 2 + s * k }, ...f.s.map(([p, q]) => svg("stop", { offset: p, "stop-color": col(q, th) }))))); return `url(#${id})`;
}
export function renderText(tx, doc, o = {}) {
  const th = doc.theme, d = tx.d, k = tx.fs || 1, box = div("tx"), tc = div("tc"), [l, t, r, b] = tx.in || [9.6, 4.8, 9.6, 4.8]; box.append(tc);
  box.style.cssText = `padding:${t}px ${r}px ${b}px ${l}px;justify-content:${{ t: "flex-start", m: "center", b: "flex-end" }[tx.va || "t"]}`; if (tx.vert) box.style.writingMode = tx.vert === "ltr" ? "vertical-rl" : "vertical-rl"; if (tx.vert === "270") box.style.transform = "rotate(180deg)";
  tc.style.cssText = `font-size:${d.sz * PT * k}px;color:${col(d.c, th)};font-family:${face(d.ff || th.font)};font-weight:${d.b ? 700 : 400};font-style:${d.i ? "italic" : "normal"};${tx.nowrap ? "white-space:pre;" : ""}`;
  for (const p of tx.p) {
    const e = document.createElement("p"), first = p.r[0], sz = (first.sz || d.sz) * k; e.style.textAlign = { l: "left", c: "center", r: "right", j: "justify" }[p.al || d.al || "l"];
    if (p.lh && p.lh !== 1) e.style.lineHeight = (p.lh * 1.22).toFixed(3); else if (p.lp) e.style.lineHeight = p.lp * PT * k + "px"; if (p.sb) e.style.marginTop = p.sb * PT * k + "px"; if (p.sa) e.style.marginBottom = p.sa * PT * k + "px";
    for (const a of ["al", "bu", "lv", "lh", "lp", "sb", "sa", "ml", "nd", "bc"]) if (p[a] != null) e.dataset[a] = p[a];
    if (p.bu || p.ml || p.lv) { const ml = p.ml ?? (p.bu ? 18 : 0) + (p.lv || 0) * 24, nd = p.nd ?? (p.bu ? -18 : 0); e.style.paddingLeft = ml * PT + "px"; e.style.setProperty("--nd", -nd * PT + "px"); e.style.textIndent = nd * PT + "px"; } if (p.bu === "dot") e.dataset.mk = p.bc || ["•", "–", "▪", "·"][(p.lv || 0) % 4];
    for (const r of p.r) { const s = document.createElement("span"), z = s.style; if (r.sz) z.fontSize = r.sz * PT * k + "px"; if (r.c) { z.color = col(r.c, th); s.dataset.c = r.c; } if (r.ff) z.fontFamily = face(r.ff); if (r.b != null) z.fontWeight = r.b ? 700 : 400; if (r.i != null) z.fontStyle = r.i ? "italic" : "normal"; const u = r.u ?? d.u, st = r.s ?? d.s; if (u || st) z.textDecoration = [u && "underline", st && "line-through"].filter(Boolean).join(" "); if (r.hl) z.backgroundColor = col(r.hl, th); if (r.va) { z.verticalAlign = r.va; z.fontSize = "0.66em"; } if (r.link) { s.dataset.link = r.link; if (!u) z.textDecoration = "underline"; if (!r.c) z.color = col("t:a0", th); } s.dataset.m = JSON.stringify({ ...r, t: undefined }); s.textContent = r.f === "num" && o.num ? String(o.num) : r.t.replace(/\v/g, "\n"); if (!r.t) s.append(document.createElement("br")); e.append(s); }
    e.style.minHeight = "1em"; if (!first.t && p.r.length === 1) e.style.fontSize = sz * PT + "px"; tc.append(e);
  }
  if (o.hint && isEmpty(tx)) { box.classList.add("empty"); tc.dataset.hint = o.hint; }
  return box;
}
const HEAD = { triangle: (w) => [[0, 0], [-3 * w, 1.5 * w], [-3 * w, -1.5 * w]], stealth: (w) => [[0, 0], [-3.4 * w, 1.6 * w], [-2.2 * w, 0], [-3.4 * w, -1.6 * w]], diamond: (w) => [[1.5 * w, 0], [0, 1.5 * w], [-1.5 * w, 0], [0, -1.5 * w]] };
function heads(it, c, sw) {                           // 선 끝 화살표
  const out = [], pts = it.line === "bent" ? [[0, 0], [it.w * (it.bend ?? 0.5), 0], [it.w * (it.bend ?? 0.5), it.h], [it.w, it.h]] : it.line === "curve" ? [[0, 0], [Math.max(1, it.w * 0.2), 0], [it.w - Math.max(1, it.w * 0.2), it.h], [it.w, it.h]] : [[0, 0], [it.w, it.h]];
  for (const [k, a, b] of [[it.h1, pts[1], pts[0]], [it.h2, pts.at(-2), pts.at(-1)]]) { if (!k || k === "none") continue; const w = Math.max(1.6, sw); if (k === "oval") { out.push(svg("circle", { cx: b[0], cy: b[1], r: 1.6 * w, fill: c })); continue; } const t = Math.atan2(b[1] - a[1], b[0] - a[0]), C = Math.cos(t), S = Math.sin(t); out.push(svg("path", { d: "M" + (HEAD[k] || HEAD.triangle)(w).map(([x, y]) => `${(b[0] + (x + w * 0.6) * C - y * S).toFixed(1)} ${(b[1] + (x + w * 0.6) * S + y * C).toFixed(1)}`).join("L") + "Z", fill: c })); }
  return out;
}
export function renderItem(it, doc, assets, o = {}) {
  const th = doc.theme, e = div("it it-" + it.type), z = e.style; e.dataset.id = it.id; z.cssText = `left:${it.x}px;top:${it.y}px;width:${it.w}px;height:${it.h}px`;
  if (it.rot) z.transform = `rotate(${it.rot}deg)`; if (it.op != null && it.op < 1) z.opacity = it.op; if (it.shadow) z.filter = "drop-shadow(0 4px 8px rgba(15,23,42,.28))";
  const flip = it.fh || it.fv ? `scale(${it.fh ? -1 : 1},${it.fv ? -1 : 1})` : "", sw = it.sw ?? (it.stroke ? 1 : 0), dash = DASH[it.dash]?.map((n) => n * Math.max(1, sw)).join(" ");
  if (it.type === "text" || it.type === "shape") {
    if ((it.fill && it.fill !== "none") || (it.stroke && it.stroke !== "none") || it.img) {
      const s = svg("svg", { width: it.w, height: it.h }); s.style.cssText = "position:absolute;left:0;top:0;overflow:visible;" + (flip ? `transform:${flip}` : ""); const d = shapePath(it), hollow = HOLLOW.has(it.shape) && !it.path;
      if (it.img) { const id = "c" + ++gid, im = svg("image", { width: it.w, height: it.h, preserveAspectRatio: "xMidYMid slice", href: assets[it.img] || "", "clip-path": `url(#${id})` }); s.append(svg("defs", {}, svg("clipPath", { id }, svg("path", { d })))); s.append(im); }
      s.append(svg("path", { d, fill: it.img || hollow ? "none" : paint(s, it.fill, th, it.w, it.h), stroke: it.stroke ? col(it.stroke, th) : "none", "stroke-width": sw, "stroke-dasharray": dash, "stroke-linejoin": "round", "fill-rule": it.shape === "can" ? "nonzero" : "evenodd" })); e.append(s);
    }
    if (it.tx) { const t = renderText(it.tx, doc, { ...o, hint: o.edit && it.hint }); const q = it.type === "shape" && !it.path && shapeOf(it.shape)[2]; if (q) { t.style.left = q[0] * 100 + "%"; t.style.top = q[1] * 100 + "%"; t.style.width = (1 - q[0] - q[2]) * 100 + "%"; t.style.height = (1 - q[1] - q[3]) * 100 + "%"; } e.append(t); }
  } else if (it.type === "line") {
    const s = svg("svg", { width: Math.max(1, it.w), height: Math.max(1, it.h) }), c = col(it.stroke || "t:ink", th), w = sw || 2, d = linePath(it); s.style.cssText = `position:absolute;left:0;top:0;overflow:visible;${flip ? `transform:${flip};transform-origin:${it.w / 2}px ${it.h / 2}px` : ""}`;
    s.append(svg("path", { d, fill: "none", stroke: "transparent", "stroke-width": 16, class: "hit" }), svg("path", { d, fill: "none", stroke: c, "stroke-width": w, "stroke-dasharray": DASH[it.dash]?.map((n) => n * w).join(" ") }), ...heads(it, c, w)); e.append(s);
  } else if (it.type === "image") {
    const f = div("pic"), i = document.createElement("img"), [l, t, r, b] = it.crop || [0, 0, 0, 0]; i.draggable = false; i.alt = it.alt || ""; i.src = assets[it.src] || ""; i.style.cssText = `position:absolute;width:${100 / (1 - l - r)}%;height:${100 / (1 - t - b)}%;left:${(-l / (1 - l - r)) * 100}%;top:${(-t / (1 - t - b)) * 100}%`; f.style.cssText = `position:absolute;inset:0;overflow:hidden;border-radius:${it.radius ? it.radius * Math.min(it.w, it.h) + "px" : 0};${flip ? `transform:${flip}` : ""}`; f.append(i); e.append(f);
    if (it.stroke && sw) { const q = div(); q.style.cssText = `position:absolute;inset:0;border:${sw}px ${it.dash === "dash" ? "dashed" : it.dash === "dot" ? "dotted" : "solid"} ${col(it.stroke, th)};border-radius:${f.style.borderRadius}`; e.append(q); }
  } else if (it.type === "table") {
    const g = div("tb-grid"); g.style.gridTemplateColumns = it.cols.map((w) => w + "px").join(" "); g.style.gridTemplateRows = it.rows.map((h) => `minmax(${h}px,auto)`).join(" ");
    it.cells.forEach((row, r) => row.forEach((c, k) => { if (c.hid) return; const q = div("cel"); q.dataset.rc = r + "," + k; q.style.cssText = `grid-area:${r + 1}/${k + 1}/span ${c.rs || 1}/span ${c.cs || 1};background:${typeof c.fill === "object" && c.fill ? gradCss(c.fill, th) : col(c.fill, th)};${c.line === "none" ? "" : `box-shadow:0 0 0 .5px ${col(c.line || "#CBD5E1", th)}`}`; q.append(renderText(c.tx, doc, o)); g.append(q); })); e.append(g);
  } else if (it.type === "chart") {
    const b = div("cht"); b.innerHTML = chartSvg({ type: it.kind, title: it.title, labels: it.labels, series: it.series, values: it.values, w: Math.max(80, Math.round(it.w)), h: Math.max(60, Math.round(it.h)), colors: th.a, ink: col("t:sub", th), grid: "rgba(148,163,184,.35)", bg: "none", font: `${(it.ff || th.font).replace(/["'<>&]/g, "")}, 'Malgun Gothic', sans-serif` }).replace(/fill="#0f172a"/g, `fill="${col("t:ink", th)}"`); e.append(b);
  }
  return e;
}
export function bgStyle(bg, doc, assets) { if (bg?.img && assets[bg.img]) return `#fff url("${assets[bg.img]}") center/cover no-repeat`; if (bg?.g) return gradCss(bg.g, doc.theme); return col(bg?.c || "t:bg", doc.theme); }
export function renderSlide(s, doc, assets, o = {}) { const e = div("sl"); e.style.cssText = `width:${doc.w}px;height:${doc.h}px`; e.style.background = bgStyle(s.bg, doc, assets); for (const it of s.items) e.append(renderItem(it, doc, assets, { ...o, num: doc.slides.indexOf(s) + 1 })); return e; }
// 미리 보기 상자: 너비 w 에 맞춰 줄인다
export function thumb(s, doc, assets, w) { const b = div("thumb"), k = w / doc.w; b.style.cssText = `width:${w}px;height:${doc.h * k}px`; const e = renderSlide(s, doc, assets); e.style.transform = `scale(${k})`; b.append(e); return b; }

/* ───────── 화면에서 고친 글 → 자료 ───────── */
const hex = (c) => { const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/.exec(c); return !m || m[4] === "0" ? null : "#" + m.slice(1, 4).map((x) => (+x).toString(16).padStart(2, "0")).join("").toUpperCase(); };
export function readText(tc, tx) {
  const out = []; const blocks = [...tc.childNodes].filter((n) => n.nodeType === 1 || n.textContent);
  for (const b of blocks) {
    const p = { r: [] }, el = b.nodeType === 1 ? b : null; if (el) for (const a of ["al", "bu", "bc"]) if (el.dataset[a]) p[a] = el.dataset[a]; if (el) for (const a of ["lv", "lh", "lp", "sb", "sa", "ml", "nd"]) if (el.dataset[a] != null && el.dataset[a] !== "") p[a] = +el.dataset[a];
    let last = {}; const walk = (n) => { if (n.nodeType === 3) { const h = n.parentElement.closest("[data-m]"); let m = {}; try { m = h && b.contains(h) ? JSON.parse(h.dataset.m) : {}; } catch { /* 새로 붙은 글 */ } last = m; const parts = n.data.replace(/\u200b/g, "").replace(/\u00a0/g, " ").split("\n"); parts.forEach((t, i) => { if (i) p.r.push({ ...m, t: "\v" }); if (t) p.r.push({ ...m, t }); }); } else if (n.nodeName === "BR") { if (n.nextSibling || n.parentElement !== b && n.parentElement.nextSibling) p.r.push({ ...last, t: "\v" }); else { const h = n.parentElement.closest("[data-m]"); if (h && b.contains(h) && !p.r.length) try { p.r.push({ ...JSON.parse(h.dataset.m), t: "" }); } catch { /* 빈 줄 */ } } } else n.childNodes.forEach(walk); };
    walk(b); if (!p.r.length) p.r.push({ t: "" }); const o = []; for (const r of p.r) { const q = o.at(-1), key = (x) => JSON.stringify({ ...x, t: 0 }, Object.keys({ ...x }).sort()); if (q && key(q) === key(r)) q.t += r.t; else o.push(r); } p.r = o.filter((r, i) => r.t || o.length === 1 || (i === 0 && o.every((x) => !x.t))); if (!p.r.length) p.r = [o[0]]; out.push(p);
  }
  tx.p = out.length ? out : [{ r: [{ t: "" }] }]; void hex; return tx;
}
// 화면의 글 선택 ↔ [문단, 글자 위치]
export function getSel(tc) {
  const s = getSelection(); if (!s.rangeCount || !tc.contains(s.anchorNode) || !tc.contains(s.focusNode)) return null; const g = s.getRangeAt(0);
  const pos = (n, o) => { let b = n; if (n === tc) return [Math.min(o, tc.children.length - 1), o >= tc.children.length ? 1e9 : 0]; while (b.parentNode !== tc) b = b.parentNode; const r = document.createRange(); r.setStart(b, 0); r.setEnd(n, o); return [[...tc.children].indexOf(b), r.toString().replace(/\u200b/g, "").length + r.cloneContents().querySelectorAll?.("br").length * 0]; };
  const a = pos(g.startContainer, g.startOffset), b = pos(g.endContainer, g.endOffset); for (const x of [a, b]) x[1] = Math.min(x[1], (tc.children[x[0]]?.textContent || "").length); return [a, b];
}
export function setSel(tc, range) {
  const find = ([p, o]) => { const b = tc.children[Math.min(p, tc.children.length - 1)]; const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let n, last = null; while ((n = w.nextNode())) { if (o <= n.length) return [n, o]; o -= n.length; last = n; } return last ? [last, last.length] : [b.firstChild || b, 0]; };
  const s = getSelection(), r = document.createRange(); r.setStart(...find(range[0])); r.setEnd(...find(range[1])); s.removeAllRanges(); s.addRange(r);
}
