// 도면 파일의 색 번호(1~255) ↔ 색
const hx = (...c) => "#" + c.map((x) => Math.floor(x).toString(16).padStart(2, "0")).join("").toUpperCase();
export const ACI = [null, "#FF0000", "#FFFF00", "#00FF00", "#00FFFF", "#0000FF", "#FF00FF", "fg", "#808080", "#C0C0C0"];
for (let i = 10; i < 250; i++) { const h = (Math.floor(i / 10) - 1) / 4, v = [255, 165, 127, 76, 38][(i % 10) >> 1], s = i % 2 ? 0.5 : 1, k = Math.floor(h) % 6, f = h - Math.floor(h), p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f)); ACI.push(hx(...[[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][k])); }
ACI.push(...[51, 91, 132, 173, 214, 255].map((x) => hx(x, x, x)));
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
// → [번호, 정확한 색(번호와 다를 때만)]
export function toAci(c) { if (!c || c === "fg") return [7]; const u = c.toUpperCase(), i = ACI.indexOf(u); if (i > 0) return [i]; const a = rgb(u); let best = 7, d = Infinity; ACI.forEach((x, k) => { if (!x || x === "fg") return; const b = rgb(x), e = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; if (e < d) { d = e; best = k; } }); return [best, parseInt(u.slice(1), 16)]; }
