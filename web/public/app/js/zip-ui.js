// MozziZip 웹 화면: ZIP 은 zip.js, 7Z · TAR 는 zip-worker.js
import { drop, el, field, fileList, human, Oops, runner, save, script, select, stem } from "./ui.js";

const btn = (t, on, cls = "btn main") => el("button", { class: cls, type: "button", onclick: on }, t);
const ARC = /\.(zip|7z|tar|tgz|tbz2|txz|tar\.gz|tar\.bz2|tar\.xz)$/i;
const arcStem = (n) => n.replace(ARC, "") || stem(n);
const lib = async () => { await script("/app/vendor/zip.min.js"); return window.zip; };
const MSG = { password: "암호가 맞지 않거나 암호가 필요해요.", memory: "파일이 너무 커서 브라우저에서 처리하지 못했어요. PC 프로그램을 이용해 주세요.", broken: "압축 파일이 손상되었거나 열 수 없는 형식이에요." };
class NeedPw extends Oops {}

// 옛 방식(CP949)으로 저장된 한글 이름을 바르게 읽는다
export function readName(bytes) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { /* UTF-8 아님 */ }
  try { return new TextDecoder("euc-kr", { fatal: true }).decode(bytes); } catch { return undefined; }
}
// 압축 밖으로 나가는 경로 · 윈도우에서 못 쓰는 글자를 막는다
export const safe = (p) => p.replace(/\\/g, "/").split("/").filter((x) => x && x !== "." && x !== "..").map((x) => x.replace(/[<>:"|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/, "") || "_").join("/");

function worker(w, msg, on = () => {}) {
  return new Promise((ok, no) => {
    const q = [];
    w.onmessage = (e) => { if (e.data.done) { const r = e.data.done; if (r.log) console.warn(r.log); Promise.all(q).then(() => (r.error ? no(r.error === "password" ? new NeedPw(MSG.password) : new Oops(MSG[r.error])) : ok(r)), no); } else { const p = on(e.data); if (p) q.push(p); } };
    w.onerror = () => no(new Oops("압축 도구를 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요."));
    w.postMessage(msg);
  });
}

// 열기 → { items:[{path,size,dir,enc}], each(골라낸 경로들, 암호, 받는 함수, report), close() }
export async function openArchive(file, pw) {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (head[0] === 0x50 && head[1] === 0x4b) {
    const z = await lib(), rd = new z.ZipReader(new z.BlobReader(file), { strictness: "tolerant", filenameValidation: "tolerant" });
    let list;
    try { list = await rd.getEntries({ decodeText: (v) => readName(v) }); } catch (e) { console.warn(e); throw new Oops(MSG.broken); }
    const items = list.map((e) => ({ path: safe(e.filename), size: e.uncompressedSize, dir: e.directory, enc: e.encrypted, e })).filter((x) => x.path);
    return { items, close: () => rd.close(), async each(want, pass, put, report) {
      const l = items.filter((x) => want.has(x)), total = l.reduce((s, x) => s + x.size, 0) || 1; let done = 0;
      for (const x of l) {
        await report(done * 100 / total, `푸는 중: ${x.path}`);
        if (x.dir) { await put(x.path, null); continue; }
        let b;
        try { b = await x.e.getData(new z.BlobWriter(), { password: pass || undefined, checkSignature: true }); } catch (e) {
          if (x.enc || /password|encrypted/i.test(e?.message || "")) throw new NeedPw(MSG.password);
          console.warn(e); throw new Oops(MSG.broken);
        }
        await put(x.path, b); done += x.size;
      }
    } };
  }
  const w = new Worker("/app/js/zip-worker.js");
  let r;
  try { r = await worker(w, { op: "list", file, pw }); } catch (e) { w.terminate(); throw e; }
  const items = r.items.map((x) => ({ ...x, raw: x.path, path: safe(x.path) })).filter((x) => x.path);
  return { items, close: () => w.terminate(), async each(want, pass, put, report) {
    const paths = new Set([...want].map((x) => x.path));
    let chain = Promise.resolve();
    await worker(w, { op: "extract", pw: pass }, (m) => {
      if (m.progress != null) { report(m.progress, `푸는 중… ${m.progress}%`); return null; }
      const p = safe(m.file || m.dir);
      if (paths.has(p)) chain = chain.then(() => put(p, m.file ? m.blob : null));
      return chain;
    });
  } };
}

export async function create(report, items, { fmt, level, pw }) {
  if (!items.length) throw new Oops("압축할 파일을 넣어 주세요.");
  if (fmt === "7z") {
    const w = new Worker("/app/js/zip-worker.js");
    try { return (await worker(w, { op: "create", items: items.map((i) => ({ path: i.path, file: i.file })), level: { 1: 1, 6: 5, 9: 7 }[level], pw }, (m) => { if (m.progress != null) report(m.progress, `압축하는 중… ${m.progress}%`); })).blob; } finally { w.terminate(); }
  }
  const z = await lib(), total = items.reduce((s, i) => s + i.file.size, 0) || 1; let done = 0;
  const w = new z.ZipWriter(new z.BlobWriter("application/zip"), { level, ...(pw ? { password: pw, encryptionStrength: 3 } : {}) });
  for (const i of items) {
    await report(done * 100 / total, `압축하는 중: ${i.path}`);
    await w.add(i.path, new z.BlobReader(i.file), { lastModDate: new Date(i.file.lastModified), onprogress: (n) => { report((done + n) * 100 / total); } });
    done += i.file.size;
  }
  return w.close();
}

// 이름이 겹치면 (2), (3)… 을 붙인다
export function uniq(items) {
  const used = new Set();
  for (const i of items) { let p = i.path; const m = /^(.*?)(\.[^./]*)?$/.exec(i.path); for (let k = 2; used.has(p.toLowerCase()); k++) p = `${m[1]} (${k})${m[2] || ""}`; used.add(p.toLowerCase()); i.path = p; }
  return items;
}

function makePane(card) {
  const items = [], out = el("div"), box = el("div"), go = btn("압축하기"), exec = runner(go, out);
  const fmt = select([["zip", "ZIP (어디서나 열림)"], ["7z", "7Z (더 작게)"]]), level = select([["1", "빠르게"], ["6", "보통 (추천)"], ["9", "가장 작게"]], "6"), pw = el("input", { type: "password", autocomplete: "new-password", placeholder: "비워 두면 암호 없이" }), name = el("input", { placeholder: "압축 파일 이름" });
  const add = (l) => { const first = !items.length; items.push(...l); uniq(items); if (first) name.value = l[0].path.includes("/") ? l[0].path.split("/")[0] : stem(l[0].file.name); out.replaceChildren(); draw(); };
  const big = drop({ title: "압축할 파일이나 폴더를 끌어다 놓으세요", note: "눌러서 파일을 고를 수도 있어요", host: card, onfiles: add });
  const dir = el("input", { type: "file", webkitdirectory: true, hidden: true, onchange: () => { const l = [...dir.files].map((f) => ({ file: f, path: f.webkitRelativePath || f.name })); dir.value = ""; if (l.length) add(l); } });
  const tail = el("div", {}, el("div", { class: "opts" }, field("이름", name), field("형식", fmt), field("압축 정도", level), field("암호 (선택)", pw)), el("div", { class: "row end" }, go));
  const pickDir = el("div", { class: "row end" }, btn("폴더째로 고르기", () => dir.click(), "btn sm"));
  const draw = () => {
    big.hidden = pickDir.hidden = items.length > 0; tail.hidden = !items.length;
    box.replaceChildren(...(items.length ? [el("div", { class: "row" }, el("b", {}, `${items.length}개 파일`), el("span", { class: "sz" }, human(items.reduce((s, i) => s + i.file.size, 0))), el("span", { class: "sp" }), btn("+ 파일", () => big.click(), "btn sm"), btn("+ 폴더", () => dir.click(), "btn sm"), btn("모두 빼기", () => { items.length = 0; out.replaceChildren(); draw(); }, "btn sm")), fileList(items, draw, { sort: false })] : []));
  };
  go.onclick = () => exec(async (r) => {
    const before = items.reduce((s, i) => s + i.file.size, 0), blob = await create(r, items, { fmt: fmt.value, level: +level.value, pw: pw.value });
    return { text: `${human(before)} → ${human(blob.size)}${pw.value ? " · 암호를 걸었어요" : ""}`, files: [{ name: `${safe(name.value) || "압축"}.${fmt.value}`, blob }] };
  });
  card.append(big, dir, pickDir, box, tail, out); draw();
}

function openPane(card) {
  let file = null, arc = null, picked = new Set(); const out = el("div"), box = el("div"), pw = el("input", { type: "password", autocomplete: "off" });
  const all = btn("모두 풀기"), some = btn("고른 것만 풀기", null, "btn"), pwf = el("div", { class: "opts" }, field("암호", pw)), execAll = runner(all, out), execSome = runner(some, out);
  const retry = btn("열기", () => load(), "btn sm");
  const load = async () => {
    arc?.close(); arc = null; picked = new Set(); out.replaceChildren(el("div", { class: "msg info" }, "여는 중…")); draw();
    try { arc = await openArchive(file, pw.value); pwf.hidden = !arc.items.some((x) => x.enc); retry.hidden = true; out.replaceChildren(); } catch (e) {
      if (e instanceof NeedPw) { pwf.hidden = retry.hidden = false; } else if (!(e instanceof Oops)) console.error(e);
      out.replaceChildren(el("div", { class: "msg " + (e instanceof NeedPw && !pw.value ? "info" : "bad"), role: "alert" }, e instanceof NeedPw && !pw.value ? "암호가 걸린 파일이에요. 암호를 적고 [열기]를 눌러 주세요." : e instanceof Oops ? e.message : MSG.broken));
    }
    draw();
  };
  const pick = (l) => { file = l[0].file; pw.value = ""; pwf.hidden = retry.hidden = true; load(); };
  const big = drop({ title: "압축 파일을 끌어다 놓거나 눌러서 고르세요", note: "ZIP · 7Z · TAR(GZ/BZ2/XZ)", multiple: false, host: card, onfiles: pick });
  const tail = el("div", { class: "row end" }, some, all);
  const draw = () => {
    big.hidden = !!file; tail.hidden = !arc; some.disabled = !picked.size;
    const files = arc ? arc.items.filter((x) => !x.dir) : [];
    box.replaceChildren(...(file ? [el("div", { class: "row" }, el("b", { class: "nm" }, file.name), el("span", { class: "sz" }, human(file.size) + (arc ? ` · 파일 ${files.length}개` : "")), btn("다른 파일", () => big.click(), "btn sm"))] : []),
      ...(arc ? [el("ul", { class: "list scroll" }, files.slice(0, 2000).map((x) => el("li", {}, el("input", { type: "checkbox", "aria-label": x.path, onchange: (e) => { e.target.checked ? picked.add(x) : picked.delete(x); some.disabled = !picked.size; } }), el("span", { class: "nm", title: x.path }, (x.enc ? "🔒 " : "") + x.path), el("span", { class: "sz" }, human(x.size)),
        btn("받기", (e) => { const b = e.currentTarget; runner(b, out)(async (r) => { let got; await arc.each(new Set([x]), pw.value, async (p, blob) => { got = blob; }, r); if (!got) throw new Oops(MSG.broken); return { text: x.path.split("/").at(-1), files: [{ name: x.path.split("/").at(-1), blob: got }] }; }); }, "btn sm")))),
        files.length > 2000 && el("p", { class: "sz" }, `목록은 2,000개까지만 보여요. [모두 풀기]는 ${files.length}개를 모두 풀어요.`)].filter(Boolean) : []));
  };
  const extract = async (r, want) => {
    if (arc.items.some((x) => want.has(x) && x.enc) && !pw.value) throw new Oops("암호를 적어 주세요.");
    let n = 0; const base = safe(arcStem(file.name)) || "압축풀기";
    if (window.showDirectoryPicker) {                       // 크롬 · 엣지: 고른 폴더 안에 바로 푼다
      let root; try { root = await window.showDirectoryPicker({ id: "mozzizip", mode: "readwrite" }); } catch (e) { if (e.name === "AbortError") throw e; throw new Oops("이 폴더에는 풀 수 없어요. 새 폴더를 만들어 골라 주세요."); }
      const has = async (nm) => { for (const f of ["getDirectoryHandle", "getFileHandle"]) try { await root[f](nm); return true; } catch (e) { if (e.name === "TypeMismatchError") return true; } return false; };
      let nm = base; for (let k = 2; await has(nm); k++) nm = `${base} (${k})`;       // 있던 파일을 덮어쓰지 않게 새 폴더에
      const top = await root.getDirectoryHandle(nm, { create: true });
      const into = async (parts) => { let d = top; for (const p of parts) d = await d.getDirectoryHandle(p, { create: true }); return d; };
      try { await arc.each(want, pw.value, async (p, blob) => {
        const parts = p.split("/"); if (!blob) return into(parts);
        const w = await (await (await into(parts.slice(0, -1))).getFileHandle(parts.at(-1), { create: true })).createWritable();
        await w.write(blob); await w.close(); n++;
      }, r); } catch (e) { if (!n) await root.removeEntry(nm).catch(() => {}); throw e; }      // 방금 만든 빈 폴더만 치운다 (안에 무언가 있으면 지워지지 않음)
      return { text: `「${nm}」 폴더에 파일 ${n}개를 풀었어요.` };
    }
    if ([...want].filter((x) => !x.dir).length > 20) throw new Oops("이 브라우저는 폴더에 바로 풀 수 없어요. 크롬이나 엣지를 쓰거나, 목록에서 필요한 파일만 받아 주세요.");
    await arc.each(want, pw.value, async (p, blob) => { if (blob) { save(blob, p.split("/").at(-1)); n++; await new Promise((ok) => setTimeout(ok, 300)); } }, r);
    return { text: `파일 ${n}개를 내려받았어요.` };
  };
  all.onclick = () => execAll((r) => extract(r, new Set(arc.items)));
  some.onclick = () => execSome((r) => extract(r, picked));
  pwf.hidden = retry.hidden = true; pw.onkeydown = (e) => { if (e.key === "Enter" && !retry.hidden) load(); };
  card.append(big, box, pwf, el("div", { class: "row", style: "margin-top:10px" }, retry), tail, out); draw();
}

export function mount(host) {
  const chips = el("div", { class: "chips", role: "group", "aria-label": "압축 도구" }), a = el("div", { class: "card" }), b = el("div", { class: "card" });
  const show = (k) => { a.hidden = k !== 0; b.hidden = k !== 1; [...chips.children].forEach((c, i) => c.setAttribute("aria-pressed", String(i === k))); };
  chips.append(el("button", { type: "button", onclick: () => show(0) }, "압축하기"), el("button", { type: "button", onclick: () => show(1) }, "압축 풀기"));
  host.append(el("h1", {}, "MozziZip"), el("p", { class: "lead" }, "파일을 묶고, 암호를 걸고, 받은 압축 파일을 풀어요."), chips, a, b);
  makePane(a); openPane(b); show(0);
}
