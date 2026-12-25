// 표 서식 · 셀 스타일의 색 정의. 이름(TableStyleMedium2 …)은 파일에 적히는 값이라 그대로 두고, 화면에는 밝게 · 보통 · 어둡게로 보여 준다
import { tint } from "./hub.js";
const AC = ["#000000", "#4472C4", "#ED7D31", "#A5A5A5", "#FFC000", "#5B9BD5", "#70AD47"], CN = ["검정", "파랑", "주황", "회색", "황금색", "하늘색", "녹색"];
const ln = (c, s = 1) => ({ s, cl: { rgb: c } }), bg = (c) => ({ bg: { rgb: c } }), cl = (c) => ({ cl: { rgb: c } });
// 표 서식 한 개 = { 전체, 제목 줄, 줄무늬 1 · 2, 마지막 줄, 양쪽 끝 }
function make(kind, n) {
  const i = (n - 1) % 7, a = AC[i], pale = i ? tint(a, .8) : "#D9D9D9", mid = i ? tint(a, .6) : "#BFBFBF", dark = i ? tint(a, -.25) : "#404040", g = Math.floor((n - 1) / 7), W = "#FFFFFF";
  if (kind === "Light") {
    if (g === 0) return { headerRowStyle: { bl: 1, ...cl(dark), bd: { t: ln(a), b: ln(a) } }, firstRowStyle: { ...bg(pale), ...(i ? {} : {}) }, secondRowStyle: {}, lastRowStyle: { bd: { b: ln(a) } } };
    if (g === 1) return { headerRowStyle: { bl: 1, ...bg(a), ...cl(W) }, firstRowStyle: { bd: { t: ln(a) } }, secondRowStyle: { bd: { t: ln(a) } }, lastRowStyle: { bd: { b: ln(a), t: ln(a) } }, headerColumnStyle: { bd: { l: ln(a) } }, lastColumnStyle: { bd: { r: ln(a) } } };
    return { wholeStyle: { bd: { t: ln(a), b: ln(a), l: ln(a), r: ln(a) } }, headerRowStyle: { bl: 1, bd: { b: ln(a, 8) } }, firstRowStyle: bg(pale), secondRowStyle: {} };
  }
  if (kind === "Medium") {
    if (g === 0) return { headerRowStyle: { bl: 1, ...bg(a), ...cl(W) }, firstRowStyle: { ...bg(pale), bd: { t: ln(mid), b: ln(mid) } }, secondRowStyle: { bd: { t: ln(mid), b: ln(mid) } }, lastRowStyle: { bd: { t: ln(mid), b: ln(mid) } }, headerColumnStyle: { bd: { l: ln(mid) } }, lastColumnStyle: { bd: { r: ln(mid) } } };
    if (g === 1) return { wholeStyle: { bd: { t: ln(W), b: ln(W), l: ln(W), r: ln(W) } }, headerRowStyle: { bl: 1, ...bg(a), ...cl(W), bd: { b: ln(W, 13) } }, firstRowStyle: bg(mid), secondRowStyle: bg(pale) };
    if (g === 2) return { headerRowStyle: { bl: 1, ...bg(a), ...cl(W), bd: { t: ln("#000000", 8), b: ln("#000000", 8) } }, firstRowStyle: bg("#D9D9D9"), secondRowStyle: {}, lastRowStyle: { bd: { b: ln("#000000", 8) } } };
    return { wholeStyle: { bd: { t: ln(mid), b: ln(mid), l: ln(mid), r: ln(mid) } }, headerRowStyle: { bl: 1, ...bg(pale) }, firstRowStyle: bg(mid), secondRowStyle: bg(pale) };
  }
  if (g === 0) return { headerRowStyle: { bl: 1, ...bg("#000000"), ...cl(W), bd: { b: ln(W, 8) } }, firstRowStyle: { ...bg(i ? tint(a, -.25) : "#404040"), ...cl(W) }, secondRowStyle: { ...bg(i ? a : "#737373"), ...cl(W) } };
  const [x, y] = [[0, 0], [2, 1], [4, 3], [6, 5]][n - 8]; return { headerRowStyle: { bl: 1, ...bg(AC[x]), ...cl(W) }, firstRowStyle: bg(tint(y ? AC[y] : "#A6A6A6", y ? .6 : 0)), secondRowStyle: bg(tint(y ? AC[y] : "#D9D9D9", y ? .8 : 0)) };
}
export const TABLES = [["Light", 21, "밝게"], ["Medium", 28, "보통"], ["Dark", 11, "어둡게"]].flatMap(([k, n, t]) => Array.from({ length: n }, (_, i) => ({ name: `TableStyle${k}${i + 1}`, label: `${CN[i % 7]}, 표 서식 ${t} ${i + 1}`, group: t, style: make(k, i + 1) })));
const NB = "~n", plainRows = (s) => ({ ...s, firstRowStyle: { ...s.firstRowStyle, bg: s.secondRowStyle?.bg }, secondRowStyle: { ...s.secondRowStyle } });
// 엔진에 등록하는 목록: 줄무늬를 끈 모양은 이름 뒤에 ~n 을 붙여 따로 둔다
export const THEMES = [...TABLES, ...TABLES.map((t) => ({ name: t.name + NB, style: plainRows(t.style) })), { name: "TableStyleNone", style: {} }].map(({ name, style }) => ({ name, style }));
export const splitTheme = (n) => { const b = String(n || "").endsWith(NB); return { name: b ? n.slice(0, -2) : /^TableStyle(Light|Medium|Dark)\d+$/.test(n) ? n : n === "TableStyleNone" ? "" : "TableStyleMedium2", bands: !b }; };
export const joinTheme = (n, bands) => (!n ? "TableStyleNone" : TABLES.some((t) => t.name === n) ? n + (bands ? "" : NB) : "TableStyleMedium2" + (bands ? "" : NB));

/* 셀 스타일: [이름, 모양] */
const four = (c, s = 1) => ({ t: ln(c, s), b: ln(c, s), l: ln(c, s), r: ln(c, s) });
export const CELLS = [
  ["좋음, 나쁨 및 보통", [["표준", null], ["나쁨", { bg: { rgb: "#FFC7CE" }, cl: { rgb: "#9C0006" } }], ["보통", { bg: { rgb: "#FFEB9C" }, cl: { rgb: "#9C5700" } }], ["좋음", { bg: { rgb: "#C6EFCE" }, cl: { rgb: "#006100" } }]]],
  ["데이터 및 모델", [["경고문", cl("#FF0000")], ["계산", { ...bg("#F2F2F2"), ...cl("#FA7D00"), bl: 1, bd: four("#7F7F7F") }], ["메모", { ...bg("#FFFFCC"), bd: four("#B2B2B2") }], ["설명 텍스트", { it: 1, ...cl("#7F7F7F") }], ["셀 확인", { ...bg("#A5A5A5"), ...cl("#FFFFFF"), bl: 1, bd: four("#3F3F3F", 7) }], ["연결된 셀", { ...cl("#FA7D00"), bd: { b: ln("#FF8001", 7) } }], ["입력", { ...bg("#FFCC99"), ...cl("#3F3F76"), bd: four("#7F7F7F") }], ["출력", { ...bg("#F2F2F2"), ...cl("#3F3F3F"), bl: 1, bd: four("#3F3F3F") }]]],
  ["제목 및 머리글", [["제목", { fs: 18, ...cl("#44546A") }], ["제목 1", { fs: 15, bl: 1, ...cl("#44546A"), bd: { b: ln("#4472C4", 13) } }], ["제목 2", { fs: 13, bl: 1, ...cl("#44546A"), bd: { b: ln("#A2B8E1", 13) } }], ["제목 3", { bl: 1, ...cl("#44546A"), bd: { b: ln("#8EA9DB", 8) } }], ["제목 4", { bl: 1, ...cl("#44546A") }], ["요약", { bl: 1, bd: { t: ln("#4472C4"), b: ln("#4472C4", 7) } }]]],
  ["테마 셀 스타일", [.8, .6, .4, 0].flatMap((t) => AC.slice(1).map((a, i) => [`${t ? Math.round((1 - t) * 100) + "% - " : ""}강조색${i + 1}`, { ...bg(t ? tint(a, t) : a), ...cl(t > .5 ? "#000000" : "#FFFFFF") }]))],
  ["숫자 서식", [["백분율", { n: { pattern: "0%" } }], ["쉼표", { n: { pattern: "#,##0.00" } }], ["쉼표 [0]", { n: { pattern: "#,##0" } }], ["통화", { n: { pattern: '"₩"#,##0.00' } }], ["통화 [0]", { n: { pattern: '"₩"#,##0' } }]]],
];
/* 표시 형식 */
export const W = '"₩"';
export const FMT = [["", "일반", "특정 서식 없음"], ["0.00_ ", "숫자"], [`${W}#,##0`, "통화"], [`_-${W}* #,##0_-;-${W}* #,##0_-;_-${W}* "-"_-;_-@_-`, "회계"], ["yyyy-mm-dd", "간단한 날짜"], ['yyyy"년" m"월" d"일" dddd', "자세한 날짜"], ["[$-412]AM/PM h:mm:ss", "시간"], ["0.00%", "백분율"], ["# ?/?", "분수"], ["0.00E+00", "지수"], ["@", "텍스트"]];
// 모양 글 → 종류 이름 (리본의 형식 상자와 셀 서식 창이 함께 쓴다)
export function kindOf(p) {
  if (!p || p === "General") return "일반"; const f = FMT.find((x) => x[0] === p); if (f) return f[1]; const q = p.replace(/"[^"]*"|\\.|\[[^\]]*\]/g, "");
  if (q.trim() === "@") return "텍스트"; if (/\?\/|#\/\d|\/\d/.test(q) && !/[ymd]/i.test(q)) return "분수"; if (/E\+/i.test(q)) return "지수"; if (/%/.test(q)) return "백분율"; if (/^_-.*\*/.test(p)) return "회계"; if (/[ymd]/i.test(q)) return /yy|d|mmm/i.test(q) || !/h|s/i.test(q) ? "날짜" : "시간"; if (/h|s/i.test(q)) return "시간"; if (/₩|\$|€|£|¥/.test(p)) return "통화"; if (/^[#0,._ ()\-;?]*(\[|$)/.test(q) || /[#0]/.test(q)) return /[^#0,._ ()\-;?]/.test(q.replace(/\s/g, "")) ? "사용자 지정" : "숫자"; return "사용자 지정";
}
