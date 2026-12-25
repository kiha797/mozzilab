// MozziCAD 계산: 도형은 모두 새로 만들어 돌려준다(원본을 바꾸지 않음). 좌표는 위쪽이 +y, 각도는 라디안 · 반시계 방향
export const TAU = Math.PI * 2, EPS = 1e-9;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1], cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const len = (a) => Math.hypot(a[0], a[1]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; }, perp = (a) => [-a[1], a[0]], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), polar = (c, r, t) => [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)], norm = (t) => ((t % TAU) + TAU) % TAU, same = (a, b, e = 1e-6) => dist(a, b) <= e;
const sweep = (s, e) => { const w = norm(e - s); return w < 1e-9 ? TAU : w; };
export const inArc = (t, s, e, tol = 1e-7) => { const w = sweep(s, e), d = norm(t - s); return d <= w + tol || d >= TAU - tol; };

/* ───────── 도형 → 조각(직선 · 호) ─────────  {k:"l",a,b} · {k:"a",c,r,s,e,rev} (s→e 반시계, rev = 거꾸로 지나감) */
export function bulgeSeg(a, b, g) {
  if (!g || same(a, b, 1e-12)) return { k: "l", a, b }; const d = dist(a, b), n = perp(unit(sub(b, a))), c = add(mid(a, b), mul(n, (d * (1 - g * g)) / (4 * g))), r = (d * (1 + g * g)) / (4 * Math.abs(g));
  return g > 0 ? { k: "a", c, r, s: angle(c, a), e: angle(c, b) } : { k: "a", c, r, s: angle(c, b), e: angle(c, a), rev: 1 };
}
const axisN = (e) => mul(perp(e.m), e.k);
export const ellP = (e, t) => { const n = axisN(e); return [e.p[0] + e.m[0] * Math.cos(t) + n[0] * Math.sin(t), e.p[1] + e.m[1] * Math.cos(t) + n[1] * Math.sin(t)]; };
export const ellT = (e, p) => { const n = axisN(e), q = sub(p, e.p); return Math.atan2(dot(q, n) / (dot(n, n) || 1), dot(q, e.m) / (dot(e.m, e.m) || 1)); };
const ellRange = (e) => (e.s == null ? [0, TAU] : [e.s, e.s + sweep(e.s, e.e)]);
export const polySegs = (e) => { const o = []; for (let i = 0; i < e.p.length - (e.c ? 0 : 1); i++) o.push(bulgeSeg(e.p[i].slice(0, 2), e.p[(i + 1) % e.p.length].slice(0, 2), e.p[i][2])); return o; };
const segCache = new WeakMap();
export function segs(e) {
  let o = segCache.get(e); if (o) return o;
  if (e.t === "line") o = [{ k: "l", a: e.a, b: e.b }]; else if (e.t === "circle") o = [{ k: "a", c: e.p, r: e.r, s: 0, e: TAU, full: 1 }]; else if (e.t === "arc") o = [{ k: "a", c: e.p, r: e.r, s: e.s, e: e.e }]; else if (e.t === "poly") o = polySegs(e);
  else if (e.t === "ellipse") { const [s, t] = ellRange(e), n = Math.max(12, Math.ceil(((t - s) / TAU) * 128)), P = Array.from({ length: n + 1 }, (_, i) => ellP(e, s + ((t - s) * i) / n)); o = P.slice(1).map((b, i) => ({ k: "l", a: P[i], b })); }
  else if (e.t === "hatch") o = e.loops.flatMap((l) => polySegs({ p: l, c: 1 })); else o = [];
  segCache.set(e, o); return o;
}
export const closed = (e) => e.t === "circle" || (e.t === "poly" && !!e.c) || (e.t === "ellipse" && e.s == null);
export const segStart = (s) => (s.k === "l" ? s.a : polar(s.c, s.r, s.rev ? s.e : s.s)), segEnd = (s) => (s.k === "l" ? s.b : polar(s.c, s.r, s.rev ? s.s : s.e));
export const segLen = (s) => (s.k === "l" ? dist(s.a, s.b) : s.r * (s.full ? TAU : sweep(s.s, s.e)));
export const segAt = (s, t) => (s.k === "l" ? lerp(s.a, s.b, t) : polar(s.c, s.r, s.rev ? s.e - (s.full ? TAU : sweep(s.s, s.e)) * t : s.s + (s.full ? TAU : sweep(s.s, s.e)) * t));
// 점에 가장 가까운 곳: {q, t(0~1), d}
export function nearSeg(s, p) {
  if (s.k === "l") { const v = sub(s.b, s.a), L = dot(v, v), t = L ? Math.max(0, Math.min(1, dot(sub(p, s.a), v) / L)) : 0, q = add(s.a, mul(v, t)); return { q, t, d: dist(p, q) }; }
  const a = angle(s.c, p), w = s.full ? TAU : sweep(s.s, s.e); let t = norm(a - s.s) / w; if (t > 1) t = norm(a - s.s) - w < TAU - norm(a - s.s) ? 1 : 0; const q = polar(s.c, s.r, s.s + w * t); return { q, t: s.rev ? 1 - t : t, d: dist(p, q) };
}
export function flat(e, n = 48) { const o = []; for (const s of e.t ? segs(e) : e) { if (!o.length) o.push(segStart(s)); if (s.k === "l") o.push(s.b); else { const k = Math.max(2, Math.ceil(((s.full ? TAU : sweep(s.s, s.e)) / TAU) * n)); for (let i = 1; i <= k; i++) o.push(segAt(s, i / k)); } } return o; }
export const length = (e) => (e.t === "ellipse" ? flat(e).reduce((a, p, i, l) => a + (i ? dist(l[i - 1], p) : 0), 0) : segs(e).reduce((a, s) => a + segLen(s), 0));
export const loopArea = (P) => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += cross(p, q) / 2; const g = p[2]; if (g) { const r = bulgeSeg(p.slice(0, 2), q.slice(0, 2), g).r, th = 4 * Math.atan(Math.abs(g)); a += (Math.sign(g) * r * r * (th - Math.sin(th))) / 2; } }); return a; };
export const area = (e) => (e.t === "circle" ? Math.PI * e.r * e.r : e.t === "ellipse" ? (e.s == null ? Math.PI * dot(e.m, e.m) * e.k : 0) : e.t === "poly" ? Math.abs(loopArea(e.p)) : e.t === "hatch" ? Math.max(0, e.loops.map((l) => Math.abs(loopArea(l))).reduce((a, x, i) => (i ? a - x : x), 0)) : 0);

/* ───────── 교점 ───────── */
export function lineLine(a, b, c, d) { const r = sub(b, a), s = sub(d, c), k = cross(r, s); if (Math.abs(k) < 1e-12 * (len(r) * len(s) || 1)) return null; const q = sub(c, a), t = cross(q, s) / k; return { p: add(a, mul(r, t)), t, u: cross(q, r) / k }; }
export function lineCircle(a, b, c, r) { const d = sub(b, a), L = len(d); if (!L) return []; const f = sub(a, c), h = Math.abs(cross(d, f)) / L; if (h > r * (1 + 1e-9) + 1e-9) return []; const m = -dot(f, d) / (L * L), w = Math.sqrt(Math.max(0, r * r - h * h)) / L; return (w * L < 1e-7 * Math.max(1, r) ? [m] : [m - w, m + w]).map((t) => ({ p: add(a, mul(d, t)), t })); }
export function circleCircle(a, r, b, q) { const d = dist(a, b); if (d < 1e-12 || d > r + q + 1e-7 || d < Math.abs(r - q) - 1e-7) return []; const x = (d * d + r * r - q * q) / (2 * d), h = Math.sqrt(Math.max(0, r * r - x * x)), u = unit(sub(b, a)), m = add(a, mul(u, x)); return h < 1e-6 ? [m] : [add(m, mul(perp(u), h)), sub(m, mul(perp(u), h))]; }
// ext = 첫 조각을 끝없이 늘여서 찾기
export function meet(s, q, ext) {
  const on = (x, p) => (x.k === "l" ? nearSeg(x, p).d < 1e-6 * Math.max(1, Math.abs(p[0]) * 1e-3, Math.abs(p[1]) * 1e-3) : x.full || inArc(angle(x.c, p), x.s, x.e, 1e-6)); let P;
  if (s.k === "l" && q.k === "l") { const m = lineLine(s.a, s.b, q.a, q.b); P = m ? [m.p] : []; } else if (s.k === "l") P = lineCircle(s.a, s.b, q.c, q.r).map((x) => x.p); else if (q.k === "l") P = lineCircle(q.a, q.b, s.c, s.r).map((x) => x.p); else P = circleCircle(s.c, s.r, q.c, q.r);
  return P.filter((p) => on(q, p) && (ext || on(s, p)));
}
export const box = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };
export const segBox = (s) => (s.k === "l" ? box([s.a, s.b]) : box([segStart(s), segEnd(s), ...[0, 1, 2, 3].map((i) => (i * Math.PI) / 2).filter((t) => s.full || inArc(t, s.s, s.e)).map((t) => polar(s.c, s.r, t))]));
export const hits = (a, b, m = 0) => a[0] <= b[2] + m && b[0] <= a[2] + m && a[1] <= b[3] + m && b[1] <= a[3] + m;
const inv = (e) => { const n = axisN(e), M = dot(e.m, e.m), N = dot(n, n); return (p) => { const q = sub(p, e.p); return [dot(q, e.m) / M, dot(q, n) / N]; }; };
export function meets(a, b) {
  if (b.t === "ellipse" && a.t !== "ellipse") return meets(b, a);
  if (a.t === "ellipse" && !segs(b).some((s) => s.k === "a") && b.t !== "ellipse") { const f = inv(a); return segs(b).flatMap((s) => lineCircle(f(s.a), f(s.b), [0, 0], 1).filter((x) => x.t > -1e-9 && x.t < 1 + 1e-9).map((x) => lerp(s.a, s.b, x.t))).filter((p) => a.s == null || inArc(ellT(a, p), a.s, a.e, 1e-6)); }
  const o = [], B = segs(b).map((s) => [s, segBox(s)]); for (const s of segs(a)) { const x = segBox(s); for (const [q, y] of B) if (hits(x, y, 1e-6)) o.push(...meet(s, q)); } return o;
}

/* ───────── 옮기기 · 돌리기 · 크기 · 뒤집기 ─────────  M = [a,b,c,d,e,f] : x' = ax + cy + e, y' = bx + dy + f */
export const mMove = (d) => [1, 0, 0, 1, d[0], d[1]], mRot = (c, t) => { const x = Math.cos(t), y = Math.sin(t); return [x, y, -y, x, c[0] - c[0] * x + c[1] * y, c[1] - c[0] * y - c[1] * x]; }, mScale = (c, k, q = k) => [k, 0, 0, q, c[0] * (1 - k), c[1] * (1 - q)];
export const mMirror = (p, q) => { const t = 2 * angle(p, q), x = Math.cos(t), y = Math.sin(t); return [x, y, y, -x, p[0] - p[0] * x - p[1] * y, p[1] - p[0] * y + p[1] * x]; };
export const mMul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
export const at = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]], vec = (M, v) => [M[0] * v[0] + M[2] * v[1], M[1] * v[0] + M[3] * v[1]];
const flipAl = { l: "r", r: "l", c: "c" }, flipVa = { b: "t", t: "b", m: "m" };
export function xform(e, M) {
  const det = M[0] * M[3] - M[1] * M[2], k = Math.sqrt(Math.abs(det)) || 1e-9, u = [M[0], M[1]], v = [M[2], M[3]], even = Math.abs(dot(u, v)) < 1e-9 * k * k + 1e-12 && Math.abs(len(u) - len(v)) < 1e-7 * k, m = det < 0, turn = Math.atan2(M[1], M[0]), pts = (P) => P.map((p) => [...at(M, p), ...(p[2] ? [m ? -p[2] : p[2]] : [])]);
  const soft = (P, c) => (even || !P.some((p) => p[2]) ? pts(P) : flat(polySegs({ p: P, c })).slice(0, c ? -1 : undefined).map((p) => at(M, p)));
  if (e.t === "line") return { ...e, a: at(M, e.a), b: at(M, e.b) }; if (e.t === "point") return { ...e, p: at(M, e.p) }; if (e.t === "poly") return { ...e, p: soft(e.p, e.c) }; if (e.t === "hatch") return { ...e, loops: e.loops.map((l) => soft(l, 1)), sc: e.sc * k, ang: m ? turn - (e.ang || 0) : (e.ang || 0) + turn };
  if (e.t === "circle" && even) return { ...e, p: at(M, e.p), r: e.r * k };
  if (e.t === "arc" && even) { const c = at(M, e.p), s = angle(c, at(M, polar(e.p, e.r, e.s))), t = angle(c, at(M, polar(e.p, e.r, e.e))); return { ...e, p: c, r: e.r * k, s: m ? t : s, e: m ? s : t }; }
  if (e.t === "circle" || e.t === "arc") { const { r, ...o } = e; return xform({ ...o, t: "ellipse", m: [r, 0], k: 1 }, M); }
  if (e.t === "ellipse") {
    let U = vec(M, e.m), V = vec(M, axisN(e)); let t0 = 0.5 * Math.atan2(2 * dot(U, V), dot(U, U) - dot(V, V)); if (Math.abs(dot(U, V)) < 1e-12 * (dot(U, U) + dot(V, V)) && len(U) >= len(V)) t0 = 0; const A = add(mul(U, Math.cos(t0)), mul(V, Math.sin(t0))), B = add(mul(U, -Math.sin(t0)), mul(V, Math.cos(t0))), o = { ...e, p: at(M, e.p), m: A, k: len(B) / (len(A) || 1) };
    if (e.s != null) { const s = e.s - t0, q = e.e - t0; if (cross(A, B) < 0) { o.s = norm(-q); o.e = norm(-s); } else { o.s = norm(s); o.e = norm(q); } } return o.k > 1 - 1e-9 && o.k < 1 + 1e-9 ? round(o) : o;
  }
  if (e.t === "text") { const x = vec(M, [Math.cos(e.rot || 0), Math.sin(e.rot || 0)]); let rot = Math.atan2(x[1], x[0]), al = e.al || "l", va = e.va || "b"; if (m) { if (Math.cos(rot) > -1e-9) va = flipVa[va]; else { rot += Math.PI; al = flipAl[al]; } } return { ...e, p: at(M, e.p), h: e.h * k, rot, al, va }; }
  if (e.t === "dim") { const o = { ...e, a: at(M, e.a), b: at(M, e.b), p: at(M, e.p) }; if (e.q) o.q = at(M, e.q); if (e.k === "lin") { const x = vec(M, [Math.cos(e.rot || 0), Math.sin(e.rot || 0)]); o.rot = Math.atan2(x[1], x[0]); } return o; }
  return e;
}
function round(e) { const r = len(e.m), a = Math.atan2(e.m[1], e.m[0]), { m, k, s, e: q, ...o } = e; return s == null ? { ...o, t: "circle", r } : { ...o, t: "arc", r, s: norm(s + a), e: norm(q + a) }; }

/* ───────── 간격 띄우기 ───────── */
const offSeg = (s, d) => { if (s.k === "l") { const n = mul(perp(unit(sub(s.b, s.a))), d); return { k: "l", a: add(s.a, n), b: add(s.b, n) }; } const r = s.r + (s.rev ? d : -d); return r > 1e-9 ? { ...s, r } : null; };
const toBulge = (s, a, b) => { if (s.k === "l") return 0; const w = s.rev ? norm(angle(s.c, a) - angle(s.c, b)) : norm(angle(s.c, b) - angle(s.c, a)); return (s.rev ? -1 : 1) * Math.tan(w / 4); };
const cut = (s, q, near) => { const P = s.k === "l" && q.k === "l" ? [lineLine(s.a, s.b, q.a, q.b)?.p].filter(Boolean) : meet(s.k === "a" ? { ...s, full: 1 } : s, q.k === "a" ? { ...q, full: 1 } : { ...q, a: add(q.a, mul(sub(q.a, q.b), 1e4)), b: add(q.b, mul(sub(q.b, q.a), 1e4)) }, true); return P.sort((x, y) => dist(x, near) - dist(y, near))[0]; };
export function offset(e, d, side) {
  if (e.t === "circle" || e.t === "arc") { const r = e.r + (dist(side, e.p) > e.r ? d : -d); return r > 1e-9 ? { ...e, r } : null; }
  if (e.t === "ellipse") { const P = flat(e); return offset({ ...e, t: "poly", p: e.s == null ? P.slice(0, -1) : P, c: e.s == null ? 1 : 0, m: undefined, k: undefined, s: undefined, e: undefined }, d, side); }
  if (e.t === "line") { const g = Math.sign(cross(sub(e.b, e.a), sub(side, e.a))) || 1, s = offSeg(segs(e)[0], d * g); return { ...e, a: s.a, b: s.b }; } if (e.t !== "poly") return null;
  let L = segs(e).filter((s) => segLen(s) > 1e-9); const n = L.map((s) => ({ s, ...nearSeg(s, side) })).sort((a, b) => a.d - b.d)[0]; if (!n) return null;
  let g; if (n.s.k === "l") { g = Math.sign(cross(sub(n.s.b, n.s.a), sub(side, n.s.a))); const i = L.indexOf(n.s), near = n.t <= 0 ? L[(i - 1 + L.length) % L.length] : n.t >= 1 ? L[(i + 1) % L.length] : null; if (near?.k === "l" && (e.c || (n.t <= 0 ? i > 0 : i < L.length - 1))) { const v = n.q, a = unit(sub(n.t <= 0 ? near.a : n.s.a, v)), b = unit(sub(n.t <= 0 ? n.s.b : near.b, v)), w = cross(b, a), q = sub(side, v), inside = w > 0 ? cross(b, q) > 0 && cross(q, a) > 0 : !(cross(a, q) > 0 && cross(q, b) > 0); g = inside ? 1 : -1; } } else g = dist(side, n.s.c) < n.s.r === !n.s.rev ? 1 : -1;
  const D = d * (g || 1); let O = L.map((s) => ({ s: offSeg(s, D), o: s })).filter((x) => x.s);
  for (let guard = 0; guard < L.length + 2; guard++) {
    const N = O.length; if (!N || (e.c && N < 2)) return null; const V = [];
    for (let i = 0; i < N + (e.c ? 0 : 1); i++) { const a = O[(i - 1 + N) % N], b = O[i % N]; if (!e.c && i === 0) { V.push(segStart(b.s)); continue; } if (!e.c && i === N) { V.push(segEnd(a.s)); continue; } const x = segEnd(a.s), y = segStart(b.s); V.push(same(x, y, 1e-7) ? x : cut(a.s, b.s, mid(x, y)) || mid(x, y)); }
    const bad = O.findIndex((x, i) => { const a = V[i], b = V[e.c ? (i + 1) % N : i + 1]; return x.s.k === "l" ? dot(sub(b, a), sub(x.o.b, x.o.a)) <= 1e-12 : (x.s.rev ? norm(angle(x.s.c, a) - angle(x.s.c, b)) : norm(angle(x.s.c, b) - angle(x.s.c, a))) > sweep(x.o.s, x.o.e) + Math.PI * 0.75; });
    if (bad >= 0) { O.splice(bad, 1); continue; }
    const out = { ...e, p: V.map((v, i) => { const s = O[i]?.s, w = V[e.c ? (i + 1) % N : i + 1], b = s && w ? toBulge(s, v, w) : 0; return b ? [...v, b] : v; }) }; if (e.c) { const A = loopArea(out.p), B = loopArea(e.p); if (Math.abs(A) < 1e-9 || A > 0 !== B > 0) return null; } return out;
  } return null;
}

/* ───────── 자르기 · 연장 ───────── */
// 도형 위 자리(조각 번호 + 0~1). 타원은 각도로 센다
export function param(e, p) { if (e.t === "ellipse") { const [s, t] = ellRange(e), a = s + norm(ellT(e, p) - s); return a > t + 1e-9 ? (a - t < s + TAU - a ? t : s) : a; } let b = null; segs(e).forEach((s, i) => { const n = nearSeg(s, p); if (!b || n.d < b.d - 1e-9) b = { d: n.d, u: i + n.t }; }); return b?.u ?? 0; }
const span = (e) => (e.t === "ellipse" ? ellRange(e) : [0, segs(e).length]);
export function piece(e, u, v) {                       // u 부터 v 까지만 남긴다 (닫힌 도형은 v > 끝 가능)
  const { id, ...o } = e; if (e.t === "ellipse") return { ...o, s: norm(u), e: norm(v) }; if (e.t === "line") return { ...o, a: lerp(e.a, e.b, u), b: lerp(e.a, e.b, v) };
  if (e.t === "circle") return { ...o, t: "arc", s: norm(u * TAU), e: norm(v * TAU) }; if (e.t === "arc") { const w = sweep(e.s, e.e); return { ...o, s: norm(e.s + w * u), e: norm(e.s + w * v) }; }
  const S = segs(e), n = S.length, P = []; let i = Math.floor(u + 1e-9), t = Math.max(0, u - i); for (; i < v - 1e-9; i++, t = 0) { const s = S[i % n], z = Math.min(1, v - i), a = segAt(s, t), b = segAt(s, z), g = toBulge(s, a, b); if (same(a, b, 1e-9)) continue; P.push(g ? [...a, g] : a); if (i + 1 >= v - 1e-9) P.push(b); } return P.length > 1 ? { ...o, p: P, c: 0 } : null;
}
export function trim(e, p, others) {                   // null = 자를 기준 없음, [] = 남는 것 없음
  const [A, B] = span(e), per = B - A, C = closed(e), u0 = param(e, p), eps = 1e-7 * (e.t === "ellipse" ? 1 : 1), U = [...new Set(others.flatMap((x) => meets(e, x)).map((q) => +param(e, q).toFixed(9)))].sort((a, b) => a - b);
  if (C) { const V = U.map((u) => (u >= B - eps ? A : u)).filter((u, i, l) => l.findIndex((x) => Math.abs(x - u) < eps) === i).sort((a, b) => a - b); if (V.length < 2) return null; let hi = V.find((u) => u > u0), lo = V.findLast((u) => u <= u0); if (lo == null) lo = V.at(-1); if (hi == null) hi = V[0]; return [piece(e, hi, lo <= hi ? lo + per : lo)].filter(Boolean); }
  const V = U.filter((u) => u > A + eps && u < B - eps); if (!V.length) return null; const lo = V.findLast((u) => u <= u0), hi = V.find((u) => u > u0); return [lo != null && piece(e, A, lo), hi != null && piece(e, hi, B)].filter(Boolean);
}
export const ends = (e) => { if (closed(e) || !["line", "arc", "poly", "ellipse"].includes(e.t)) return null; const S = segs(e); return S.length ? [segStart(S[0]), segEnd(S.at(-1))] : null; };
export function extend(e, p, others) {
  const E = ends(e); if (!E || e.t === "ellipse") return null; const tail = dist(p, E[1]) <= dist(p, E[0]), S = segs(e), s = tail ? S.at(-1) : S[0], P = others.flatMap((x) => segs(x).flatMap((q) => meet(s, q, true)));
  if (s.k === "l") { const from = tail ? s.a : s.b, to = tail ? s.b : s.a, L = dist(from, to), u = unit(sub(to, from)), best = P.map((q) => dot(sub(q, from), u)).filter((d) => d > L + 1e-6 * Math.max(1, L)).sort((a, b) => a - b)[0]; if (best == null) return null; const q = add(from, mul(u, best)); return e.t === "line" ? { ...e, [tail ? "b" : "a"]: q } : { ...e, p: e.p.map((x, i) => (i === (tail ? e.p.length - 1 : 0) ? [...q, ...(x[2] ? [x[2]] : [])] : x)) }; }
  const ccw = tail !== !!s.rev, base = ccw ? s.e : s.s, free = TAU - sweep(s.s, s.e), best = P.map((q) => (ccw ? norm(angle(s.c, q) - base) : norm(base - angle(s.c, q)))).filter((d) => d > 1e-7 && d < free - 1e-7).sort((a, b) => a - b)[0]; if (best == null) return null; const t = ccw ? base + best : base - best;
  if (e.t === "arc") return { ...e, [ccw ? "e" : "s"]: norm(t) }; const q = polar(s.c, s.r, t), z = { ...s, [ccw ? "e" : "s"]: t }, P2 = e.p.map((x) => x.slice()); if (tail) { P2[P2.length - 1] = q; P2[P2.length - 2][2] = toBulge(z, P2[P2.length - 2], q); } else { P2[0] = [...q, toBulge(z, q, P2[1])]; } return { ...e, p: P2 };
}

/* ───────── 모깎기(둥글게) · 모따기 ───────── */
const corner = (X, u, v, r, cha) => { const w = Math.acos(Math.max(-1, Math.min(1, dot(u, v)))); if (w < 1e-6 || Math.PI - w < 1e-6) return null; const t = cha ? r : r / Math.tan(w / 2), a = add(X, mul(u, t)), b = add(X, mul(v, t)); return { t, a, b, w, c: r && !cha ? add(X, mul(unit(add(u, v)), r / Math.sin(w / 2))) : null }; };
export function fillet(e1, p1, e2, p2, r, cha) {       // → {set: [새 e1, 새 e2], add: [이어 주는 도형]} · 안 되면 글(이유)
  if (e1.t === "poly" && e1 === e2) { const n = e1.p.length, i = Math.floor(Math.min(param(e1, p1), segs(e1).length - 1e-6)), j = Math.floor(Math.min(param(e1, p2), segs(e1).length - 1e-6)), v = (i + 1) % segs(e1).length === j ? (i + 1) % n : (j + 1) % segs(e1).length === i ? (j + 1) % n : -1; if (v < 0 || i === j) return "이어진 두 변을 골라 주세요."; const q = cornerAt(e1, v, r, cha); return typeof q === "string" ? q : { set: [q], add: [] }; }
  if (e1.t !== "line" || e2.t !== "line") return "직선 두 개, 또는 한 폴리선의 이어진 두 변을 골라 주세요."; const X = lineLine(e1.a, e1.b, e2.a, e2.b)?.p; if (!X) return "나란한 선은 이을 수 없어요.";
  const dir = (e, p) => { const d = unit(sub(e.b, e.a)); return dot(sub(p, X), d) >= 0 ? d : mul(d, -1); }, u = dir(e1, p1), v = dir(e2, p2), far = (e, d) => (dot(sub(e.a, X), d) > dot(sub(e.b, X), d) ? "a" : "b"), k = corner(X, u, v, r, cha); if (!k) return "이 두 선은 이을 수 없어요.";
  const f1 = far(e1, u), f2 = far(e2, v); if (r && (dot(sub(e1[f1], X), u) < k.t - 1e-9 || dot(sub(e2[f2], X), v) < k.t - 1e-9)) return cha ? "모따기 거리가 선보다 길어요." : "반지름이 너무 커요."; const fix = (e, f, q) => ({ ...e, [f === "a" ? "b" : "a"]: q }), { id, a, b, ...o } = e1;
  return { set: [fix(e1, f1, k.a), fix(e2, f2, k.b)], add: !r ? [] : cha ? [{ ...o, t: "line", a: k.a, b: k.b }] : [{ ...o, t: "arc", p: k.c, r, ...(norm(angle(k.c, k.b) - angle(k.c, k.a)) <= Math.PI ? { s: norm(angle(k.c, k.a)), e: norm(angle(k.c, k.b)) } : { s: norm(angle(k.c, k.b)), e: norm(angle(k.c, k.a)) }) }] };
}
export function cornerAt(e, v, r, cha) {
  const n = e.p.length, A = e.p[(v - 1 + n) % n], X = e.p[v], B = e.p[(v + 1) % n]; if (A[2] || X[2]) return "둥근 변에는 쓸 수 없어요."; if (!e.c && (v === 0 || v === n - 1)) return "끝점에는 쓸 수 없어요."; const x = X.slice(0, 2), u = unit(sub(A, x)), w = unit(sub(B, x)), k = corner(x, u, w, r, cha); if (!k || !r) return e;
  if (k.t > dist(A, x) + 1e-9 || k.t > dist(B, x) + 1e-9) return cha ? "모따기 거리가 변보다 길어요." : "반지름이 너무 커요."; const g = cha ? 0 : Math.tan((Math.PI - k.w) / 4) * (cross(sub(x, A), sub(B, x)) > 0 ? 1 : -1); return { ...e, p: [...e.p.slice(0, v), g ? [...k.a, g] : k.a, k.b, ...e.p.slice(v + 1)] };
}
export const allCorners = (e, r, cha) => { let q = e; for (let i = e.p.length - 1; i >= 0; i--) { const n = cornerAt(q, i, r, cha); if (typeof n !== "string") q = n; } return q; };

/* ───────── 분해 · 잇기 · 늘이기 ───────── */
export function explode(e) { if (e.t !== "poly") return null; const { id, p, c, ...o } = e; return segs(e).filter((s) => segLen(s) > 1e-9).map((s) => (s.k === "l" ? { ...o, t: "line", a: s.a, b: s.b } : { ...o, t: "arc", p: s.c, r: s.r, s: norm(s.s), e: norm(s.e) })); }
const asPts = (e) => (e.t === "line" ? [e.a, e.b] : e.t === "arc" ? [[...polar(e.p, e.r, e.s), Math.tan(sweep(e.s, e.e) / 4)], polar(e.p, e.r, e.e)] : e.p.map((p) => p.slice()));
const back = (P) => P.map((_, i) => { const p = P[P.length - 1 - i], g = P[P.length - 2 - i]?.[2]; return g ? [p[0], p[1], -g] : [p[0], p[1]]; });
export function join(list, tol = 1e-3) {
  const L = list.filter((e) => ends(e) && e.t !== "ellipse").map((e) => ({ e, p: asPts(e) })), out = [], used = new Set(); for (const s of L) { if (used.has(s)) continue; used.add(s); let P = s.p, n = 1; for (let go = true; go; ) { go = false; for (const q of L) { if (used.has(q)) continue; const a = P[0], z = P.at(-1), b = q.p[0], y = q.p.at(-1); if (same(z, b, tol)) P = [...P.slice(0, -1), ...q.p]; else if (same(z, y, tol)) P = [...P.slice(0, -1), ...back(q.p)]; else if (same(a, y, tol)) P = [...q.p.slice(0, -1), ...P]; else if (same(a, b, tol)) P = [...back(q.p).slice(0, -1), ...P]; else continue; used.add(q); n++; go = true; } }
    if (n < 2 && !(P.length > 2 && same(P[0], P.at(-1), tol) && s.e.t === "poly" && !s.e.c)) continue; const c = P.length > 2 && same(P[0], P.at(-1), tol) ? 1 : 0, { id, a, b, r, s: _, e: __, p, ...o } = s.e; out.push({ from: L.filter((x) => used.has(x) && !x.done).map((x) => ((x.done = 1), x.e.id)), ent: { ...o, t: "poly", p: c ? P.slice(0, -1) : P, c } }); }
  return out;
}
const inBox = (p, b) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3];
export function stretch(e, b, d) {
  const mv = (p) => (inBox(p, b) ? [p[0] + d[0], p[1] + d[1], ...p.slice(2)] : p); if (e.t === "line") return { ...e, a: mv(e.a), b: mv(e.b) }; if (e.t === "poly") return { ...e, p: e.p.map(mv) }; if (e.t === "hatch") return { ...e, loops: e.loops.map((l) => l.map(mv)) }; if (e.t === "dim") return { ...e, a: mv(e.a), b: mv(e.b), p: mv(e.p), ...(e.q ? { q: mv(e.q) } : {}) };
  if (e.t === "arc") { const a = polar(e.p, e.r, e.s), z = polar(e.p, e.r, e.e), A = mv(a), Z = mv(z); if (A === a && Z === z) return e; const s = bulgeSeg(A, Z, Math.tan(sweep(e.s, e.e) / 4)); return { ...e, p: s.c, r: s.r, s: norm(s.s), e: norm(s.e) }; } return inBox(e.p, b) ? { ...e, p: mv(e.p) } : e;
}

/* ───────── 안쪽 · 테두리 찾기 ───────── */
export const inside = (loop, p) => { const P = Array.isArray(loop[0]) ? flat(polySegs({ p: loop, c: 1 }), 72) : loop; let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
export const loopOf = (e) => (e.t === "poly" && e.p.length > 1 && (e.c || same(e.p[0], e.p.at(-1))) ? e.p.map((p) => p.slice()) : e.t === "circle" ? [[e.p[0] + e.r, e.p[1], 1], [e.p[0] - e.r, e.p[1], 1]] : e.t === "ellipse" && e.s == null ? flat(e).slice(0, -1) : null);
// 점 p 를 둘러싼 가장 작은 테두리(여러 선이 만든 칸 포함). 안쪽에 뚫린 도형도 함께 돌려준다: [바깥, 안쪽…]
export function region(list, p) {
  const S = [], fine = list.reduce((n, e) => n + segs(e).filter((s) => s.k === "a").length, 0) < 14 ? 360 : 96; for (const e of list) for (const s of segs(e)) { if (s.k === "l") { if (!same(s.a, s.b)) S.push([s.a, s.b]); } else { const P = flat([s], fine); for (let i = 1; i < P.length; i++) S.push([P[i - 1], P[i]]); } } if (!S.length || S.length > 6000) return null;
  const B = S.map((s) => box(s)), cuts = S.map(() => []); const order = S.map((_, i) => i).sort((a, b) => B[a][0] - B[b][0]);
  for (let x = 0; x < order.length; x++) for (let y = x + 1; y < order.length && B[order[y]][0] <= B[order[x]][2] + 1e-6; y++) { const i = order[x], j = order[y]; if (!hits(B[i], B[j], 1e-6)) continue; const m = lineLine(...S[i], ...S[j]); if (!m) continue; const li = dist(...S[i]), lj = dist(...S[j]), ti = 1e-5 / li, tj = 1e-5 / lj; if (m.t > -ti && m.t < 1 + ti && m.u > -tj && m.u < 1 + tj) { cuts[i].push(m.t); cuts[j].push(m.u); } }
  const N = new Map(), key = (q) => Math.round(q[0] * 1e3) + "," + Math.round(q[1] * 1e3), node = (q) => { const k = key(q); let n = N.get(k); if (!n) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { n = N.get(Math.round(q[0] * 1e3) + dx + "," + (Math.round(q[1] * 1e3) + dy)); if (n) break; } if (!n) N.set(k, (n = { q, o: new Map() })); return n; };
  S.forEach((s, i) => { const T = [0, ...cuts[i].map((t) => Math.max(0, Math.min(1, t))).sort((a, b) => a - b), 1]; for (let k = 1; k < T.length; k++) { const a = node(lerp(...s, T[k - 1])), b = node(lerp(...s, T[k])); if (a !== b) { a.o.set(b, angle(a.q, b.q)); b.o.set(a, angle(b.q, a.q)); } } });
  for (let go = true; go; ) { go = false; for (const n of N.values()) if (n.o.size === 1) { const [m] = n.o.keys(); n.o.clear(); m.o.delete(n); go = true; } }     // 막다른 선 걷어 내기
  const faces = [], seen = new Set(), ids = new Map(); [...N.values()].forEach((n, i) => { ids.set(n, i); n.s = [...n.o.entries()].sort((a, b) => a[1] - b[1]).map((x) => x[0]); });
  for (const n of N.values()) for (const m of n.s) { let a = n, b = m; if (seen.has(ids.get(a) + ">" + ids.get(b))) continue; const F = []; for (let g = 0; g < 40000; g++) { const k = ids.get(a) + ">" + ids.get(b); if (seen.has(k)) break; seen.add(k); F.push(a.q); const i = b.s.indexOf(a), c = b.s[(i - 1 + b.s.length) % b.s.length]; a = b; b = c; } if (F.length > 2) { const A = loopArea(F); faces.push({ F, A }); } }
  const out = faces.filter((f) => f.A > 1e-9 && inside(f.F, p)).sort((a, b) => a.A - b.A)[0]; if (!out) return null; const near = (F, q) => F.some((a, i) => nearSeg({ k: "l", a, b: F[(i + 1) % F.length] }, q).d < 1e-4), holes = faces.filter((f) => f.A < -1e-9 && !inside(f.F, p) && f.F.every((q) => inside(out.F, q) && !near(out.F, q))), top = holes.filter((h) => !holes.some((o) => o !== h && inside(o.F, h.F[0]) && -o.A > -h.A)); return [out.F, ...top.map((h) => h.F.reverse())].map(tidy);
}
function tidy(F) { const n = F.length, o = F.filter((p, i) => { const a = F[(i - 1 + n) % n], b = F[(i + 1) % n]; return Math.abs(cross(sub(p, a), sub(b, p))) > 1e-9 * (dist(a, p) * dist(p, b) || 1); }); return o.length > 2 ? o : F; }
// 해칭 줄: 테두리 안쪽만 잘라 만든 선분들
export function hatchLines(loops, ang, gap, limit = 6000) {
  const P = loops.map((l) => flat(polySegs({ p: l, c: 1 }), 72)), u = [Math.cos(ang), Math.sin(ang)], n = perp(u), all = P.flat(), D = all.map((p) => dot(p, n)), lo = Math.min(...D), hi = Math.max(...D); if (!(gap > 0) || (hi - lo) / gap > limit) return []; const o = [];
  for (let k = Math.ceil(lo / gap); k * gap <= hi; k++) { const d = k * gap + 1e-9, X = []; for (const L of P) for (let i = 0; i < L.length - 1; i++) { const a = dot(L[i], n) - d, b = dot(L[i + 1], n) - d; if (a > 0 !== b > 0) X.push(dot(lerp(L[i], L[i + 1], a / (a - b)), u)); } X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) o.push([add(mul(u, X[i]), mul(n, d)), add(mul(u, X[i + 1]), mul(n, d))]); } return o;
}
