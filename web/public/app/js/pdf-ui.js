// MozziPDF 웹 화면
import { bundle, drop, el, field, fileList, human, Oops, runner, select, sortable, stem } from "./ui.js";
import * as P from "./pdf-core.js";

const PDF = ".pdf,application/pdf", IMG = "image/png,image/jpeg,image/webp,image/bmp,image/gif";
const isPdf = (x) => /\.pdf$/i.test(x.file.name) || x.file.type === "application/pdf";
const btn = (t, on, cls = "btn main") => el("button", { class: cls, type: "button", onclick: on }, t);
const input = (a) => el("input", a);
const bad = (out, t) => out.replaceChildren(el("div", { class: "msg bad", role: "alert" }, t));

// 여러 파일을 순서대로 다루는 도구 (합치기 · 이미지→PDF)
function multi(card, { title, note, accept, ok, wrong, opts, action, run }) {
  const items = [], out = el("div"), listBox = el("div"), go = btn(action), exec = runner(go, out);
  const add = (l) => { const good = l.filter(ok); if (good.length < l.length) bad(out, wrong); else out.replaceChildren(); items.push(...good); draw(); };
  const big = drop({ title, note, accept, host: card, onfiles: add });
  const clear = btn("모두 빼기", () => { items.length = 0; out.replaceChildren(); draw(); }, "btn sm");
  const more = btn("+ 파일 더 넣기", () => big.click(), "btn sm");
  const tail = el("div", {}, opts, el("div", { class: "row end" }, go));
  const draw = () => {
    big.hidden = tail.hidden = false; big.hidden = items.length > 0; tail.hidden = !items.length;
    listBox.replaceChildren(...(items.length ? [el("div", { class: "row" }, el("b", {}, `${items.length}개 파일`), el("span", { class: "sz" }, "끌어서 순서를 바꿀 수 있어요"), el("span", { class: "sp" }), more, clear), fileList(items, draw)] : []));
  };
  go.onclick = () => exec((report) => run(report, items.map((x) => x.file)));
  card.append(big, listBox, tail, out); draw();
}

// 파일 하나를 다루는 도구
function single(card, { opts, action, run, onpick }) {
  let file = null; const out = el("div"), info = el("div"), go = btn(action), exec = runner(go, out);
  const pick = async (l) => {
    if (!isPdf(l[0])) return bad(out, "PDF 파일을 골라 주세요.");
    file = l[0].file; out.replaceChildren(); draw();
    if (onpick) await onpick(file, out);
  };
  const big = drop({ title: "PDF 파일을 끌어다 놓거나 눌러서 고르세요", note: "파일은 서버로 올라가지 않아요", accept: PDF, multiple: false, host: card, onfiles: pick });
  const tail = el("div", {}, opts, el("div", { class: "row end" }, go));
  const draw = () => { big.hidden = !!file; tail.hidden = !file; info.replaceChildren(...(file ? [el("div", { class: "row" }, el("b", { class: "nm" }, file.name), el("span", { class: "sz" }, human(file.size)), btn("다른 파일", () => big.click(), "btn sm"))] : [])); };
  go.onclick = () => exec((report) => run(report, file));
  card.append(big, info, tail, out); draw();
}

const TOOLS = {
  merge: ["합치기", "여러 PDF를 원하는 순서로 한 파일로 합쳐요.", (c) => multi(c, { title: "합칠 PDF들을 끌어다 놓거나 눌러서 고르세요", note: "파일은 서버로 올라가지 않아요", accept: PDF, ok: isPdf, wrong: "PDF가 아닌 파일은 뺐어요.", action: "PDF 합치기",
    run: async (r, f) => { const x = await P.merge(r, f); return { text: `${f.length}개 파일, 모두 ${x.pages}쪽`, files: [{ name: `${stem(f[0].name)}_합침.pdf`, blob: x.blob }] }; } })],
  split: ["나누기", "한 쪽씩, 몇 쪽씩, 또는 필요한 쪽만 골라 새 PDF로 만들어요.", (c) => {
    const mode = select([["pick", "고른 쪽만 한 파일로"], ["ranges", "범위마다 한 파일씩"], ["each", "한 쪽씩 모두 나누기"], ["every", "몇 쪽씩 묶어 나누기"]]);
    const range = input({ placeholder: "예: 1-3, 5, 8-", inputmode: "text" }), every = input({ type: "number", min: 1, value: 2 });
    const fr = field("쪽 범위 (8- 은 8쪽부터 끝까지)", range), fe = field("몇 쪽씩", every);
    const sync = () => { fr.hidden = !["pick", "ranges"].includes(mode.value); fe.hidden = mode.value !== "every"; }; mode.onchange = sync; sync();
    single(c, { opts: el("div", { class: "opts" }, field("나누는 방법", mode), fr, fe), action: "PDF 나누기", run: async (r, f) => {
      if (["pick", "ranges"].includes(mode.value) && !range.value.trim()) throw new Oops("쪽 범위를 적어 주세요. 예: 1-3, 5, 8-");
      const l = await P.split(r, f, mode.value, range.value, every.value); return { text: `PDF ${l.length}개를 만들었어요.`, files: await bundle(l, `${stem(f.name)}_나눔.zip`) }; } });
  }],
  pages: ["페이지 편집", "쪽을 돌리거나 지우고, 끌어서 순서를 바꿔요.", (c) => {
    let doc = null, view = null, order = [], seq = 0; const grid = el("div", { class: "pages" });
    const sel = () => order.filter((o) => o.sel);
    const turn = (d) => { const l = sel().length ? sel() : order; l.forEach((o) => { o.rot = (o.rot + d + 360) % 360; }); draw(); };
    const count = el("span", { class: "sz" });
    const tools = el("div", { class: "row", style: "margin-top:14px" }, btn("↺ 왼쪽으로", () => turn(-90), "btn sm"), btn("↻ 오른쪽으로", () => turn(90), "btn sm"),
      btn("고른 쪽 지우기", () => { if (sel().length) { order = order.filter((o) => !o.sel); draw(); } }, "btn sm"), btn("모두 고르기", () => { const v = order.some((o) => !o.sel); order.forEach((o) => { o.sel = v; }); draw(); }, "btn sm"),
      btn("처음 상태로", () => { order.sort((a, b) => a.i - b.i); reset(); }, "btn sm"), count);
    let all = [];
    const reset = () => { order = all.map((o) => Object.assign(o, { rot: 0, sel: false })); draw(); };
    const draw = () => {
      count.textContent = `${order.length}쪽` + (sel().length ? ` · ${sel().length}쪽 선택` : " · 고르지 않으면 모든 쪽을 돌려요");
      grid.replaceChildren(...order.map((o, k) => {
        const flip = () => { o.sel = !o.sel; draw(); grid.children[k]?.focus(); };
        const cv = el("div", { class: "cv" }, o.cv || "…"); if (o.cv) o.cv.style.transform = `rotate(${o.rot}deg)${o.rot % 180 ? " scale(.78)" : ""}`;
        const n = el("div", { class: "pg" + (o.sel ? " sel" : ""), role: "button", tabindex: "0", "aria-pressed": String(!!o.sel), "aria-label": `${o.i + 1}쪽`, onclick: flip, onkeydown: (e) => {
          if (e.key === " " || e.key === "Enter") { e.preventDefault(); flip(); }
          const d = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
          if (d && e.altKey && order[k + d]) { e.preventDefault(); [order[k], order[k + d]] = [order[k + d], order[k]]; draw(); grid.children[k + d].focus(); } } }, cv, el("small", {}, `${o.i + 1}쪽`));
        sortable(n, order, k, draw); return n;
      }));
    };
    single(c, { opts: el("div", {}, tools, grid), action: "새 PDF로 저장", onpick: async (f, out) => {
      const my = ++seq; view?.loadingTask.destroy(); view = null; order = all = []; doc = null; draw();
      try {
        const o = await P.open(f); if (my !== seq) return;
        doc = o.doc; all = doc.getPageIndices().map((i) => ({ i, rot: 0, sel: false })); order = [...all]; draw();
        view = await P.openView(o.bytes);
        for (const x of all) { if (my !== seq) return; const p = await view.getPage(x.i + 1), v = p.getViewport({ scale: 1 }); x.cv = await P.render(p, Math.min(224 / v.width, 300 / v.height)); p.cleanup(); const at = order.indexOf(x); if (at >= 0) { x.cv.style.transform = `rotate(${x.rot}deg)${x.rot % 180 ? " scale(.78)" : ""}`; grid.children[at]?.querySelector(".cv").replaceChildren(x.cv); } }
      } catch (e) { if (my === seq) bad(out, e instanceof Oops ? e.message : "미리보기를 만들지 못했어요. 파일이 손상되었을 수 있어요."); }
    }, run: async (r, f) => { if (!doc) throw new Oops("PDF를 아직 여는 중이거나 열지 못했어요."); return { text: `${order.length}쪽으로 저장했어요.`, files: [{ name: `${stem(f.name)}_편집.pdf`, blob: await P.arrange(r, doc, order) }] }; } });
  }],
  img2pdf: ["이미지 → PDF", "사진과 스캔 그림을 순서대로 PDF 한 파일로 만들어요.", (c) => {
    const size = select([["a4", "A4 세로"], ["a4-landscape", "A4 가로"], ["original", "그림 크기 그대로"]]), m = input({ type: "number", min: 0, max: 50, value: 10 });
    multi(c, { title: "사진들을 끌어다 놓거나 눌러서 고르세요", note: "PNG · JPG · WEBP · BMP · GIF", accept: IMG, ok: (x) => x.file.type.startsWith("image/"), wrong: "그림이 아닌 파일은 뺐어요.", opts: el("div", { class: "opts" }, field("종이 크기", size), field("여백 (mm)", m)), action: "PDF로 만들기",
      run: async (r, f) => ({ text: `그림 ${f.length}장을 PDF로 만들었어요.`, files: [{ name: `${stem(f[0].name)}.pdf`, blob: await P.fromImages(r, f, size.value, m.value) }] }) });
  }],
  pdf2img: ["PDF → 이미지", "PDF의 각 쪽을 PNG나 JPG 그림으로 저장해요.", (c) => {
    const dpi = select([["96", "보통 (화면용)"], ["150", "선명 (추천)"], ["300", "아주 선명 (인쇄용)"]], "150"), fmt = select([["png", "PNG (선명)"], ["jpg", "JPG (작은 용량)"]]), range = input({ placeholder: "비우면 모든 쪽. 예: 1-3, 7" });
    single(c, { opts: el("div", { class: "opts" }, field("선명도", dpi), field("그림 종류", fmt), field("쪽 범위", range)), action: "그림으로 바꾸기", run: async (r, f) => { const l = await P.toImages(r, f, +dpi.value, fmt.value, range.value); return { text: `그림 ${l.length}장을 만들었어요.`, files: await bundle(l, `${stem(f.name)}_그림.zip`) }; } });
  }],
  compress: ["용량 줄이기", "PDF 속 그림의 크기와 화질을 낮춰 메일로 보내기 좋게 만들어요. 글자는 그대로예요.", (c) => {
    const lv = select([["low", "조금 줄이기 (화질 우선)"], ["medium", "보통 (추천)"], ["high", "많이 줄이기 (용량 우선)"]], "medium");
    single(c, { opts: el("div", { class: "opts" }, field("줄이는 정도", lv)), action: "용량 줄이기", run: async (r, f) => { const x = await P.compress(r, f, lv.value);
      return x.after >= x.before ? { text: "이미 충분히 작은 PDF라 더 줄지 않았어요. 원본을 그대로 쓰시면 돼요." } : { text: `${human(x.before)} → ${human(x.after)} (${Math.round((1 - x.after / x.before) * 100)}% 줄었어요)`, files: [{ name: `${stem(f.name)}_작게.pdf`, blob: x.blob }] }; } });
  }],
  lock: ["암호", "PDF를 열 때 묻는 암호를 걸거나 풀어요. (AES-256)", (c) => {
    const mode = select([["lock", "암호 걸기"], ["unlock", "암호 풀기"]]), a = input({ type: "password", autocomplete: "new-password" }), b = input({ type: "password", autocomplete: "new-password" }), f2 = field("암호 다시 입력", b);
    mode.onchange = () => { f2.hidden = mode.value !== "lock"; };
    single(c, { opts: el("div", {}, el("div", { class: "opts" }, field("할 일", mode), field("암호", a), f2), el("p", { class: "sz", style: "white-space:normal" }, "암호를 잊으면 되찾을 방법이 없으니 꼭 적어 두세요.")), action: "실행", run: async (r, f) => {
      if (mode.value === "lock" && a.value !== b.value) throw new Oops("두 암호가 서로 달라요.");
      const on = mode.value === "lock", blob = on ? await P.lock(r, f, a.value) : await P.unlock(r, f, a.value); return { text: on ? "암호를 걸었어요." : "암호를 풀었어요.", files: [{ name: `${stem(f.name)}_${on ? "암호" : "암호해제"}.pdf`, blob }] }; } });
  }],
};

export function mount(host) {
  const chips = el("div", { class: "chips", role: "group", "aria-label": "PDF 도구" }), lead = el("p", { class: "lead" }), body = el("div"), made = {};
  const show = (k) => {
    if (!made[k]) { made[k] = el("div", { class: "card" }); TOOLS[k][2](made[k]); body.append(made[k]); }
    for (const [x, n] of Object.entries(made)) n.hidden = x !== k;
    for (const b of chips.children) b.setAttribute("aria-pressed", String(b.dataset.k === k));
    lead.textContent = TOOLS[k][1];
  };
  for (const [k, t] of Object.entries(TOOLS)) chips.append(el("button", { type: "button", "data-k": k, onclick: () => show(k) }, t[0]));
  host.append(el("h1", {}, "MozziPDF"), lead, chips, body); show("merge");
}
