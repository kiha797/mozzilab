// 바로 쓰는 서식. 모두 직접 만든 표
const LINE = { s: 1, cl: { rgb: "#cbd5e1" } }, BOX = { t: LINE, r: LINE, b: LINE, l: LINE }, HEAD = { bg: { rgb: "#4F5BFF" }, cl: { rgb: "#FFFFFF" }, bl: 1, ht: 2, vt: 2, bd: BOX }, TITLE = { fs: 20, bl: 1, ht: 2, vt: 2 }, SUM = { bg: { rgb: "#EEF0FF" }, bl: 1, bd: BOX, vt: 2 }, CELL = { bd: BOX, vt: 2 };
const won = { n: { pattern: "#,##0" } }, day = { n: { pattern: "yyyy-mm-dd" }, ht: 2 }, pct = { n: { pattern: "0.0%" } };
const wrap = (name, sheets) => ({ id: "t", name, appVersion: "1", locale: "koKR", styles: {}, defaultStyle: { ff: "맑은 고딕", fs: 11 }, resources: [], sheetOrder: sheets.map((_, i) => "s" + (i + 1)), sheets: Object.fromEntries(sheets.map((s, i) => ["s" + (i + 1), { id: "s" + (i + 1), rowCount: 500, columnCount: 26, defaultRowHeight: 24, defaultColumnWidth: 88, showGridlines: 0, ...s }])) });
// 칸 채우기: put(줄, 칸, 값 또는 "=수식", 모양)
function grid() { const d = {}; return { d, put(r, c, v, s) { const o = { s }; if (typeof v === "string" && v[0] === "=") o.f = v; else if (v !== "" && v != null) { o.v = v; o.t = typeof v === "number" ? 2 : 1; } (d[r] ||= {})[c] = o; } }; }
const cols = (...w) => Object.fromEntries(w.map((x, i) => [i, { w: x }])), today = () => Math.floor(Date.now() / 86400000 + 9 / 24) + 25569;
const freeze = (y) => ({ xSplit: 0, ySplit: y, startRow: y, startColumn: -1 });

export const TEMPLATES = [
  { name: "견적서", make() {
    const g = grid(), N = 12, F = 7; g.put(0, 0, "견 적 서", TITLE);
    [["견적일", "=TODAY()"], ["받는 분", ""], ["제목", ""]].forEach(([a, b], i) => { g.put(2 + i, 0, a, { ...CELL, bg: { rgb: "#F1F5F9" }, ht: 2 }); g.put(2 + i, 1, b, { ...CELL, ...(i ? {} : { ...day, ht: 1 }) }); g.put(2 + i, 2, "", CELL); });
    [["상호", ""], ["대표자", ""], ["연락처", ""]].forEach(([a, b], i) => { g.put(2 + i, 3, a, { ...CELL, bg: { rgb: "#F1F5F9" }, ht: 2 }); for (const c of [4, 5]) g.put(2 + i, c, b, CELL); });
    ["번호", "품목", "수량", "단가", "공급가액", "세액"].forEach((h, c) => g.put(F - 1, c, h, HEAD));
    for (let i = 0; i < N; i++) { const r = F + i, n = r + 1; g.put(r, 0, i + 1, { ...CELL, ht: 2 }); g.put(r, 1, "", CELL); g.put(r, 2, "", { ...CELL, ...won }); g.put(r, 3, "", { ...CELL, ...won }); g.put(r, 4, `=IF(C${n}*D${n}=0,"",C${n}*D${n})`, { ...CELL, ...won }); g.put(r, 5, `=IF(E${n}="","",ROUND(E${n}*0.1,0))`, { ...CELL, ...won }); }
    const e = F + N; g.put(e, 0, "소계", { ...SUM, ht: 2 }); for (const c of [1, 2, 3]) g.put(e, c, "", SUM); g.put(e, 4, `=SUM(E${F + 1}:E${e})`, { ...SUM, ...won }); g.put(e, 5, `=SUM(F${F + 1}:F${e})`, { ...SUM, ...won });
    g.put(e + 1, 0, "합계 (세액 포함)", { ...HEAD }); for (const c of [1, 2, 3, 5]) g.put(e + 1, c, "", HEAD); g.put(e + 1, 4, `=E${e + 1}+F${e + 1}`, { ...HEAD, ...won, ht: 3 });
    const m = (a, b, c, d) => ({ startRow: a, startColumn: b, endRow: c, endColumn: d });
    return wrap("견적서", [{ name: "견적서", cellData: g.d, rowData: { 0: { h: 48 } }, columnData: cols(76, 230, 72, 96, 116, 96), mergeData: [m(0, 0, 0, 5), ...[2, 3, 4].flatMap((r) => [m(r, 1, r, 2), m(r, 4, r, 5)]), m(e, 0, e, 3), m(e + 1, 0, e + 1, 3), m(e + 1, 4, e + 1, 5)] }]);
  } },
  { name: "판매 마진 계산표", make() {
    const g = grid(); g.put(0, 0, "판매 마진 계산표", { ...TITLE, ht: 1 }); g.put(1, 0, "노란 칸에 숫자를 넣으면 순이익과 마진율이 계산돼요.", { cl: { rgb: "#64748B" } });
    ["상품명", "판매가", "매입가", "수수료율", "배송비", "광고비", "수수료", "순이익", "마진율"].forEach((h, c) => g.put(3, c, h, HEAD));
    const Y = { ...CELL, bg: { rgb: "#FFFBEB" } }; for (let i = 0; i < 20; i++) { const r = 4 + i, n = r + 1, ex = i ? [] : ["예시 상품", 19900, 8500, 0.108, 3000, 1000]; for (let c = 0; c < 6; c++) g.put(r, c, ex[c] ?? "", { ...Y, ...(c === 3 ? pct : c ? won : {}) }); g.put(r, 6, `=IF(B${n}="","",ROUND(B${n}*D${n},0))`, { ...CELL, ...won }); g.put(r, 7, `=IF(B${n}="","",B${n}-C${n}-E${n}-F${n}-G${n})`, { ...CELL, ...won, bl: 1 }); g.put(r, 8, `=IF(B${n}="","",H${n}/B${n})`, { ...CELL, ...pct }); }
    return wrap("판매 마진 계산표", [{ name: "마진", cellData: g.d, rowData: { 0: { h: 40 } }, columnData: cols(200, 92, 92, 80, 80, 80, 88, 96, 80), freeze: freeze(4) }]);
  } },
  { name: "가계부", make() {
    const g = grid(); ["날짜", "구분", "항목", "내용", "들어온 돈", "나간 돈", "남은 돈"].forEach((h, c) => g.put(2, c, h, HEAD)); g.put(0, 0, "가계부", { ...TITLE, ht: 1 }); g.put(0, 3, "합계", { ...SUM, ht: 2 }); g.put(0, 4, "=SUM(E4:E203)", { ...SUM, ...won }); g.put(0, 5, "=SUM(F4:F203)", { ...SUM, ...won }); g.put(0, 6, "=E1-F1", { ...SUM, ...won });
    const t = today(), ex = [[t, "수입", "급여", "월급", 3000000, ""], [t, "지출", "식비", "장보기", "", 45000]]; for (let i = 0; i < 200; i++) { const r = 3 + i, n = r + 1, e = ex[i] || []; for (let c = 0; c < 6; c++) g.put(r, c, e[c] ?? "", { ...CELL, ...(c === 0 ? day : c > 3 ? won : {}) }); g.put(r, 6, `=IF(AND(E${n}="",F${n}=""),"",SUM(E$4:E${n})-SUM(F$4:F${n}))`, { ...CELL, ...won }); }
    const s = grid(); ["항목", "나간 돈"].forEach((h, c) => s.put(0, c, h, HEAD)); ["식비", "주거", "교통", "통신", "생활용품", "의료", "교육", "여가", "기타"].forEach((x, i) => { s.put(i + 1, 0, x, CELL); s.put(i + 1, 1, `=SUMIFS(내역!F$4:F$203,내역!C$4:C$203,A${i + 2})`, { ...CELL, ...won }); }); s.put(10, 0, "합계", SUM); s.put(10, 1, "=SUM(B2:B10)", { ...SUM, ...won });
    return wrap("가계부", [{ name: "내역", cellData: g.d, rowData: { 0: { h: 40 } }, columnData: cols(104, 72, 100, 200, 110, 110, 120), freeze: freeze(3) }, { name: "항목별 합계", cellData: s.d, columnData: cols(120, 120) }]);
  } },
];
