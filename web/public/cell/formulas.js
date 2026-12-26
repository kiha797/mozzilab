// 함수 넣기: 함수 찾기 창 → 인수 창(값 · 결과 미리 보기), 분류별 목록, 수식 표시, 오류 찾기, 다시 계산
import { H, el, Oops, toast, book, sheet, active, sel, one, box, raw, cellNum, formulaAt, put, cellOf, svc, win, choose, rangeIn, ext, setExt, onExt, extent, select, editing, refOf, parseRef, runS, ids } from "./hub.js";
import { redraw } from "./view.js";

const CATS = [["recent", "최근에 사용한 함수"], ["all", "모두"], [0, "재무"], [1, "날짜 및 시간"], [2, "수학/삼각"], [3, "통계"], [4, "찾기/참조 영역"], [5, "데이터베이스"], [6, "텍스트"], [7, "논리"], [8, "정보"], [9, "공학"], [11, "호환성"], [12, "웹"]];
// 표 엔진에만 있고 다른 표 프로그램에는 없는 함수는 보여 주지 않는다 (파일을 옮기면 #NAME? 이 된다)
const OWN = new Set("EPOCHTODATE TO_DATE ROUNDBANK AVERAGE.WEIGHTED MARGINOFERROR REGEXMATCH ISBETWEEN ISDATE ISEMAIL ISURL ARRAY_CONSTRAIN FLATTEN GETPIVOTDATA IMAGE NUMBERSTRING EUROCONVERT CEILING.PRECISE FLOOR.PRECISE ISO.CEILING".split(" "));
const WORD = { SUM: "합계 더하기 총합", AVERAGE: "평균", COUNT: "숫자 개수", COUNTA: "개수 세기 비어 있지 않은", MAX: "최대 최댓값 가장 큰", MIN: "최소 최솟값 가장 작은", IF: "조건 만약", IFS: "여러 조건", IFERROR: "오류 처리", SUMIF: "조건 합계", SUMIFS: "여러 조건 합계", COUNTIF: "조건 개수", COUNTIFS: "여러 조건 개수", AVERAGEIF: "조건 평균", VLOOKUP: "찾기 조회 세로", XLOOKUP: "찾기 조회", HLOOKUP: "찾기 조회 가로", INDEX: "위치 값", MATCH: "위치 찾기", ROUND: "반올림", ROUNDUP: "올림", ROUNDDOWN: "내림 버림", TODAY: "오늘 날짜", NOW: "지금 시간", DATE: "날짜 만들기", DATEDIF: "날짜 차이 기간 나이", EOMONTH: "월말 말일", TEXT: "표시 형식", LEFT: "왼쪽 글자", RIGHT: "오른쪽 글자", MID: "가운데 글자", LEN: "글자 수", TRIM: "공백 제거", SUBSTITUTE: "바꾸기", TEXTJOIN: "글자 합치기 연결", CONCAT: "글자 합치기 연결", UNIQUE: "중복 제거 고유", FILTER: "거르기 필터", SORT: "정렬", RANK: "순위 등수", PMT: "대출 상환 할부", SUBTOTAL: "부분합", SUMPRODUCT: "곱의 합", YEAR: "연도", MONTH: "월", DAY: "일" };
let all = null; const list = () => (all ||= [...svc("IFunctionService").getDescriptions().values()].filter((f) => f.functionType <= 12 && !OWN.has(f.functionName)).sort((a, b) => (a.functionName < b.functionName ? -1 : 1)));
const info = (n) => svc("IFunctionService").getDescriptions().get(String(n).toUpperCase());
let recent = ["SUM", "AVERAGE", "IF", "COUNT", "MAX", "SUMIF", "COUNTIF", "VLOOKUP", "ROUND", "TODAY"]; try { const v = JSON.parse(localStorage.getItem("mz_cell_fn") || "null"); if (Array.isArray(v) && v.length) recent = v.filter((x) => typeof x === "string").slice(0, 10); } catch { /* 저장소 막힘 */ }
const used = (n) => { recent = [n, ...recent.filter((x) => x !== n)].slice(0, 10); try { localStorage.setItem("mz_cell_fn", JSON.stringify(recent)); } catch { /* 저장소 막힘 */ } };
const cap = (s) => s[0].toUpperCase() + s.slice(1), usage = (f) => `${f.functionName}(${(f.functionParameter || []).map((p) => (p.require ? p.name : `[${p.name}]`)).join(", ")}${f.functionParameter?.some((p) => p.repeat) ? ", …" : ""})`;

/* ───────── 어디에 넣을지 ───────── */
const typed = () => { try { return String(H.api._univerInstanceService.getUnit("__INTERNAL_EDITOR__DOCS_NORMAL").getSnapshot().body.dataStream).replace(/\r?\n$/, ""); } catch { return ""; } };
export async function where() { let head = "="; if (editing()) { const t = typed(); await book().endEditingAsync(false); if (/^=/.test(t)) head = t; } return { s: sheet(), ...active(), head }; }
const goBack = (at) => { if (sheet().getSheetId() !== at.s.getSheetId()) book().setActiveSheet(at.s); select(box(at.r, at.c), at.s); };
// 괄호와 따옴표가 맞는지. 안 닫힌 여는 괄호 수를 돌려준다 (짝이 틀리면 -1)
export function depth(t) { let n = 0, q = ""; for (const c of t) { if (q) { if (c === q) q = ""; } else if (c === '"' || c === "'") q = c; else if (c === "(" || c === "{") n++; else if ((c === ")" || c === "}") && --n < 0) return -1; } return q ? -1 : n; }
// 수식 전체가 함수 하나면 이름과 인수로 나눈다
export function split(f) {
  const m = /^=\s*([A-Z_][\w.]*)\(/i.exec(f || ""); if (!m || !info(m[1])) return null; const a = []; let n = 0, q = "", cur = "";
  for (let i = m[0].length; i < f.length; i++) { const c = f[i]; if (q) { cur += c; if (c === q) q = ""; continue; } if (c === '"' || c === "'") q = c; if (c === "(" || c === "{") n++; if (c === ")" || c === "}") { if (!n) { if (f.slice(i + 1).trim()) return null; if (cur.trim() || a.length) a.push(cur.trim()); return { name: m[1].toUpperCase(), args: a }; } n--; } if (c === "," && !n) { a.push(cur.trim()); cur = ""; } else cur += c; }
  return null;
}
// 따옴표 없이 적은 글과 ">=10" 같은 조건에는 따옴표를 붙인다
function quoted(v) {
  v = v.trim(); if (!v || /^["'{]/.test(v)) return v; if (/^(<>|[<>]=?|=)/.test(v)) return `"${v.replace(/"/g, '""')}"`; if (/["()+*/^&=<>%,![\]]/.test(v) || Number.isFinite(+v) || /^(TRUE|FALSE)$/i.test(v) || /^-/.test(v)) return v;
  if (/^\$?[A-Z]{1,3}\$?\d+(:\$?[A-Z]{1,3}\$?\d+)?$|^\$?[A-Z]{1,3}:\$?[A-Z]{1,3}$|^\$?\d+:\$?\d+$/i.test(v) || book().getDefinedName(v)) return v; return `"${v}"`;
}
// 위나 왼쪽에 이어진 숫자 (합계 · 평균의 첫 인수)
function near({ s, r, c }) { const n = (i, j) => i >= 0 && j >= 0 && (Number.isFinite(cellNum(raw(i, j, s))) || !!formulaAt(i, j, s)); let a = r - 1, b = c - 1; if (n(a, c)) { while (n(a - 1, c)) a--; return refOf(box(a, c, r - 1, c)); } if (n(r, b)) { while (n(r, b - 1)) b--; return refOf(box(r, b, r, c - 1)); } return ""; }

/* 넣지 않고 미리 계산한다 */
let line = Promise.resolve();
const calc = (at, fs) => (line = line.then(async () => { const u = book().getId(), s = at.s.getSheetId(); try { const r = await H.api.getFormula().executeFormulas({ [u]: { [s]: { [at.r]: { [at.c]: fs } } } }, 1500); return r[u][s][at.r][at.c].map((x) => x.value); } catch { return fs.map(() => undefined); } }));
const show = (v) => { const f = (x) => (x == null ? "" : typeof x === "boolean" ? (x ? "TRUE" : "FALSE") : typeof x === "number" ? String(+x.toPrecision(12)) : /^#[A-Z/0!?]+$/.test(x) ? x : `"${x}"`); if (v === undefined) return ""; if (!Array.isArray(v)) return f(v); const l = v.map((r) => (Array.isArray(r) ? r : [r]).map((x) => f(x) || "0").join(", ")); return `{${l.slice(0, 6).join("; ")}${l.length > 6 ? " …" : ""}}`.slice(0, 90); };

/* ───────── 인수 창 ───────── */
async function argsDialog(at, f, have) {
  const base = f.functionParameter || [], ps = [...base], v = [...(have || [])], again = base.filter((p) => p.repeat); if (!have && /^(SUM|AVERAGE|COUNT|COUNTA|MAX|MIN|PRODUCT|MEDIAN|STDEV(\.[SP])?|VAR(\.[SP])?)$/.test(f.functionName)) v[0] = near(at);
  const grow = () => { if (!again.length || ps.length > 60) return false; const k = (ps.length - base.length) / again.length + 1; for (const p of again) ps.push({ ...p, name: p.name.replace(/\d+$/, (d) => +d + k * (/\d$/.test(base[0].name) && again.length === 1 ? 1 : 1)), require: 0 }); return true; };
  while (v.length > ps.length && grow()); const rows = el("div", { class: "fxargs" }), tip = el("p", { class: "fxtip" }), res = el("b", {}), vals = [];
  const formula = () => { let n = v.length; while (n && !(v[n - 1] || "").trim()) n--; const l = Array.from({ length: n }, (_, i) => quoted(v[i] || "")), h = at.head === "=" ? "=" : at.head; let t = `${h}${f.functionName}(${l.join(",")})`; const d = depth(t); return d > 0 ? t + ")".repeat(d) : t; };
  let turn = 0; const preview = async () => { const k = ++turn, q = v.map((x) => quoted(x || "")), ok = q.map((x) => !!x && depth(x) === 0 && !/[+\-*/^&=<>,(]$/.test(x)), need = base.every((p, i) => !p.require || q[i]), full = formula(), fine = need && q.every((x, i) => !x || ok[i]), fs = [fine ? full : "=0", ...q.map((x, i) => (ok[i] ? "=" + x : "=0"))], r = await calc(at, fs); if (k !== turn) return; vals.forEach((n, i) => { n.textContent = q[i] ? "= " + (ok[i] ? show(r[i + 1]) : "고쳐 주세요") : ""; }); res.textContent = fine ? show(r[0]) : ""; };
  const add = (i) => {
    const p = ps[i], w = rangeIn(v[i] || "", { home: at.s }), n = el("em", {}); vals[i] = n; let t; const on = () => { v[i] = w.input.value; if (i >= ps.length - again.length && v[i].trim() && grow()) { for (let j = rows.children.length; j < ps.length; j++) add(j); } clearTimeout(t); t = setTimeout(preview, 250); };
    w.input.addEventListener("input", on); w.input.addEventListener("change", on); w.input.addEventListener("focus", () => { tip.replaceChildren(el("b", {}, cap(p.name)), " " + p.detail); }); w.input.setAttribute("aria-label", cap(p.name));
    rows.append(el("label", { class: "fxarg" }, el("span", { class: p.require ? "need" : "", title: p.require ? "꼭 적어야 해요" : "비워도 돼요" }, cap(p.name)), w, n));
  };
  ps.forEach((_, i) => add(i)); tip.replaceChildren(el("b", {}, cap(ps[0].name)), " " + ps[0].detail); const body = el("div", {}, el("h3", {}, f.functionName), el("p", { class: "fxabs" }, f.abstract || f.description), rows, tip, el("p", { class: "fxres" }, "수식 결과 = ", res)); preview();
  const ok = await win("함수 인수", body, [["확인", () => { const miss = base.findIndex((p, i) => p.require && !(v[i] || "").trim()); if (miss >= 0) { rows.querySelectorAll("input")[miss]?.focus(); throw new Oops(`${cap(base[miss].name)} 칸을 채워 주세요.`); } if (v.some((x) => x && depth(quoted(x)) !== 0)) throw new Oops("괄호나 따옴표의 짝이 맞지 않는 칸이 있어요."); return true; }, "main"], ["취소", null]], { wide: 600 });
  goBack(at); return ok ? formula() : null;
}
async function start(at, name, have) {
  const f = info(name); if (!f) throw new Oops("없는 함수예요: " + name); let t; if (!f.functionParameter?.length) { t = `${at.head}${f.functionName}()`; const d = depth(t); if (d > 0) t += ")".repeat(d); } else t = await argsDialog(at, f, have);
  if (!t) return; used(f.functionName); const now = /^(TODAY|NOW)$/.test(f.functionName) && !at.s.getRange(at.r, at.c).getNumberFormat?.() ? { s: { n: { pattern: f.functionName === "NOW" ? "yyyy-mm-dd h:mm" : "yyyy-mm-dd" } } } : {}; await put({ [at.r]: { [at.c]: { ...cellOf(t), ...now } } }, at.s);
}
export const useFn = async (name) => start(await where(), name);

/* ───────── 함수 찾기 창 ───────── */
export async function insertFn() {
  const at = await where(), old = at.head === "=" ? split(formulaAt(at.r, at.c)) : null; if (old) return start(at, old.name, old.args);
  let cat = "recent", q = "", pick = null; const box1 = el("div", { class: "fxlist", role: "listbox", tabindex: "0", "aria-label": "함수 선택" }), what = el("div", { class: "fxwhat" });
  const found = () => { const k = q.trim().toLowerCase(); if (k) { const ws = k.split(/\s+/), rank = (f) => { const n = f.functionName.toLowerCase(), w = WORD[f.functionName] || "", d = (f.abstract || "") + " " + f.description; if (n === k) return 0; if (n.startsWith(k)) return 1; if (ws.every((x) => w.includes(x))) return 2; if (n.includes(k)) return 3; return ws.every((x) => (f.abstract || "").toLowerCase().includes(x)) ? 4 : ws.every((x) => (d + w).toLowerCase().includes(x)) ? 5 : 9; }; return list().map((f) => [rank(f), f]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0] || a[1].functionName.length - b[1].functionName.length).map(([, f]) => f); } return cat === "recent" ? recent.map(info).filter(Boolean) : cat === "all" ? list() : list().filter((f) => f.functionType === +cat); };
  const mark = (f) => { pick = f || null; for (const b of box1.children) { const on = b.dataset.n === f?.functionName; b.setAttribute("aria-selected", String(on)); if (on) b.scrollIntoView({ block: "nearest" }); } what.replaceChildren(...(f ? [el("b", {}, usage(f)), el("p", {}, f.abstract || ""), f.description && f.description !== f.abstract ? el("p", { class: "sub" }, f.description) : ""] : [el("p", {}, "찾는 함수가 없어요. 하고 싶은 일을 짧게 적어 보세요. 예: 조건 합계")])); };
  const draw = () => { const l = found(); box1.replaceChildren(...l.map((f) => el("div", { role: "option", "data-n": f.functionName, onclick: () => mark(f), ondblclick: () => box1.closest("dialog").querySelector(".end .main").click() }, f.functionName))); mark(l[0]); };
  const find = el("input", { class: "in", type: "search", placeholder: "하고 싶은 일이나 함수 이름 (예: 조건 합계, VLOOKUP)", "aria-label": "함수 검색", autofocus: true, oninput: () => { q = find.value; if (q.trim() && cat !== "all") sel1.value = cat = "all"; draw(); } }), sel1 = choose(CATS, cat, (v) => { cat = v; q = find.value = ""; draw(); }); sel1.setAttribute("aria-label", "범주 선택");
  const step = (e) => { const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[e.key]; if (!d) { if (e.key === "Enter" && e.currentTarget === box1) { e.preventDefault(); box1.closest("dialog").querySelector(".end .main").click(); } return; } e.preventDefault(); const l = [...box1.children], i = l.findIndex((b) => b.dataset.n === pick?.functionName), t = l[Math.max(0, Math.min(l.length - 1, i + d))]; if (t) mark(info(t.dataset.n)); }; find.addEventListener("keydown", step); box1.addEventListener("keydown", step); draw();
  if (await win("함수 삽입", el("div", { class: "fxdlg" }, find, el("label", { class: "fxcat" }, el("span", {}, "범주 선택"), sel1), box1, what), [["확인", () => { if (!pick) throw new Oops("함수를 골라 주세요."); return true; }, "main"], ["취소", null]], { wide: 520 })) return start(at, pick.functionName);
}
const items = (l) => l.map((f) => ({ t: f.functionName, tip: `${usage(f)}\n${f.abstract || ""}`, on: () => useFn(f.functionName) })), last = [null, { t: "함수 삽입…", ic: "fx", key: "Shift+F3", on: insertFn }];
export const catMenu = (k) => () => [...items(list().filter((f) => f.functionType === k)), ...last], recentMenu = () => [...items(recent.map(info).filter(Boolean)), ...last];
export const moreMenu = () => [["통계", 3], ["공학", 9], ["정보", 8], ["데이터베이스", 5], ["웹", 12], ["호환성", 11]].map(([t, k]) => ({ t, sub: () => items(list().filter((f) => f.functionType === k)), cls: "fnm" })).concat(last);

/* ───────── 수식 표시 · 오류 찾기 · 계산 ───────── */
export const formulasOn = () => !!ext().showf, toggleFormulas = () => setExt("showf", formulasOn() ? null : 1);
export function watchFormulas() {
  svc("SheetInterceptorService").intercept(H.IN.INTERCEPTOR_POINT.CELL_CONTENT, { id: "mz-showf", priority: 200, effect: H.IN.InterceptorEffectEnum.Value, handler: (cell, at, next) => { const o = next(cell); if (!at.worksheet?.getConfig?.().custom?.mz?.showf) return o; const x = at.worksheet.getCellRaw(at.row, at.col); if ((!x?.f && !x?.si) || (x.custom?.h && at.worksheet.getConfig().custom.mz.protect)) return o; const t = formulaAt(at.row, at.col, book().getSheetBySheetId(at.subUnitId)); return { ...o, v: t, t: 1, p: null }; } });
  onExt((p) => { if (p.key === "showf") redraw(); });
}
export function nextError() {
  const s = sheet(), e = extent(s), a = active(), l = []; for (let r = 0; r <= e.endRow; r++) for (let c = 0; c <= e.endColumn; c++) if (/^#(N\/A|VALUE!|REF!|DIV\/0!|NUM!|NAME\?|NULL!|SPILL!|CALC!)$/.test(raw(r, c, s)?.v)) l.push([r, c]);
  if (!l.length) { toast("이 시트에는 오류가 있는 수식이 없어요."); return; } const n = l.find(([r, c]) => r > a.r || (r === a.r && c > a.c)) || l[0], v = raw(n[0], n[1], s).v, why = { "#N/A": "찾는 값이 없어요", "#VALUE!": "숫자 자리에 글자가 들어 있어요", "#REF!": "지워진 칸을 가리켜요", "#DIV/0!": "0이나 빈 칸으로 나눴어요", "#NUM!": "계산할 수 없는 숫자예요", "#NAME?": "함수나 이름을 잘못 적었어요", "#SPILL!": "결과를 펼칠 자리에 다른 값이 있어요" }[v] || "수식을 확인해 주세요";
  select(box(...n), s); s.scrollToCell(Math.max(0, n[0] - 5), Math.max(0, n[1] - 3)); toast(`${refOf(box(...n))} ${v} · ${why} (모두 ${l.length}개)`);
}
export const calcNow = () => { H.api.getFormula().executeCalculation(); };
