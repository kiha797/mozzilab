// 발표 자료의 바탕: 테마 색, 새 슬라이드 모양, 글 다루기. 좌표는 1280×720 기준 화소, 글자 크기는 포인트(pt)
export const uid = () => Math.random().toString(36).slice(2, 9);
export const PT = 4 / 3;
export const FONTS = ["맑은 고딕", "굴림", "돋움", "바탕", "궁서", "나눔고딕", "나눔명조", "Pretendard", "Arial", "Calibri", "Tahoma", "Verdana", "Georgia", "Times New Roman", "Courier New"];
export const THEMES = [
  { id: "indigo", name: "인디고", bg: "#FFFFFF", bg2: "#EEF0FF", ink: "#0F172A", sub: "#475569", a: ["#4F5BFF", "#14B8A6", "#F59E0B", "#EF4444", "#8B5CF6", "#0EA5E9"], font: "맑은 고딕" },
  { id: "night", name: "밤하늘", bg: "#0F172A", bg2: "#1E293B", ink: "#F8FAFC", sub: "#B6C2D4", a: ["#818CF8", "#2DD4BF", "#FBBF24", "#F87171", "#C084FC", "#38BDF8"], font: "맑은 고딕" },
  { id: "forest", name: "숲", bg: "#FBFDF9", bg2: "#E7F2E4", ink: "#1C2B1F", sub: "#4F6354", a: ["#2F7D4F", "#A3B72C", "#D98324", "#B5473C", "#3B7F8C", "#7A5C99"], font: "맑은 고딕" },
  { id: "sunset", name: "노을", bg: "#FFFBF7", bg2: "#FFE9DB", ink: "#3A2420", sub: "#7B5B52", a: ["#E2572B", "#F2A33A", "#B8336A", "#5B7DB1", "#6A994E", "#8D6A9F"], font: "맑은 고딕" },
  { id: "ocean", name: "바다", bg: "#F7FBFF", bg2: "#DCEBFA", ink: "#0B2545", sub: "#47617F", a: ["#1366B8", "#13A3B5", "#F4B942", "#E4572E", "#5E60CE", "#48BFE3"], font: "맑은 고딕" },
  { id: "mono", name: "흑백", bg: "#FFFFFF", bg2: "#F1F1F1", ink: "#111111", sub: "#555555", a: ["#111111", "#666666", "#999999", "#C62828", "#1565C0", "#2E7D32"], font: "맑은 고딕" },
];
// 색: "#RRGGBB" 또는 테마를 따라가는 이름("t:a0" 등)
export const col = (c, th) => (!c || c === "none" ? "transparent" : c.startsWith("t:") ? (c[2] === "a" ? th.a[+c[3]] : th[c.slice(2)]) || "#000000" : c);
export const run = (t, o = {}) => ({ t, ...o });
export const para = (t, o = {}, r = {}) => ({ ...o, r: [run(t, r)] });
// 글 상자 만들기: d = 바탕 글 모양
export const text = (t, d = {}, o = {}) => ({ d: { sz: 18, c: "t:ink", ...d }, va: "t", in: [9.6, 4.8, 9.6, 4.8], p: (Array.isArray(t) ? t : [t]).map((x) => (typeof x === "string" ? para(x) : x)), ...o });
export const item = (type, x, y, w, h, o = {}) => ({ id: uid(), type, x, y, w, h, ...o });

const title = (x, y, w, h, o = {}, d = {}) => item("text", x, y, w, h, { ph: "title", hint: "제목을 입력하세요", tx: text("", { sz: 32, b: 1, ...d }, { va: "m", fit: "shrink", ...o }) });
const body = (x, y, w, h, ph = "body", d = {}) => item("text", x, y, w, h, { ph, hint: "내용을 입력하세요", tx: text([{ bu: "dot", r: [run("")] }], { sz: 20, ...d }, { fit: "shrink" }) });
const bar = (x, y, w, h, c = "t:a0") => item("shape", x, y, w, h, { shape: "rect", fill: c, tx: text("", { al: "c", c: "#FFFFFF" }, { va: "m" }) });
export const LAYOUTS = [
  ["title", "제목", () => [bar(0, 0, 24, 720), title(110, 220, 1060, 130, { va: "b" }, { sz: 48 }), item("text", 110, 366, 1060, 70, { ph: "sub", hint: "부제목 · 이름 · 날짜", tx: text("", { sz: 22, c: "t:sub" }, { fit: "shrink" }) }), bar(120, 356, 90, 5)]],
  ["body", "제목 + 내용", () => [title(70, 44, 1140, 84), bar(80, 128, 60, 4), body(70, 160, 1140, 500)]],
  ["two", "제목 + 두 칸", () => [title(70, 44, 1140, 84), bar(80, 128, 60, 4), body(70, 160, 555, 500), body(655, 160, 555, 500, "body2")]],
  ["picture", "글 + 그림 자리", () => [title(70, 44, 560, 110), body(70, 170, 560, 490), item("shape", 690, 60, 530, 600, { shape: "roundRect", adj: [0.04], fill: "t:bg2", tx: text("여기에 그림을 넣으세요", { al: "c", c: "t:sub", sz: 16 }, { va: "m" }), slot: "image" })]],
  ["section", "구역 나누기", () => [bar(0, 0, 1280, 720, "t:a0"), title(110, 270, 1060, 110, { va: "m" }, { sz: 44, c: "#FFFFFF" }), item("text", 110, 384, 1060, 60, { ph: "sub", hint: "설명", tx: text("", { sz: 20, c: "#E8EAFF" }, { fit: "shrink" }) })]],
  ["big", "큰 문장", () => [item("text", 130, 230, 1020, 200, { ph: "title", hint: "핵심 문장 한 줄", tx: text("", { sz: 40, b: 1, al: "c", c: "t:a0" }, { va: "m", fit: "shrink" }) }), item("text", 230, 440, 820, 80, { ph: "sub", hint: "덧붙이는 설명", tx: text("", { sz: 20, al: "c", c: "t:sub" }, { fit: "shrink" }) })]],
  ["only", "제목만", () => [title(70, 44, 1140, 84), bar(80, 128, 60, 4)]],
  ["blank", "빈 화면", () => []],
];
export const newSlide = (k = "body") => ({ id: uid(), bg: { c: "t:bg" }, items: (LAYOUTS.find((l) => l[0] === k) || LAYOUTS[1])[2](), notes: "", tr: "none" });
export const newDoc = () => ({ w: 1280, h: 720, theme: structuredClone(THEMES[0]), slides: [newSlide("title")] });
export const newTable = (rows, cols, x, y, w) => item("table", x, y, w, rows * 44, { cols: Array(cols).fill(w / cols), rows: Array(rows).fill(44), cells: Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, () => cell("", r === 0))) });
export const cell = (t, head) => ({ tx: text(t, { sz: 14, ...(head ? { b: 1, c: "#FFFFFF", al: "c" } : {}) }, { va: "m", in: [9.6, 4.8, 9.6, 4.8] }), fill: head ? "t:a0" : "t:bg", line: "#CBD5E1" });

/* ───────── 글 고치기: 자리는 [문단, 글자 위치] ───────── */
export const plen = (p) => p.r.reduce((n, r) => n + r.t.length, 0);
export const plainText = (tx) => tx.p.map((p) => p.r.map((r) => r.t).join("")).join("\n");
export const isEmpty = (tx) => !tx || tx.p.every((p) => plen(p) === 0);
const same = (a, b) => { const k = new Set([...Object.keys(a), ...Object.keys(b)]); k.delete("t"); for (const x of k) if (a[x] !== b[x]) return false; return true; };
export const tidy = (p) => { const o = []; for (const r of p.r) { if (o.length && same(o.at(-1), r)) o.at(-1).t += r.t; else if (r.t || !o.length) { if (o.length === 1 && !o[0].t) o.pop(); o.push({ ...r }); } } p.r = o.length ? o : [run("")]; return p; };
export function splitAt(p, off) { let n = 0; for (let i = 0; i < p.r.length; i++) { const r = p.r[i]; if (off <= n) return i; if (off < n + r.t.length) { p.r.splice(i, 1, { ...r, t: r.t.slice(0, off - n) }, { ...r, t: r.t.slice(off - n) }); return i + 1; } n += r.t.length; } return p.r.length; }
// 고른 범위(없으면 전체)의 글자 모양 바꾸기. v 가 undefined 면 그 모양을 지운다
export function formatRuns(tx, props, range) {
  const put = (r) => { for (const [k, v] of Object.entries(props)) v === undefined || v === tx.d[k] || (!v && !tx.d[k]) ? delete r[k] : (r[k] = v); };
  if (!range) { for (const [k, v] of Object.entries(props)) v === undefined ? delete tx.d[k] : (tx.d[k] = v); for (const p of tx.p) { for (const r of p.r) for (const k of Object.keys(props)) delete r[k]; tidy(p); } return; }
  const [a, b] = range; for (let i = a[0]; i <= b[0]; i++) { const p = tx.p[i], s = i === a[0] ? a[1] : 0, e = i === b[0] ? b[1] : plen(p); if (!plen(p)) { p.r.forEach(put); continue; } if (s === e) continue; const j = splitAt(p, e), k = splitAt(p, s); const grow = p.r.length; void j; let n = 0; for (const r of p.r) { if (n >= s && n + r.t.length <= e && r.t) put(r); n += r.t.length; } void k; void grow; tidy(p); }
}
export const formatParas = (tx, props, range) => tx.p.forEach((p, i) => { if (range && (i < range[0][0] || i > range[1][0])) return; for (const [k, v] of Object.entries(props)) v === undefined ? delete p[k] : (p[k] = v); });
// 지금 고른 글의 모양 (막대에 표시)
export function styleAt(tx, range) { const p = tx.p[range ? range[0][0] : 0] || tx.p[0]; let n = 0, r = p.r[0]; const at = range ? range[0][1] + (range[0][0] === range[1][0] && range[0][1] === range[1][1] ? 0 : 0.5) : 0; for (const x of p.r) { r = x; n += x.t.length; if (at <= n && x.t) break; } return { ...tx.d, ...r, al: p.al || tx.d.al || "l", bu: p.bu, lv: p.lv || 0, lh: p.lh || 1 }; }
