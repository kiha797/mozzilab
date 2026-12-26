// 검토 탭: 메모 모아 보기 · 시트 보호 · 통합 문서 보호. 보호 설정은 ext.protect 와 문서 custom.protect 에 두고, 화면에서도 실제로 막는다
import { H, el, Oops, toast, book, sheet, sel, sels, active, box, raw, clip, inside, run, ids, svc, ext, onExt, win, field, check, text, select, group, safe, refOf, endEdit, focusGrid } from "./hub.js";
import { openPane, closePane, paneId } from "./pane.js";
import { noteList } from "./home.js";
import { note as openNote } from "./insert.js";
import { rend } from "./geo.js";
import { LOCKS } from "./xlsx-more.js";

const NAME = ["잠긴 셀 선택", "잠금 해제된 셀 선택", "셀 서식", "열 서식", "행 서식", "열 삽입", "행 삽입", "하이퍼링크 삽입", "열 삭제", "행 삭제", "정렬", "자동 필터 사용", "피벗 테이블 사용", "개체 편집", "시나리오 편집"];
/* ───────── 암호: 원래 글은 남기지 않고 확인용 값(해시)만 만든다. 다른 표 프로그램과 같은 방식 ───────── */
const b64 = (u) => btoa(String.fromCharCode(...u)), un64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
async function digest(pw, { alg = "SHA-512", salt, spin }) {
  const t = new Uint8Array(pw.length * 2); [...Array(pw.length)].forEach((_, i) => { const c = pw.charCodeAt(i); t[i * 2] = c & 255; t[i * 2 + 1] = c >> 8; }); const s = un64(salt), one = new Uint8Array(s.length + t.length); one.set(s); one.set(t, s.length); let h = new Uint8Array(await crypto.subtle.digest(alg, one)); const b = new Uint8Array(h.length + 4), v = new DataView(b.buffer); for (let i = 0; i < spin; i++) { b.set(h); v.setUint32(h.length, i, true); h = new Uint8Array(await crypto.subtle.digest(alg, b)); } return b64(h);
}
const old16 = (pw) => { let h = 0; for (let i = pw.length - 1; i >= 0; i--) { h = ((h >> 14) & 1) | ((h << 1) & 0x7fff); h ^= pw.charCodeAt(i); } h = ((h >> 14) & 1) | ((h << 1) & 0x7fff); return (h ^ pw.length ^ 0xce4b).toString(16).toUpperCase().padStart(4, "0"); };
export async function makeKey(pw) { if (!pw) return null; const k = { alg: "SHA-512", salt: b64(crypto.getRandomValues(new Uint8Array(16))), spin: 100000 }; return { ...k, hash: await digest(pw, k) }; }
export async function matches(pw, k) { if (!k) return true; if (k.pw) return old16(pw) === String(k.pw).toUpperCase().padStart(4, "0"); try { return (await digest(pw, k)) === k.hash; } catch { throw new Oops("이 파일의 암호 방식은 모찌셀에서 확인할 수 없어요. 처음 보호한 프로그램에서 풀어 주세요."); } }
const pwIn = (on, o = {}) => text("", on, { type: "password", autocomplete: "new-password", ...o });
async function askNew(pw) { if (!pw) return true; let v = ""; const i = pwIn((x) => { v = x; }, { autofocus: true }); return win("암호 확인", el("div", {}, field("암호를 한 번 더 입력하세요", i), el("p", { class: "pinfo" }, "암호를 잊으면 보호를 풀 수 없어요. 꼭 따로 적어 두세요.")), [["확인", () => { if (v !== pw) throw new Oops("암호가 서로 달라요."); }, "main"], ["취소", null]]); }
async function askOld(title, k) { if (!k) return true; let v = ""; const i = pwIn((x) => { v = x; }, { autofocus: true, autocomplete: "off" }); return win(title, field("암호", i), [["확인", async () => { if (!(await matches(v, k))) { i.select(); throw new Oops("암호가 맞지 않아요. 대문자와 한/영 키를 확인해 주세요."); } }, "main"], ["취소", null]]); }

/* ───────── 켜고 끄기 ───────── */
export const locked = (s = sheet()) => ext(s.getSheetId()).protect || null, bookLock = () => book().getWorkbook().getSnapshot().custom?.protect || null;
// 보호는 되돌리기로 풀리면 안 된다: 되돌리기에 남기지 않고, 그 전 기록도 비운다
const store = (value, sid) => { free++; try { svc("ICommandService").syncExecuteCommand("sheet.mutation.mz-set", { ...ids(sid), key: "protect", value }); } finally { free--; } svc("IUndoRedoService").clearUndoRedo(book().getId()); };
// 막힌 입력(글자 · Enter)이 입력 자리에 남아 다음 글에 섞이지 않게, 다른 칸에 다녀와 비운다
let stale = false;
function wipe(s) { if (!stale) return; stale = false; const r = sel(), a = active(); select(box(a.r ? 0 : 1, a.c), s); setTimeout(() => { if (sheet().getSheetId() === s.getSheetId()) select(r, s); }, 60); }
export async function protectSheet() {
  await endEdit(); const s = sheet(), p = locked(s); if (p) { if (await askOld("시트 보호 해제", p.key)) { store(null, s.getSheetId()); wipe(s); toast("시트 보호를 풀었어요."); H.on.show?.(); } return; }
  let pw = ""; const a = Object.fromEntries(LOCKS.map((k, i) => [k, i < 2])); const r = await win("시트 보호", el("div", {}, el("p", {}, "잠긴 칸의 내용을 고치지 못하게 해요. 고칠 수 있게 둘 칸은 먼저 셀 서식의 「보호」에서 잠금을 풀어 두세요."), field("시트 보호 해제 암호 (안 적어도 돼요)", pwIn((v) => { pw = v; })), el("h3", {}, "이 시트를 쓰는 모든 사람이 할 수 있는 일"), el("div", { class: "pick" }, LOCKS.map((k, i) => check(NAME[i], a[k], (v) => { a[k] = v; if (k === LOCKS[0] && v) sync(1, true); if (k === LOCKS[1] && !v) sync(0, false); })))), [["확인", async () => { if (!(await askNew(pw))) return false; }, "main"], ["취소", null]]); if (!r) return;
  const allow = {}; LOCKS.forEach((k, i) => { if (i < 2 ? !a[k] : a[k]) allow[k] = i < 2 ? 0 : 1; }); toast("보호하는 중…"); store({ allow, key: await makeKey(pw) }, s.getSheetId()); toast("시트를 보호했어요. 잠긴 칸은 고칠 수 없어요."); H.on.show?.();
  function sync(i, v) { a[LOCKS[i]] = v; const b = document.querySelectorAll("dialog[open] .pick input")[i]; if (b) b.checked = v; }
}
export async function protectBook() {
  await endEdit(); const snap = book().getWorkbook().getSnapshot(), p = bookLock(), done = () => { svc("IUndoRedoService").clearUndoRedo(book().getId()); H.on.touch?.(); H.on.show?.(); }; if (p) { if (await askOld("통합 문서 보호 해제", p.key)) { const { protect: _, ...c } = snap.custom; snap.custom = c; done(); toast("통합 문서 보호를 풀었어요."); } return; }
  let pw = ""; if (!(await win("통합 문서 보호", el("div", {}, el("p", {}, "시트를 넣고 지우거나 이름 · 순서 · 숨김을 바꾸지 못하게 해요."), field("암호 (안 적어도 돼요)", pwIn((v) => { pw = v; }, { autofocus: true }))), [["확인", async () => { if (!(await askNew(pw))) return false; }, "main"], ["취소", null]]))) return; toast("보호하는 중…"); snap.custom = { ...snap.custom, protect: { key: await makeKey(pw) } }; done(); toast("통합 문서를 보호했어요.");
}

/* ───────── 실제로 막기 ───────── */
let free = 0, pasting = 0, told = 0; const say = (t = "보호된 시트예요. 잠긴 칸은 고칠 수 없어요. 검토 탭의 「시트 보호」를 누르면 풀 수 있어요.") => { if (Date.now() - told > 300) toast(t); told = Date.now(); };
const open = (r, c, s) => !!raw(r, c, s)?.custom?.u, allOpen = (g, s) => { const k = { startRow: g.startRow || 0, startColumn: g.startColumn || 0, endRow: Math.min(g.endRow ?? 1e9, s.getMaxRows() - 1), endColumn: Math.min(g.endColumn ?? 1e9, s.getMaxColumns() - 1) }; for (let r = k.startRow; r <= k.endRow; r++) for (let c = k.startColumn; c <= k.endColumn; c++) if (!open(r, c, s)) return false; return true; };
const FREE = /^(copy|copy-formula-only|select-.*|move-selection.*|expand-selection|scroll.*|set-scroll-relative|change-zoom-ratio|set-zoom-ratio.*|set-worksheet-activate|toggle-gridlines|set-gridlines-color|.*frozen|set-(once|infinite)-format-painter|save-cell-images|toggle-note-popup|.*defined-name|set-workbook-.*|set-(row-header-width|col-header-height)|register-.*|unregister-.*|repeat-last-action|re-calc-filter|set-worksheet-(row|column)-count)$/;
const WANT = [[/filter/, "autoFilter"], [/table|merge|data-validation|protection|permission|replace|split-text|metadata|default-style|background-image|text-to-number/, null], [/^insert-(multi-)?rows?/, "insertRows"], [/^insert-(multi-)?cols?/, "insertColumns"], [/^remove-row/, "deleteRows"], [/^remove-col/, "deleteColumns"], [/hyper-link/, "insertHyperlinks"], [/drawing|image|note/, "objects"], [/sort-range/, "sort"], [/^(set-row|delta-row|set-rows|set-specific-rows|set-selected-rows|hide-row)/, "formatRows"], [/^(set-col|delta-col|set-worksheet-col-width|set-selected-cols|hide-col)/, "formatColumns"]];
const TYPED = /^(set-range-values|clear-selection-(content|all)|auto-clear-content|auto-fill|refill|copy-(down|right)|paste.*|optional-paste|cut|move-range.*|(insert|delete)-range-move.*|toggle-cell-checkbox)$/;
const back = () => { try { const D = svc("IDrawingManagerService"), l = D.getDrawingData(book().getId(), sheet().getSheetId()) || {}; D.refreshTransform(Object.values(l)); rend().scene.getTransformerByCreate().clearSelectedObjects(); } catch (e) { console.warn("그림 자리", e); } };      // 끌던 그림을 원래 자리로
function guard(e) {
  if (free) return; if (e.id === "sheet.mutation.set-range-values" && pasting) { const s = book().getSheetBySheetId(e.params?.subUnitId); if (s && locked(s)) for (const r in e.params.cellValue || {}) for (const c in e.params.cellValue[r]) if (!open(+r, +c, s)) { e.cancel = true; say(); return; } return; }
  const m = /^(?:sheets?|data-validation)\.command\.(.+)$/.exec(e.id); if (!m) return; const id = m[1], p = e.params || {}; if (/^(insert-sheet|remove-sheet.*|copy-sheet|set-worksheet-(name|order|hidden|show)|set-tab-color)$/.test(id)) { if (bookLock()) { e.cancel = true; say("보호된 문서예요. 시트를 바꾸려면 검토 탭에서 「통합 문서 보호」를 먼저 풀어 주세요."); } return; }
  if (FREE.test(id)) return; const s = book().getSheetBySheetId(p.subUnitId || p.sheetId || "") || sheet(), k = locked(s); if (!k) return; const no = () => { e.cancel = true; say(); }, can = (x) => !!k.allow?.[x];
  if (id === "mz-set") { if (/^(pivots|adv|dh)$/.test(p.key) && !can("pivotTables")) no(); return; }
  if (id === "set-range-values") { const v = p.value; let fmt = false; if (Array.isArray(v) || (v && ("v" in v || "f" in v || "s" in v))) { if (!allOpen(p.range || sel(), s)) no(); return; } for (const r in v) for (const c in v[r]) { const o = v[r][c]; if (o && !("v" in o) && !("f" in o) && !("p" in o) && !("custom" in o)) fmt = true; else if (!open(+r, +c, s) || (o && "custom" in o)) return no(); } if (fmt && !can("formatCells")) no(); return; }
  if (TYPED.test(id)) { const l = [p.range, p.targetRange, p.fromRange, p.toRange, p.ranges].flat().filter((r) => r && r.startRow != null); if (/paste/.test(id)) { pasting++; setTimeout(() => { pasting--; }, 3000); } if (!(l.length ? l : sels()).every((r) => allOpen(r, s))) no(); return; }
  for (const [re, key] of WANT) if (re.test(id)) { if (!key || !can(key)) { if (key === "objects") setTimeout(back); return no(); } if (/^(sort|deleteRows|deleteColumns|insertHyperlinks)$/.test(key)) { const l = [p.range].flat().filter((r) => r?.startRow != null); if (!(l.length ? l : [sel()]).every((r) => allOpen(r, s))) no(); } return; } if (!can("formatCells")) no();
}
/** 여러 단계로 된 기능이 반만 되지 않게 먼저 확인한다 */
export const barred = () => { if (locked()) throw new Oops("보호된 시트에서는 쓸 수 없는 기능이에요. 검토 탭에서 보호를 먼저 풀어 주세요."); };
let last = null;
function steer() {                                          // 고르지 못하게 한 칸이면 마지막에 있던 칸으로 돌아간다
  const s = sheet(), k = locked(s), a = active(); document.getElementById("sheet").classList.toggle("fxhide", !!k && !!raw(a.r, a.c, s)?.custom?.h && !open(a.r, a.c, s)); if (!k || k.allow?.selectLockedCells !== 0) { last = null; return; } if (k.allow?.selectUnlockedCells !== 0 && sels().every((r) => (r.endRow - r.startRow + 1) * (r.endColumn - r.startColumn + 1) < 5000 && allOpen(r, s))) { last = { s: s.getSheetId(), a }; return; }
  let to = last?.s === s.getSheetId() ? last.a : null; if (!to) { let b = null; s.getSheet().getCellMatrix().forValue((r, c, v) => { if (v?.custom?.u && (!b || r < b.r || (r === b.r && c < b.c))) b = { r, c }; }); to = b; } if (to && (to.r !== a.r || to.c !== a.c || sels().length > 1 || sel().endRow > a.r || sel().endColumn > a.c)) select(box(to.r, to.c), s);
}
export function watchProtect() {
  const E = H.api.Event; H.api.addEvent(E.BeforeCommandExecute, guard); H.api.addEvent(E.SelectionChanged, () => { try { steer(); } catch { /* 문서를 바꾸는 중 */ } }); H.api.addEvent(E.BeforeSheetEditStart, (e) => { const a = active(), s = sheet(); if (locked(s) && !open(a.r, a.c, s)) { e.cancel = true; stale = true; say(); } }); onExt((p) => { if (p.key === "protect") steer(); }); H.on.protect = protectSheet; H.on.barred = barred; H.on.locked = () => !!locked();
}

/* ───────── 메모 ───────── */
export const noteHere = () => { const a = active(); return noteList().find((n) => n.row === a.r && n.col === a.c); };
export const removeNote = async () => { const l = sels().map((r) => clip(r)), a = active(), h = noteList().filter((n) => l.some((r) => inside(n.row, n.col, r)) || (n.row === a.r && n.col === a.c)); if (!h.length) throw new Oops("고른 칸에 메모가 없어요."); await group(() => { for (const n of h) sheet().getRange(n.row, n.col).deleteNote(); }); redrawNotes(); };
export function goNote(d) { const l = book().getSheets().filter((s) => !s.isSheetHidden()).flatMap((s) => noteList(s).map((n) => ({ s, n }))); if (!l.length) throw new Oops("이 문서에는 메모가 없어요."); const a = active(), id = sheet().getSheetId(), order = book().getSheets().map((s) => s.getSheetId()), key = (x) => [order.indexOf(x.s.getSheetId()), x.n.row, x.n.col], me = [order.indexOf(id), a.r, a.c], cmp = (x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; const t = d > 0 ? l.find((x) => cmp(key(x), me) > 0) || l[0] : [...l].reverse().find((x) => cmp(key(x), me) < 0) || l.at(-1); goto(t.s, t.n); }
const goto = (s, n) => { if (s.getSheetId() !== sheet().getSheetId()) book().setActiveSheet(s); select(box(n.row, n.col), s); s.scrollToCell(Math.max(0, n.row - 3), Math.max(0, n.col - 2)); };
export const newNote = () => openNote();
let q = "";
function body() {
  const list = el("div", { class: "ntl" }), find = el("input", { class: "in", type: "search", placeholder: "메모 검색", "aria-label": "메모 검색", value: q, oninput: () => { q = find.value; fill(); } }), fill = () => {
    const w = q.trim().toLowerCase(); let n = 0; list.replaceChildren(...book().getSheets().filter((s) => !s.isSheetHidden()).flatMap((s) => { const l = noteList(s).filter((x) => !w || String(x.note).toLowerCase().includes(w)); n += l.length; return l.length ? [el("h3", {}, `${s.getSheetName()} (${l.length})`), ...l.map((x) => { const t = el("textarea", { class: "in", rows: String(Math.min(6, Math.max(2, String(x.note).split("\n").length))), "aria-label": refOf(box(x.row, x.col)) + " 메모", onfocus: () => goto(s, x), onchange: safe(async () => { if (t.value.trim() && t.value !== x.note) { await s.getRange(x.row, x.col).createOrUpdateNote({ ...x, note: t.value }); redrawNotes(); } else t.value = x.note; }) }); t.value = x.note; return el("div", { class: "ntc" }, el("div", { class: "nth" }, el("button", { type: "button", class: "nta", onclick: () => { goto(s, x); focusGrid(); } }, refOf(box(x.row, x.col))), el("button", { type: "button", class: "dx", title: "메모 삭제", "aria-label": "메모 삭제", onclick: safe(async () => { await s.getRange(x.row, x.col).deleteNote(); redrawNotes(); }) }, "×")), t); })] : []; })); if (!n) list.append(el("p", { class: "pinfo" }, w ? "찾는 메모가 없어요." : "아직 메모가 없어요. 칸을 고르고 「새 메모」를 누르세요."));
  }; fill(); return el("div", { class: "ntp" }, find, list);
}
const redrawNotes = () => { if (paneId() === "notes") openPane("notes", "메모", body()); };
export const notesOn = () => paneId() === "notes", toggleNotes = () => (notesOn() ? closePane("notes") : openPane("notes", "메모", body()));
let t = 0; export const watchNotes = () => H.api.addEvent(H.api.Event.CommandExecuted, (e) => { if (paneId() !== "notes" || !/note|sheet-activ|remove-sheet|undo|redo/.test(e.id) || document.activeElement?.closest?.(".ntl")) return; clearTimeout(t); t = setTimeout(redrawNotes, 200); });
