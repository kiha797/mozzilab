// 차트 그리기 (SVG 글자로 돌려준다). 셀 · 슬라이드가 함께 쓴다.
export const COLORS = ["#4F5BFF", "#14B8A6", "#F59E0B", "#EF4444", "#8B5CF6", "#0EA5E9", "#84CC16", "#EC4899"];
export const TYPES = [["column", "세로 막대"], ["stack", "쌓은 막대"], ["bar", "가로 막대"], ["line", "꺾은선"], ["area", "영역"], ["pie", "원"], ["doughnut", "도넛"], ["scatter", "분산형"]];
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = (n) => { const a = Math.abs(n); return a >= 1e8 ? +(n / 1e8).toFixed(1) + "억" : a >= 1e5 ? +(n / 1e4).toFixed(1).replace(/\.0$/, "") + "만" : (+n.toFixed(2)).toLocaleString("ko-KR"); };
function ticks(lo, hi, n = 5) {
  if (lo === hi) { if (lo === 0) hi = 1; else if (lo > 0) lo = 0; else hi = 0; }
  const raw = (hi - lo) / n, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= raw - 1e-12), out = [];
  for (let i = Math.floor(lo / step + 1e-9); i <= Math.ceil(hi / step - 1e-9); i++) out.push(+(i * step).toPrecision(12)); return out;
}
const width = (s, f) => [...String(s ?? "")].reduce((w, c) => w + (c.charCodeAt(0) > 0x2e80 ? 1 : 0.56) * f, 0);
const cut = (s, max, f) => { s = String(s ?? ""); if (width(s, f) <= max) return s; while (s && width(s + "…", f) > max) s = s.slice(0, -1); return s + "…"; };

// { type, title, labels:[…], series:[{name, values:[…]}], w, h, values(값 표시), colors, dark }
export function chartSvg({ type = "column", title = "", labels = [], series = [], w = 560, h = 340, values = false, colors = COLORS, ink = "#334155", grid = "#e2e8f0", bg = "#ffffff", font = "Pretendard, 'Malgun Gothic', sans-serif" }) {
  const F = Math.max(10, Math.min(18, Math.round(h / 28))), o = [], t = (x, y, s, a = "middle", z = F, c = ink, b = 400) => o.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" font-size="${z}" font-weight="${b}" fill="${c}">${esc(s)}</text>`);
  const num = (v) => (Number.isFinite(+v) && v !== "" && v != null ? +v : 0), S = series.map((s) => ({ ...s, values: s.values.map(num) })), n = Math.max(labels.length, ...S.map((s) => s.values.length), 0), col = (i) => colors[i % colors.length];
  let top = 14; if (title) { t(w / 2, 14 + F * 1.1, title, "middle", F * 1.35, "#0f172a", 700); top += F * 2.1; }
  const round = type === "pie" || type === "doughnut", names = round ? Array.from({ length: n }, (_, i) => labels[i] ?? i + 1) : S.map((s, i) => s.name || `계열 ${i + 1}`);
  let bottom = h - 12;
  if (names.length > 1 || round) {                   // 범례
    const rows = [[]]; let x = 0; for (const [i, s] of names.entries()) { const q = cut(s, w * 0.4, F), z = width(q, F) + F * 2.2; if (x + z > w - 24 && rows.at(-1).length) { rows.push([]); x = 0; } rows.at(-1).push([i, q, z]); x += z; }
    const show = rows.slice(0, 3); bottom -= show.length * F * 1.6;
    show.forEach((r, k) => { let q = (w - r.reduce((a, b) => a + b[2], 0)) / 2; const y = bottom + F * 1.4 + k * F * 1.6; for (const [i, s, z] of r) { o.push(`<rect x="${q.toFixed(1)}" y="${(y - F * 0.8).toFixed(1)}" width="${F * 0.85}" height="${F * 0.85}" rx="2" fill="${col(i)}"/>`); t(q + F * 1.2, y, s, "start"); q += z; } });
  }
  if (!n || !S.length) t(w / 2, h / 2, "표시할 값이 없어요");
  else if (round) {
    const v = Array.from({ length: n }, (_, i) => Math.max(0, S[0].values[i] || 0)), sum = v.reduce((a, b) => a + b, 0), r = Math.max(10, Math.min(w - 40, bottom - top - 6) / 2), cx = w / 2, cy = (top + bottom) / 2, r0 = type === "doughnut" ? r * 0.58 : 0; let a = -Math.PI / 2;
    if (!sum) t(cx, cy, "표시할 값이 없어요");
    else v.forEach((x, i) => {
      if (!x) return; const d = (x / sum) * Math.PI * 2, e = a + Math.min(d, Math.PI * 2 - 1e-4), P = (q, z) => `${(cx + Math.cos(z) * q).toFixed(2)} ${(cy + Math.sin(z) * q).toFixed(2)}`, big = d > Math.PI ? 1 : 0;
      o.push(`<path d="M${P(r, a)}A${r} ${r} 0 ${big} 1 ${P(r, e)}${r0 ? `L${P(r0, e)}A${r0} ${r0} 0 ${big} 0 ${P(r0, a)}` : `L${cx} ${cy}`}Z" fill="${col(i)}" stroke="${bg}" stroke-width="1.5"/>`);
      if (x / sum >= 0.04) { const m = (a + e) / 2, q = r0 ? (r + r0) / 2 : r * 0.66; t(cx + Math.cos(m) * q, cy + Math.sin(m) * q + F * 0.35, values ? fmt(x) : Math.round((x / sum) * 100) + "%", "middle", F, "#fff", 700); } a += d;
    });
  } else {
    const flat = S.flatMap((s) => s.values), sums = (sg) => Array.from({ length: n }, (_, i) => S.reduce((a, s) => a + (Math.sign(s.values[i] || 0) === sg ? s.values[i] : 0), 0));
    const all = type === "stack" ? [...sums(1), ...sums(-1)] : type === "scatter" ? S.slice(S.length > 1 ? 1 : 0).flatMap((s) => s.values) : flat, scat = type === "scatter", hor = type === "bar";
    const T = ticks(scat ? Math.min(...all) : Math.min(0, ...all), Math.max(scat ? -Infinity : 0, ...all)), lo = T[0], hi = T.at(-1);
    const lab = Array.from({ length: n }, (_, i) => String(labels[i] ?? i + 1)), L = Math.min(w * 0.32, 16 + Math.max(...(hor ? lab : T.map(fmt)).map((s) => width(s, F)))) + 4, R = w - 16, B = bottom - F * 1.9, pw = R - L, ph = Math.max(10, B - top - 6), y0 = top + 6;
    if (hor) {
      const X = (v) => L + ((v - lo) / (hi - lo)) * pw, b = ph / n, bw = (b * 0.72) / S.length;
      for (const v of T) { o.push(`<path d="M${X(v).toFixed(1)} ${y0}V${B}" stroke="${v === 0 ? "#94a3b8" : grid}"/>`); t(X(v), B + F * 1.4, fmt(v)); }
      lab.forEach((s, i) => { t(L - 8, y0 + b * (i + 0.5) + F * 0.35, cut(s, L - 14, F), "end"); S.forEach((q, k) => { const v = q.values[i] || 0, x = Math.min(X(0), X(v)), y = y0 + b * i + b * 0.14 + bw * k, z = Math.abs(X(v) - X(0)); o.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${z.toFixed(1)}" height="${Math.max(1, bw - 1).toFixed(1)}" rx="2" fill="${col(k)}"/>`); if (values) t(v < 0 ? x - 4 : x + z + 4, y + bw / 2 + F * 0.33, fmt(v), v < 0 ? "end" : "start", F * 0.9); }); });
    } else {
      const Y = (v) => y0 + ph - ((v - lo) / (hi - lo)) * ph; for (const v of T) { o.push(`<path d="M${L} ${Y(v).toFixed(1)}H${R}" stroke="${v === 0 ? "#94a3b8" : grid}"/>`); t(L - 8, Y(v) + F * 0.35, fmt(v), "end"); }
      if (scat) {
        const xs = S.length > 1 ? S[0].values : Array.from({ length: n }, (_, i) => i + 1), XT = ticks(Math.min(...xs), Math.max(...xs)), X = (v) => L + 8 + ((v - XT[0]) / (XT.at(-1) - XT[0])) * (pw - 16);
        for (const v of XT) t(X(v), B + F * 1.4, fmt(v)); S.slice(S.length > 1 ? 1 : 0).forEach((s, k) => s.values.forEach((v, i) => o.push(`<circle cx="${X(xs[i]).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${(F * 0.36).toFixed(1)}" fill="${col(S.length > 1 ? k + 1 : k)}" fill-opacity=".85"/>`)));
      } else {
        const b = pw / n, every = Math.max(1, Math.ceil((Math.max(...lab.map((s) => Math.min(width(s, F), 90))) + 8) / b)); lab.forEach((s, i) => { if (i % every === 0) t(L + b * (i + 0.5), B + F * 1.4, cut(s, b * every - 4, F)); });
        if (type === "column" || type === "stack") {
          const up = Array(n).fill(0), dn = Array(n).fill(0), bw = type === "stack" ? b * 0.6 : (b * 0.72) / S.length;
          S.forEach((q, k) => q.values.forEach((v, i) => { let a = 0; if (type === "stack") { const z = v >= 0 ? up : dn; a = z[i]; z[i] += v; } const x = L + b * i + (type === "stack" ? b * 0.2 : b * 0.14 + bw * k), y = Math.min(Y(a), Y(a + v)), z = Math.abs(Y(a + v) - Y(a)); o.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, bw - 1).toFixed(1)}" height="${z.toFixed(1)}" rx="${type === "stack" ? 0 : 2}" fill="${col(k)}"/>`); if (values && z > 0) type === "stack" ? z > F && t(x + bw / 2, y + z / 2 + F * 0.35, fmt(v), "middle", F * 0.9, "#fff") : t(x + bw / 2, v < 0 ? y + z + F : y - 4, fmt(v), "middle", F * 0.9); }));
        } else S.forEach((q, k) => { const P = q.values.map((v, i) => `${(L + b * (i + 0.5)).toFixed(1)} ${Y(v).toFixed(1)}`); if (type === "area") o.push(`<path d="M${(L + b * 0.5).toFixed(1)} ${Y(0).toFixed(1)}L${P.join("L")}L${(L + b * (q.values.length - 0.5)).toFixed(1)} ${Y(0).toFixed(1)}Z" fill="${col(k)}" fill-opacity=".25"/>`); o.push(`<path d="M${P.join("L")}" fill="none" stroke="${col(k)}" stroke-width="${(F / 5).toFixed(1)}" stroke-linejoin="round" stroke-linecap="round"/>`); q.values.forEach((v, i) => { const [x, y] = P[i].split(" "); if (type === "line" && n <= 40) o.push(`<circle cx="${x}" cy="${y}" r="${(F / 3.6).toFixed(1)}" fill="${col(k)}"/>`); if (values) t(+x, +y - F * 0.6, fmt(v), "middle", F * 0.9); }); });
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="${esc(font)}">${bg === "none" ? "" : `<rect width="${w}" height="${h}" fill="${bg}"/>`}${o.join("")}</svg>`;
}
export async function svgToPng(svg, w, h, scale = 2) {
  const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await img.decode();
  const c = document.createElement("canvas"); c.width = Math.round(w * scale); c.height = Math.round(h * scale); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c.toDataURL("image/png");
}
// 표에서 고른 칸(2차원 배열)을 이름 · 계열로 나눈다: 첫 줄이 글이면 계열 이름, 첫 칸이 글(또는 연도 · 월)이면 항목 이름
export function fromTable(rows) {
  rows = rows.filter((r) => r.some((v) => v !== "" && v != null)); if (!rows.length) return { labels: [], series: [] };
  const isNum = (v) => v !== "" && v != null && Number.isFinite(+v), W = Math.max(...rows.map((r) => r.length));
  const head = rows.length > 1 && rows[0].slice(W > 1 ? 1 : 0).some((v) => !isNum(v)), body = head ? rows.slice(1) : rows, first = W > 1 && (body.some((r) => !isNum(r[0]) && r[0] !== "" && r[0] != null) || (head && !isNum(rows[0][0])) || (head && rows[0][0] === ""));
  const cols = Array.from({ length: W - (first ? 1 : 0) }, (_, i) => i + (first ? 1 : 0)).filter((c) => body.some((r) => isNum(r[c])));
  return { labels: body.map((r, i) => (first ? String(r[0] ?? "") : String(i + 1))), series: cols.map((c, i) => ({ name: head ? String(rows[0][c] ?? "") : `계열 ${i + 1}`, values: body.map((r) => (isNum(r[c]) ? +r[c] : 0)) })) };
}
