// MozziCAD 그리기: 도형 → 선 · 글 조각, 그 조각을 화면(canvas)과 인쇄용 그림(SVG)에 똑같이 그린다
import * as G from "./geom.js";
const { add, sub, mul, dot, cross, unit, perp, dist, angle, polar, norm, TAU } = G;

const BASEFONT = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif"; export let FONT = BASEFONT; export const EM = 1.36, LINE = 5 / 3;     // 글자 높이(대문자) → 글꼴 크기, 줄 간격
export const PALETTE = [["#FF3B30", "빨강"], ["#FFD60A", "노랑"], ["#34C759", "초록"], ["#32D3E6", "하늘"], ["#3B82F6", "파랑"], ["#D946EF", "자홍"], ["fg", "검정/흰색"], ["#94A3B8", "회색"]];
// 선 종류: 양수 = 선, 음수 = 띄움, 0 = 점 (mm)
export const LTYPES = { solid: ["실선", []], hidden: ["숨은선", [6.35, -3.175]], dashed: ["파선", [12.7, -6.35]], center: ["중심선", [31.75, -6.35, 6.35, -6.35]], phantom: ["가상선", [31.75, -6.35, 6.35, -6.35, 6.35, -6.35]], dashdot: ["일점쇄선", [12.7, -6.35, 0, -6.35]], dot: ["점선", [0, -3.175]] };
export const HATCHES = { solid: "꽉 채우기", ansi31: "빗금", cross: "격자 빗금", grid: "바둑판", hline: "가로줄", brick: "벽돌" };
export const newDoc = () => ({ ents: [], layers: [layer("0", "fg"), layer("벽", "#FFD60A", 0.5), layer("중심선", "#FF3B30", 0.13, "center"), layer("치수", "#34C759", 0.18), layer("글자", "#32D3E6", 0.25)], cur: "0", lts: {}, set: { th: 5, dh: 3.5, dec: 1, comma: 0, arrow: "arrow", ltscale: 1, hatch: "ansi31", hsc: 1, grid: 10 } });
export const layer = (n, c = "fg", lw = 0.25, lt = "solid") => ({ n, c, lw, lt, on: 1, lock: 0 });

// 도면 글꼴 (도면 설정의 font). 글자 너비를 다시 재야 하므로 바뀐 때만 비운다
export function useFont(name) { const f = name ? `'${String(name).replace(/['"\\<>;{}]/g, "")}',${BASEFONT}` : BASEFONT; if (f === FONT) return false; FONT = f; wCache.clear(); return true; }
export const remeasure = () => wCache.clear();
let seq = 1; export const uid = () => seq++; export const seen = (ents) => { for (const e of ents) if (e.id >= seq) seq = e.id + 1; };
const cv = document.createElement("canvas").getContext("2d"), wCache = new Map();
export function textW(s, h) { let w = wCache.get(s); if (w == null) { cv.font = `100px ${FONT}`; w = cv.measureText(s).width / 100; if (wCache.size > 5000) wCache.clear(); wCache.set(s, w); } return w * h * EM; }

/* ───────── 치수 ───────── */
const comma = (s) => { const [a, b] = s.split("."); return a.replace(/\B(?=(\d{3})+$)/g, ",") + (b ? "." + b : ""); };
export const num = (v, st) => { let s = (Math.abs(v) < 5e-9 ? 0 : v).toFixed(st.dec ?? 1); if (s.includes(".")) s = s.replace(/\.?0+$/, ""); return st.comma ? comma(s) : s; };
export const dimValue = (d) => (d.k === "ang" ? angSpan(d)[2] / (Math.PI / 180) : d.k === "rad" ? dist(d.a, d.b) : d.k === "dia" ? dist(d.a, d.b) * 2 : Math.abs(dot(sub(d.b, d.a), dimDir(d))));
export const dimText = (d, st) => { const v = num(dimValue(d), st), t = d.k === "ang" ? v + "°" : d.k === "rad" ? "R" + v : d.k === "dia" ? "Ø" + v : v; return d.s ? d.s.replaceAll("<>", t) : t; };
const dimDir = (d) => (d.k === "lin" ? [Math.cos(d.rot || 0), Math.sin(d.rot || 0)] : unit(sub(d.b, d.a)));
function angSpan(d) { const a = angle(d.a, d.b), b = angle(d.a, d.q), p = angle(d.a, d.p); return G.inArc(p, a, b) ? [a, b, norm(b - a)] : [b, a, norm(a - b)]; }
const read = (t) => { let r = norm(t); if (r > Math.PI / 2 + 1e-6 && r <= Math.PI * 1.5 + 1e-6) r -= Math.PI; return r > Math.PI ? r - TAU : r; };     // 아래나 오른쪽에서 읽히게
const head = (p, dir, h, kind) => { const n = perp(dir); return kind === "tick" ? { k: "p", d: [["M", ...add(p, mul(add(dir, n), h * 0.45))], ["L", ...sub(p, mul(add(dir, n), h * 0.45))]], w: 2 } : kind === "dot" ? { k: "p", d: [["A", ...p, h * 0.25, 0, TAU]], fill: 1 } : { k: "p", d: [["M", ...p], ["L", ...sub(p, add(mul(dir, h), mul(n, h * 0.17)))], ["L", ...sub(p, sub(mul(dir, h), mul(n, h * 0.17)))], ["Z"]], fill: 1 }; };     // dir = 화살이 가리키는 쪽
const seg = (a, b) => ({ k: "p", solid: 1, d: [["M", ...a], ["L", ...b]] });
export function dimParts(d, st) {                       // → {parts, tp(글 자리)}
  const h = d.h || st.dh, as = h * 0.9, gap = h * 0.4, kind = st.arrow || "arrow", s = dimText(d, st), w = textW(s, h), o = [], T = (p, rot, al = "c", va = "b") => ({ k: "t", p, rot, h, s, al, va });
  if (d.k === "rad" || d.k === "dia") {
    const r = dist(d.a, d.b), v = dist(d.p, d.a) > 1e-9 ? unit(sub(d.p, d.a)) : unit(sub(d.b, d.a)), far = dist(d.p, d.a), q = add(d.a, mul(v, r)), right = v[0] >= -1e-9, side = right ? 1 : -1, end = add(d.p, [side * (w + gap * 2), 0]);
    if (far >= r) { o.push(seg(q, d.p), head(q, mul(v, -1), as, kind === "tick" ? "arrow" : kind)); if (d.k === "dia") { const z = sub(d.a, mul(v, r)); o.push(seg(z, q), head(z, mul(v, -1), as, kind === "tick" ? "arrow" : kind)); } } else { o.push(seg(d.k === "dia" ? sub(d.a, mul(v, r)) : d.a, q), head(q, v, as, kind === "tick" ? "arrow" : kind)); if (d.k === "dia") o.push(head(sub(d.a, mul(v, r)), mul(v, -1), as, kind === "tick" ? "arrow" : kind)); }
    if (far >= r) { o.push(seg(d.p, end)); o.push(T(add(d.p, [side * gap, gap]), 0, right ? "l" : "r")); } else { const rot = read(Math.atan2(v[1], v[0])), up = [-Math.sin(rot), Math.cos(rot)]; o.push(T(add(d.k === "dia" ? d.a : G.lerp(d.a, q, 0.5), mul(up, gap)), rot)); } return { parts: o };
  }
  if (d.k === "ang") {
    const r = dist(d.p, d.a) || 1, [s0, e0, sp] = angSpan(d), m = s0 + sp / 2, tight = sp * r < as * 2.4, k2 = kind === "tick" ? "arrow" : kind, out = [Math.cos(m), Math.sin(m)];
    for (const [t, q] of angle(d.a, d.b) === s0 ? [[s0, d.b], [e0, d.q]] : [[s0, d.q], [e0, d.b]]) { const l = dist(d.a, q); if (l < r) o.push(seg(polar(d.a, l + h * 0.35, t), polar(d.a, r + h * 0.5, t))); }
    o.push({ k: "p", solid: 1, d: [["A", ...d.a, r, s0, s0 + sp]] }, head(polar(d.a, r, s0), mul([-Math.sin(s0), Math.cos(s0)], tight ? 1 : -1), as, k2), head(polar(d.a, r, s0 + sp), mul([-Math.sin(s0 + sp), Math.cos(s0 + sp)], tight ? -1 : 1), as, k2));
    const rot = read(m - Math.PI / 2), up = dot([-Math.sin(rot), Math.cos(rot)], out) >= 0; o.push(T(polar(d.a, r + (up ? gap : gap + h), m), rot)); return { parts: o };
  }
  const u = dimDir(d), n = perp(u), A = add(d.a, mul(n, dot(sub(d.p, d.a), n))), B = add(d.b, mul(n, dot(sub(d.p, d.b), n))), L = dist(A, B), v = L > 1e-9 ? unit(sub(B, A)) : u;
  for (const [p, q] of [[d.a, A], [d.b, B]]) { const l = dist(p, q); if (l > 1e-6) { const k = unit(sub(q, p)); o.push(seg(add(p, mul(k, Math.min(l, h * 0.35))), add(q, mul(k, h * 0.5)))); } }
  const tight = kind !== "tick" && L < as * 2.4, rot = read(Math.atan2(v[1], v[0])), up = [-Math.sin(rot), Math.cos(rot)]; if (tight) o.push(seg(sub(A, mul(v, as * 2)), A), seg(B, add(B, mul(v, as * 2)))); o.push(seg(A, B), head(A, mul(v, tight ? 1 : -1), as, kind), head(B, mul(v, tight ? -1 : 1), as, kind));
  let c = G.mid(A, B); if (w > L * 1.02 && tight) c = add(B, mul(v, as * 2 + w / 2)); o.push(T(add(c, mul(up, gap)), rot)); return { parts: o };
}

/* ───────── 도형 → 조각 ─────────  {k:"p", d:[M L A E Z], fill, solid(점선 안 씀), w(굵기 배수)} · {k:"t", p, rot, h, s, al, va} */
const segPath = (S, close) => { const o = []; S.forEach((s, i) => { if (!i) o.push(["M", ...G.segStart(s)]); o.push(s.k === "l" ? ["L", ...s.b] : s.full ? ["A", ...s.c, s.r, 0, TAU] : s.rev ? ["A", ...s.c, s.r, s.e, s.e - norm(s.e - s.s)] : ["A", ...s.c, s.r, s.s, s.s + norm(s.e - s.s)]); }); if (close) o.push(["Z"]); return o; };
const partCache = new WeakMap();
export function parts(e, st) {
  const c = partCache.get(e); if (c && c.st === st) return c.o; let o;
  if (e.t === "line") o = [{ k: "p", d: [["M", ...e.a], ["L", ...e.b]] }]; else if (e.t === "circle") o = [{ k: "p", d: [["A", ...e.p, e.r, 0, TAU]] }]; else if (e.t === "arc") o = [{ k: "p", d: [["A", ...e.p, e.r, e.s, e.s + (norm(e.e - e.s) || TAU)]] }]; else if (e.t === "poly") o = [{ k: "p", d: segPath(G.segs(e), e.c), ...(e.w ? { ww: e.w } : {}) }];
  else if (e.t === "ellipse") o = [{ k: "p", d: [["E", ...e.p, G.len(e.m), G.len(e.m) * e.k, Math.atan2(e.m[1], e.m[0]), e.s ?? 0, e.s == null ? TAU : e.s + (norm(e.e - e.s) || TAU)]] }];
  else if (e.t === "point") o = [{ k: "x", p: e.p }]; else if (e.t === "text") o = e.s.split("\n").map((s, i, l) => { const n = l.length, d = (e.va === "t" ? i : e.va === "m" ? i - (n - 1) / 2 : i) * e.h * LINE, r = e.rot || 0; return { k: "t", p: add(e.p, [Math.sin(r) * d, -Math.cos(r) * d]), rot: r, h: e.h, s, al: e.al || "l", va: e.va || "b", wf: e.wf }; });
  else if (e.t === "dim") o = dimParts(e, st).parts; else if (e.t === "hatch") o = hatchParts(e); else o = [];
  partCache.set(e, { st, o }); return o;
}
function hatchParts(e) {
  const P = e.loops.flatMap((l) => segPath(G.polySegs({ p: l, c: 1 }), 1)); if (e.pat === "solid") return [{ k: "p", d: P, fill: 1, even: 1 }]; const s = 3.175 * (e.sc || 1), a = e.ang || 0, D = Math.PI / 180, L = (t, g) => G.hatchLines(e.loops, a + t * D, g).flatMap(([p, q]) => [["M", ...p], ["L", ...q]]);
  const d = e.pat === "cross" ? [...L(45, s), ...L(135, s)] : e.pat === "grid" ? [...L(0, s), ...L(90, s)] : e.pat === "hline" ? L(0, s) : e.pat === "brick" ? brick(e.loops, a, s * 2) : L(45, s); return d.length ? [{ k: "p", d, solid: 1, w: 0.6 }] : [{ k: "p", d: P, fill: 1, even: 1, dim: 1 }];
}
function brick(loops, a, s) { const o = [], u = [Math.cos(a), Math.sin(a)], n = perp(u); for (const [p, q] of G.hatchLines(loops, a, s)) o.push(["M", ...p], ["L", ...q]); G.hatchLines(loops, a + Math.PI / 2, s).forEach(([p, q]) => { const k = Math.round(dot(p, u) / s) & 1; let lo = dot(p, n), hi = dot(q, n); if (lo > hi) [lo, hi] = [hi, lo]; const x = dot(p, u); for (let j = Math.floor(lo / s); j * s < hi; j++) { if ((j & 1) !== k) continue; const y0 = Math.max(lo, j * s), y1 = Math.min(hi, (j + 1) * s); if (y1 > y0) o.push(["M", ...add(mul(u, x), mul(n, y0))], ["L", ...add(mul(u, x), mul(n, y1))]); } }); return o; }

export const textBox = (t) => { const w = t.wf ? textW(t.s, t.h) * t.wf : textW(t.s, t.h), x = t.al === "c" ? -w / 2 : t.al === "r" ? -w : 0, y = t.va === "t" ? -t.h : t.va === "m" ? -t.h / 2 : 0, r = t.rot || 0, c = Math.cos(r), s = Math.sin(r); return [[x, y - t.h * 0.25], [x + w, y - t.h * 0.25], [x + w, y + t.h * 1.1], [x, y + t.h * 1.1]].map(([a, b]) => [t.p[0] + a * c - b * s, t.p[1] + a * s + b * c]); };
const boxCache = new WeakMap();
export function bounds(e, st) {
  const c = boxCache.get(e); if (c && c.st === st) return c.b; let b; if (e.t === "point") b = [...e.p, ...e.p]; else if (e.t === "ellipse" || !["text", "dim"].includes(e.t)) { const B = G.segs(e).map(G.segBox); b = B.length ? [Math.min(...B.map((x) => x[0])), Math.min(...B.map((x) => x[1])), Math.max(...B.map((x) => x[2])), Math.max(...B.map((x) => x[3]))] : [0, 0, 0, 0]; }
  else { const P = []; for (const t of parts(e, st)) if (t.k === "t") P.push(...textBox(t)); else for (const [k, ...v] of t.d) if (k === "M" || k === "L") P.push(v); else if (k === "A") P.push(...[0, 0.25, 0.5, 0.75, 1].map((i) => polar(v, v[2], v[3] + (v[4] - v[3]) * i))); b = G.box(P); }
  boxCache.set(e, { st, b }); return b;
}
export function extents(ents, st) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const e of ents) { const x = bounds(e, st); if (x[0] < a) a = x[0]; if (x[1] < b) b = x[1]; if (x[2] > c) c = x[2]; if (x[3] > d) d = x[3]; } return a === Infinity ? null : [a, b, c, d]; }

/* ───────── 색 · 굵기 · 선 종류 ───────── */
const lum = (h) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }, mix = (h, t, k) => { const a = parseInt(h.slice(1), 16), b = parseInt(t.slice(1), 16); return "#" + [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k).toString(16).padStart(2, "0")).join(""); };
const tone = new Map();
export function shade(c, dark) { if (c === "fg") return dark ? "#F8FAFC" : "#111827"; const k = c + dark; let v = tone.get(k); if (!v) { const l = lum(c); v = !dark && l > 0.62 ? mix(c, "#000000", Math.min(0.55, (l - 0.62) * 1.5 + 0.12)) : dark && l < 0.28 ? mix(c, "#ffffff", 0.45) : c; tone.set(k, v); } return v; }     // 바탕과 비슷한 색은 보이게 조절
export function style(e, L) { const l = L.get(e.l) || L.get("0") || layer("0"); return { c: e.co || l.c, lw: e.lw ?? l.lw, lt: e.lt || l.lt }; }
export const dashOf = (lt, doc) => (LTYPES[lt]?.[1] || doc.lts?.[lt] || []);

/* ───────── 화면에 그리기 ─────────  V = {x, y(가운데), k(배율), w, h} */
export function painter(g, V, o = {}) {
  const X = (x) => (x - V.x) * V.k + V.w / 2, Y = (y) => V.h / 2 - (y - V.y) * V.k;
  const arc = (cx, cy, r, s, t) => { const R = r * V.k; if (R < 8000) { g.arc(X(cx), Y(cy), R, -s, -t, t > s); return; } const n = Math.min(3000, Math.max(8, Math.ceil(Math.abs(t - s) * Math.sqrt(R / 2)))); for (let i = 0; i <= n; i++) { const a = s + ((t - s) * i) / n; g.lineTo(X(cx + r * Math.cos(a)), Y(cy + r * Math.sin(a))); } };
  function path(d) { g.beginPath(); let pen = false; for (const c of d) { if (c[0] === "M") { g.moveTo(X(c[1]), Y(c[2])); pen = true; } else if (c[0] === "L") g.lineTo(X(c[1]), Y(c[2])); else if (c[0] === "A") { if (!pen) g.moveTo(X(c[1] + c[3] * Math.cos(c[4])), Y(c[2] + c[3] * Math.sin(c[4]))); arc(c[1], c[2], c[3], c[4], c[5]); } else if (c[0] === "E") g.ellipse(X(c[1]), Y(c[2]), Math.max(0, c[3] * V.k), Math.max(0, c[4] * V.k), -c[5], -c[6], -c[7], true); else g.closePath(); } }
  function text(t, color) { const px = t.h * V.k * EM; if (px < 3.5) { if (px < 0.8) return; const B = textBox(t); g.globalAlpha *= 0.5; g.beginPath(); g.moveTo(X((B[0][0] + B[3][0]) / 2), Y((B[0][1] + B[3][1]) / 2)); g.lineTo(X((B[1][0] + B[2][0]) / 2), Y((B[1][1] + B[2][1]) / 2)); g.stroke(); g.globalAlpha *= 2; return; } g.save(); g.translate(X(t.p[0]), Y(t.p[1])); g.rotate(-(t.rot || 0)); if (t.wf) g.scale(t.wf, 1); g.font = `${px}px ${FONT}`; g.fillStyle = color; g.textAlign = { l: "left", c: "center", r: "right" }[t.al]; g.textBaseline = "alphabetic"; g.fillText(t.s, 0, t.va === "t" ? t.h * V.k : t.va === "m" ? (t.h * V.k) / 2 : 0); g.restore(); }
  function ent(e, doc, sty, dash) {
    g.strokeStyle = sty.c; const px = Math.max(1, (sty.lw / 0.25) * 1.05); for (const p of parts(e, doc.set)) {
      if (p.k === "t") { g.lineWidth = 1; g.setLineDash([]); text(p, sty.c); continue; } if (p.k === "x") { g.setLineDash([]); g.lineWidth = 1.2; const x = X(p.p[0]), y = Y(p.p[1]); g.beginPath(); g.moveTo(x - 4, y); g.lineTo(x + 4, y); g.moveTo(x, y - 4); g.lineTo(x, y + 4); g.stroke(); continue; }
      path(p.d); if (p.fill) { g.fillStyle = sty.c; if (p.dim) g.globalAlpha = 0.35; g.fill(p.even ? "evenodd" : "nonzero"); g.globalAlpha = o.alpha ?? 1; continue; } g.lineWidth = p.ww ? Math.max(px, p.ww * V.k) : Math.max(0.7, px * (p.w || 1)); const d = p.solid ? [] : dash; let sum = 0; for (const v of d) sum += Math.abs(v); g.setLineDash(d.length && sum * V.k > 3 ? d.map((v) => Math.max(v === 0 ? 1.4 : 0.5, Math.abs(v) * V.k)) : []); g.stroke();
    }
  }
  return { X, Y, path, text, ent };
}

/* ───────── 인쇄 · 그림 파일 (SVG, 종이 mm) ───────── */
const f = (n) => +n.toFixed(4), esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// o = {x, y: 종이 왼쪽 아래에 올 도면 좌표, k: 종이 mm / 도면 단위, w, h: 종이 mm, mono: 검은 선}
export function toSvg(doc, o) {
  const X = (x) => f((x - o.x) * o.k), Y = (y) => f(o.h - (y - o.y) * o.k), L = new Map(doc.layers.map((l) => [l.n, l])), out = [], view = [o.x, o.y, o.x + o.w / o.k, o.y + o.h / o.k];
  const P = (d) => d.map((c) => { if (c[0] === "M" || c[0] === "L") return c[0] + X(c[1]) + " " + Y(c[2]); if (c[0] === "Z") return "Z"; const E = c[0] === "E", [cx, cy] = [c[1], c[2]], rx = c[3], ry = E ? c[4] : rx, rot = E ? c[5] : 0, s = E ? c[6] : c[4], t = E ? c[7] : c[5], pt = (a) => { const u = rx * Math.cos(a), v = ry * Math.sin(a); return [cx + u * Math.cos(rot) - v * Math.sin(rot), cy + u * Math.sin(rot) + v * Math.cos(rot)]; }, n = Math.max(1, Math.ceil(Math.abs(t - s) / (Math.PI * 0.9))); let r = ""; for (let i = 1; i <= n; i++) { const q = pt(s + ((t - s) * i) / n); r += `A${f(rx * o.k)} ${f(ry * o.k)} ${f((-rot * 180) / Math.PI)} 0 ${t > s ? 0 : 1} ${X(q[0])} ${Y(q[1])}`; } const a = pt(s); return ["", `${X(a[0])} ${Y(a[1])}`, r]; });
  const str = (d) => { let r = "", pen = false; for (const c of P(d)) if (typeof c === "string") { r += c; pen = true; } else r += (pen ? "L" : "M") + c[1] + c[2]; return r; };
  for (const e of doc.ents) {
    const l = L.get(e.l); if (l && !l.on) continue; if (!G.hits(bounds(e, doc.set), view)) continue; const s = style(e, L), c = o.mono ? "#000000" : shade(s.c, false), lw = Math.max(0.09, s.lw), dash = dashOf(s.lt, doc).map((v) => f(Math.max(v === 0 ? lw : 0.05, Math.abs(v) * doc.set.ltscale * o.k)));
    for (const p of parts(e, doc.set)) if (p.k === "t") { const x = X(p.p[0]), y = Y(p.p[1]), r = f((-(p.rot || 0) * 180) / Math.PI), dy = p.va === "t" ? p.h * o.k : p.va === "m" ? (p.h * o.k) / 2 : 0; if (p.s) out.push(`<text transform="translate(${x} ${y})${r ? ` rotate(${r})` : ""}${p.wf ? ` scale(${f(p.wf)} 1)` : ""}" y="${f(dy)}" font-size="${f(p.h * o.k * EM)}" text-anchor="${{ l: "start", c: "middle", r: "end" }[p.al]}" fill="${c}" xml:space="preserve">${esc(p.s)}</text>`); }
      else if (p.k === "x") out.push(`<path d="M${X(p.p[0]) - 0.8} ${Y(p.p[1])}h1.6m-.8 -.8v1.6" stroke="${c}" stroke-width="0.15" fill="none"/>`);
      else if (p.fill) out.push(`<path d="${str(p.d)}" fill="${c}"${p.even ? ' fill-rule="evenodd"' : ""}${p.dim ? ' opacity=".35"' : ""}/>`); else out.push(`<path d="${str(p.d)}" fill="none" stroke="${c}" stroke-width="${f(p.ww ? Math.max(lw, p.ww * o.k) : lw * (p.w || 1))}"${!p.solid && dash.length && dash.reduce((a, b) => a + b, 0) > 0.3 ? ` stroke-dasharray="${dash.join(" ")}"` : ""}/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${o.w}mm" height="${o.h}mm" viewBox="0 0 ${o.w} ${o.h}" font-family="${esc(FONT)}" stroke-linecap="round" stroke-linejoin="round">${o.bg ? `<rect width="100%" height="100%" fill="${o.bg}"/>` : ""}${out.join("")}</svg>`;
}
