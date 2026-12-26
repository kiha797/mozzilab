// MozziCell 화면 시작: 제목 줄, 리본, 아래 줄을 붙이고 표 엔진을 켠다. 기능은 옆의 파일들에 나누어 있다
import { onDrop, offerDraft } from "/app/js/office.js";
import * as F from "/app/js/fonts.js";
import { H, el, ico, book, sheet, run, registerExt, fail, safe, focusGrid } from "./hub.js";
import { ribbon } from "./ribbon.js";
import { TABS, NAMES, KEYS, ORDER, state } from "./tabs.js";
import { THEMES } from "./styles.js";
import { statusBar } from "./status.js";
import { remember, tableAt } from "./home.js";
import { applyHeads } from "./view.js";
import * as Fl from "./files.js";
import { TEMPLATES } from "./templates.js";
import { refresh, shiftRefs } from "./charts.js";
import { objects, ctx, objForget } from "./insert.js";
import { print } from "./page.js";
import { formatCells } from "./format.js";
import { flashFill } from "./data-tools.js";
import { insertFn, watchFormulas, toggleFormulas, calcNow } from "./formulas.js";
import { watchProtect, watchNotes } from "./protect.js";
import { watchOutline } from "./outline.js";
import { watchPivots } from "./pivot.js";
import "./pivot-xml.js";
import { keys, contextMenus } from "./keys.js";

const host = document.getElementById("sheet"), bar = document.getElementById("title"), GREEN = { 50: "#F1F6F3", 100: "#E3EEE7", 200: "#CCDED3", 300: "#A9C6B6", 400: "#85AC96", 500: "#61907A", 600: "#457E5F", 700: "#356449", 800: "#294E39", 900: "#1E3A2A" };
const fontList = () => F.names().map((n) => ({ value: n, label: F.find(n)?.label || n, category: "sans-serif" }));      // 기본 글꼴 + 내 PC 글꼴

/* ───────── 제목 줄 ───────── */
const Q = (ic, t, on) => { const b = el("button", { type: "button", class: "q", title: t, "aria-label": t, onclick: on }); b.innerHTML = ico(ic, ""); b.addEventListener("pointerdown", (e) => e.preventDefault()); return b; };
const app = el("span", { class: "app", "aria-hidden": "true" }), st = el("span", { class: "st", role: "status" }), nm = el("input", { class: "nm", "aria-label": "파일 이름", maxlength: 80, spellcheck: "false", onchange: () => { Fl.setName(nm.value); Fl.draft.touch(); }, onkeydown: (e) => { if (e.key === "Enter" && !e.isComposing) { nm.blur(); focusGrid(); } } }); app.innerHTML = ico("app", "");
const undo = Q("undo", "실행 취소 (Ctrl+Z)", () => run("univer.command.undo")), redo = Q("redo", "다시 실행 (Ctrl+Y)", () => run("univer.command.redo"));
bar.append(app, Q("save", "저장 (Ctrl+S)", () => Fl.saveXlsx()), undo, redo, el("div", { class: "fname" }, nm, el("b", {}, ".xlsx"), st), el("span", { class: "prog-name" }, "MozziCell")); Fl.onTitle((n) => { nm.value = n; }, (t) => { st.textContent = t; });
const backstage = () => [{ t: "새 문서", ic: "new-doc", kt: "N", on: () => Fl.fresh() }, { t: "열기…", ic: "open", kt: "O", key: "Ctrl+O", on: Fl.choose }, null, { t: "저장", ic: "save", kt: "S", key: "Ctrl+S", on: Fl.saveXlsx }, { t: "다른 이름으로 저장…", ic: "save", kt: "A", on: Fl.saveAs }, null, { t: "인쇄…", ic: "print", kt: "P", key: "Ctrl+P", on: H.on.print }, { t: "PDF로 저장…", ic: "pdf", kt: "E", on: H.on.pdf }, null, "서식 파일로 시작", ...TEMPLATES.map((t) => ({ t: t.name, ic: "new-doc", on: () => Fl.fresh(t) }))];
Object.assign(H, { fail, safe }); Object.assign(H.on, { print: () => print().catch(fail), pdf: () => print().catch(fail), format: formatCells, flash: flashFill, refresh, touch: Fl.draft.touch, fx: insertFn, showFormulas: toggleFormulas, calc: calcNow, saveAs: Fl.saveAs, save: Fl.saveXlsx, open: Fl.choose });
onDrop(document.body, (l) => l[0] && Fl.openFile(l[0]));

/* ───────── 시작 ───────── */
try {
  const E = await import("./engine.js"); host.replaceChildren(el("div")); H.IN = E.IN; H.numfmt = E.numfmt;
  const api = H.api = E.start(host.firstChild, { theme: { primary: GREEN }, table: { userThemes: THEMES, defaultThemeIndex: 0 }, header: true, toolbar: false, formulaBar: true, footer: { statisticBar: false, zoomSlider: false, menus: false }, sheets: { scrollConfig: { thumbBackgroundColor: "#BBC6BF", thumbHoverBackgroundColor: "#99B7A8", thumbActiveBackgroundColor: "#7FA391" } }, customFontFamily: { override: true, list: fontList() } });
  registerExt(); H.on.loaded = () => { setTimeout(() => { applyHeads(); rb?.refresh(); stat?.(); }); }; let rb = null, stat = null; Fl.load(Fl.blank(), "새 문서", {}, true);
  rb = H.ribbon = ribbon({ TABS, NAMES, KEYS, BASE: ["file", "home", "insert", "layout", "formula", "data", "review", "view"], ORDER, state, backstage }); stat = statusBar(host);
  let t = 0, ui = 0; const show = () => { if (!ui) ui = setTimeout(() => { ui = 0; H.tab = tableAt() || null; rb.setCtx(ctx() || H.on.ctx?.() || (H.tab ? ["tdesign"] : [])); rb.refresh(); stat(); H.on.outline?.(); }, 50); }, skip = /^sheet\.mutation\.(set-worksheet-row-auto-height|set-tab)|formula|-calculation/, EV = api.Event;
  for (const e of [EV.SelectionChanged, EV.ActiveSheetChanged, EV.SheetZoomChanged, EV.SheetEditStarted, EV.SheetEditEnded]) if (e) api.addEvent(e, show); api.addEvent(EV.ActiveSheetChanged, () => applyHeads());
  const later = () => { clearTimeout(t); t = setTimeout(() => refresh().catch(console.warn), 350); }, moved = (e) => { const m = /^sheet\.mutation\.(insert|remove)-(row|col|rows|cols)$/.exec(e.id), r = e.params?.range; if (!m || !r) return; const row = /row/.test(m[2]), at = row ? r.startRow : r.startColumn, n = (row ? r.endRow : r.endColumn) - at + 1; const how = { row, at, n: m[1] === "insert" ? n : -n }; shiftRefs(e.params.subUnitId, how); H.on.shifted?.(e.params.subUnitId, how); };
  api.addEvent(EV.CommandExecuted, (e) => {
    if (e.id === "sheet.command.copy" || e.id === "univer.command.copy") { remember(false); objForget(); } else if (e.id === "univer.command.cut") { remember(true); objForget(); } if (e.type === 2 || /zoom|undo|redo/.test(e.id)) show();
    if (e.type !== 2) return; moved(e); if (!/drawing|selection|scroll|zoom/.test(e.id) || /set-drawing-apply/.test(e.id)) later();
    if (Fl.quiet || (!e.id.startsWith("sheet") && !e.id.startsWith("data-validation")) || skip.test(e.id) || (e.options?.onlyLocal && !e.id.includes("range-values"))) return; Fl.draft.touch();
  });
  H.on.show = show; objects(); watchFormulas(); watchProtect(); watchNotes(); watchPivots(); watchOutline(); const U = api._injector.get(E.IN.IUndoRedoService); U.undoRedoStatus$.subscribe((s) => { undo.disabled = !s.undos; redo.disabled = !s.redos; });
  const have = new Set(F.names()); F.onChange(() => { const l = fontList().filter((f) => !have.has(f.value)); for (const f of l) have.add(f.value); if (l.length) api.addFonts(l); });
  document.fonts.addEventListener("loadingdone", () => { try { sheet().refreshCanvas(); } catch { /* 아직 표가 없음 */ } });
  keys(); contextMenus(); window.mozzi = { api, load: Fl.load, H };
  offerDraft("cell", document.getElementById("rib"), (d) => { Fl.load(d.book, d.name, d.charts); setTimeout(() => Fl.draft.touch(), 1300); });
} catch (e) { console.error(e); host.replaceChildren(el("p", { class: "wait" }, "표 프로그램을 불러오지 못했어요. 새로고침해 주세요.")); }
