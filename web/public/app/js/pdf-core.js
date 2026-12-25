// PDF 작업 모음 (화면과 분리). PC 프로그램 mochi_pdf/pdf_tools.py 와 같은 기능을 브라우저에서 한다.
import { Oops, script, stem } from "./ui.js";

const V = "/app/vendor/";
export const lib = async () => { await script(V + "pdf-lib.min.js"); return window.PDFLib; };
let pdfjs;
async function viewer() {
  if (!pdfjs) {
    pdfjs = await import(V + "pdfjs/pdf.min.js");
    pdfjs.GlobalWorkerOptions.workerSrc = V + "pdfjs/pdf.worker.min.js";
  }
  return pdfjs;
}
// 미리보기 · 그림 바꾸기용으로 연다. 다 쓰면 doc.loadingTask.destroy()
export async function openView(bytes) {
  const js = await viewer();
  return js.getDocument({ data: bytes.slice(), cMapUrl: V + "pdfjs/cmaps/", cMapPacked: true, standardFontDataUrl: V + "pdfjs/standard_fonts/", wasmUrl: V + "pdfjs/wasm/", iccUrl: V + "pdfjs/iccs/" }).promise;
}

// QPDF 는 따로 도는 작업자에서 실행 (화면이 멈추지 않게)
function qpdf(args, input) {
  return new Promise((ok, no) => {
    const w = new Worker("/app/js/qpdf-worker.js");
    w.onmessage = (e) => { w.terminate(); ok(e.data); };
    w.onerror = () => { w.terminate(); no(new Oops("PDF 도구를 불러오지 못했어요. 새로고침한 뒤 다시 시도해 주세요.")); };
    w.postMessage({ args, input });
  });
}

export async function read(file) {
  const b = new Uint8Array(await file.arrayBuffer());
  const head = new TextDecoder("latin1").decode(b.subarray(0, 1024));
  if (!head.includes("%PDF-")) throw new Oops(`PDF 파일이 아니에요: ${file.name}`);
  return b;
}
// 읽기 암호 없이 열리는 PDF 는 그대로 열고, 암호가 필요하면 안내한다
export async function open(file) {
  const { PDFDocument } = await lib();
  let bytes = await read(file);
  try { return { doc: await PDFDocument.load(bytes, { updateMetadata: false }), bytes }; } catch (e) {
    if (!/encrypted/i.test(e?.message || "")) throw new Oops(`열 수 없는 PDF예요: ${file.name}`);
  }
  const r = await qpdf(["--password=", "--decrypt", "/in.pdf", "/out.pdf"], bytes);
  if (!r.output) throw new Oops(`암호가 걸린 PDF예요: ${file.name}\n「암호」 도구에서 먼저 암호를 풀어 주세요.`);
  bytes = r.output;
  return { doc: await PDFDocument.load(bytes, { updateMetadata: false }), bytes };
}
const pdfBlob = (b) => new Blob([b], { type: "application/pdf" });

// '1-3, 5, 8-' → [[0,1,2],[4],[7,…]]
export function ranges(text, total) {
  text = (text || "").replace(/\s/g, "").replace(/~/g, "-");
  if (!text) return [Array.from({ length: total }, (_, i) => i)];
  const out = [];
  for (const p of text.split(",").filter(Boolean)) {
    const m = /^(\d*)(-?)(\d*)$/.exec(p);
    if (!m || (!m[1] && !m[3])) throw new Oops(`쪽 범위를 확인해 주세요: ${p}  (예: 1-3, 5, 8-)`);
    const a = m[1] ? +m[1] : 1, b = m[2] ? (m[3] ? +m[3] : total) : a;
    if (a < 1 || b > total || a > b) throw new Oops(`쪽 범위가 맞지 않아요: ${p}  (이 PDF는 1~${total}쪽)`);
    out.push(Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i));
  }
  if (!out.length) throw new Oops("쪽 범위를 적어 주세요. 예: 1-3, 5, 8-");
  return out;
}

export async function merge(report, files) {
  if (files.length < 2) throw new Oops("합칠 PDF를 2개 이상 추가해 주세요.");
  const { PDFDocument } = await lib(), out = await PDFDocument.create();
  for (let i = 0; i < files.length; i++) {
    await report(i * 90 / files.length, `합치는 중: ${files[i].name}`);
    const { doc } = await open(files[i]);
    for (const p of await out.copyPages(doc, doc.getPageIndices())) out.addPage(p);
  }
  await report(95, "저장하는 중…");
  return { blob: pdfBlob(await out.save()), pages: out.getPageCount() };
}

export async function split(report, file, mode, text, every) {
  const { PDFDocument } = await lib(), { doc } = await open(file), total = doc.getPageCount(), name = stem(file.name);
  let groups;
  if (mode === "each") groups = doc.getPageIndices().map((i) => [i]);
  else if (mode === "every") { const n = Math.max(1, Math.floor(+every) || 1); groups = []; for (let i = 0; i < total; i += n) groups.push(Array.from({ length: Math.min(n, total - i) }, (_, k) => i + k)); }
  else if (mode === "pick") groups = [ranges(text, total).flat()];
  else groups = ranges(text, total);
  const files = [], used = new Set();
  for (let g = 0; g < groups.length; g++) {
    await report(g * 95 / groups.length, `${g + 1}/${groups.length} 만드는 중…`);
    const out = await PDFDocument.create(), pg = groups[g];
    for (const p of await out.copyPages(doc, pg)) out.addPage(p);
    const base = mode === "pick" ? `${name}_선택한쪽` : `${name}_${pg.length === 1 ? pg[0] + 1 : `${pg[0] + 1}-${pg.at(-1) + 1}`}쪽`;
    let nm = base; for (let k = 2; used.has(nm); k++) nm = `${base} (${k})`;
    used.add(nm); files.push({ name: nm + ".pdf", blob: pdfBlob(await out.save()) });
  }
  return files;
}

// order = [{i: 원래 쪽(0부터), rot: 추가 회전각}]
export async function arrange(report, doc, order) {
  if (!order.length) throw new Oops("남은 쪽이 없어요. 적어도 한 쪽은 남겨 주세요.");
  const { PDFDocument, degrees } = await lib(), out = await PDFDocument.create();
  await report(30, "쪽을 정리하는 중…");
  (await out.copyPages(doc, order.map((o) => o.i))).forEach((p, k) => {
    if (order[k].rot % 360) p.setRotation(degrees((((p.getRotation().angle + order[k].rot) % 360) + 360) % 360));
    out.addPage(p);
  });
  await report(90, "저장하는 중…");
  return pdfBlob(await out.save());
}

const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const toBlob = async (c, type, q) => { const b = await new Promise((r) => c.toBlob(r, type, q)); if (!b) throw new RangeError("canvas memory"); return b; };

// 사진의 회전 정보(EXIF). 1 이면 그대로 넣어도 된다
function orientation(b) {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 2;
  while (p + 4 < d.byteLength && d.getUint8(p) === 0xff) {
    const mark = d.getUint8(p + 1), len = d.getUint16(p + 2);
    if (mark === 0xda) break;
    if (mark === 0xe1 && p + 18 < d.byteLength && d.getUint32(p + 4) === 0x45786966) {
      const t = p + 10, le = d.getUint16(t) === 0x4949, ifd = t + d.getUint32(t + 4, le);
      if (ifd + 2 > d.byteLength) return 1;
      for (let i = 0, n = d.getUint16(ifd, le); i < n && ifd + 14 + i * 12 <= d.byteLength; i++)
        if (d.getUint16(ifd + 2 + i * 12, le) === 0x112) return d.getUint16(ifd + 10 + i * 12, le);
      return 1;
    }
    p += 2 + len;
  }
  return 1;
}

export async function fromImages(report, files, size, marginMm) {
  if (!files.length) throw new Oops("사진을 추가해 주세요.");
  const { PDFDocument } = await lib(), out = await PDFDocument.create(), m = (+marginMm || 0) * 72 / 25.4;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    await report(i * 95 / files.length, `넣는 중: ${f.name}`);
    const b = new Uint8Array(await f.arrayBuffer());
    let img;
    try {
      if (b[0] === 0xff && b[1] === 0xd8 && orientation(b) === 1) img = await out.embedJpg(b);
      else if (b[0] === 0x89 && b[1] === 0x50) img = await out.embedPng(b);
    } catch { img = null; }
    if (!img) {
      let bmp;
      try { bmp = await createImageBitmap(f, { imageOrientation: "from-image" }); } catch { throw new Oops(`열 수 없는 그림이에요: ${f.name}`); }
      const c = canvas(bmp.width, bmp.height), g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0); bmp.close();
      img = await out.embedJpg(new Uint8Array(await (await toBlob(c, "image/jpeg", 0.92)).arrayBuffer()));
    }
    const iw = img.width, ih = img.height, A4 = [595.28, 841.89];
    const [pw, ph] = size === "a4" ? A4 : size === "a4-landscape" ? [A4[1], A4[0]] : [iw * 0.75 + 2 * m, ih * 0.75 + 2 * m];
    const s = Math.min((pw - 2 * m) / iw, (ph - 2 * m) / ih), w = iw * s, h = ih * s;
    out.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  }
  return pdfBlob(await out.save());
}

export async function render(page, scale) {
  const vp = page.getViewport({ scale }), c = canvas(vp.width, vp.height);
  await page.render({ canvas: c, viewport: vp }).promise;
  return c;
}

export async function toImages(report, file, dpi, fmt, text) {
  const { bytes } = await open(file), doc = await openView(bytes), files = [];
  try {
    const list = ranges(text, doc.numPages).flat();
    for (let k = 0; k < list.length; k++) {
      await report(k * 95 / list.length, `${list[k] + 1}쪽을 그림으로 바꾸는 중…`);
      const page = await doc.getPage(list[k] + 1), c = await render(page, dpi / 72);
      files.push({ name: `${stem(file.name)}_${String(list[k] + 1).padStart(3, "0")}.${fmt}`, blob: await toBlob(c, fmt === "jpg" ? "image/jpeg" : "image/png", 0.92) });
      c.width = c.height = 0; page.cleanup();
    }
  } finally { doc.loadingTask.destroy(); }
  return files;
}

const LEVEL = { low: [0.85, 2400], medium: [0.7, 1800], high: [0.5, 1200] };

// PNG 방식 예측(Predictor 10~15)을 풀어 원래 점 자료로
function unpredict(data, row, bpp) {
  const n = Math.floor(data.length / (row + 1)), out = new Uint8Array(n * row);
  for (let y = 0; y < n; y++) {
    const t = data[y * (row + 1)], s = y * (row + 1) + 1, o = y * row;
    for (let x = 0; x < row; x++) {
      const a = x >= bpp ? out[o + x - bpp] : 0, b = y ? out[o - row + x] : 0, c = y && x >= bpp ? out[o - row + x - bpp] : 0;
      let p = 0;
      if (t === 1) p = a; else if (t === 2) p = b; else if (t === 3) p = (a + b) >> 1;
      else if (t === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[o + x] = data[s + x] + p;
    }
  }
  return out;
}

export async function compress(report, file, level) {
  const L = await lib(), { PDFName: N, PDFRawStream, PDFArray, PDFNumber, PDFDict } = L;
  const { doc, bytes } = await open(file), [q, max] = LEVEL[level], ctx = doc.context;
  const get = (d, k) => d.lookup(N.of(k));
  const comps = (cs) => {                     // 색 종류 → 색 개수. 모르는 종류는 0 (건드리지 않음)
    if (cs === N.of("DeviceRGB")) return 3;
    if (cs === N.of("DeviceGray")) return 1;
    if (cs instanceof PDFArray && cs.lookup(0) === N.of("ICCBased")) { const n = cs.lookup(1)?.dict?.lookup(N.of("N"))?.asNumber?.(); return n === 3 || n === 1 ? n : 0; }
    if (cs instanceof PDFArray && cs.lookup(0) === N.of("CalRGB")) return 3;
    return 0;
  };
  const imgs = ctx.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && get(o.dict, "Subtype") === N.of("Image"));
  const masks = new Set();
  for (const [, o] of imgs) for (const k of ["SMask", "Mask"]) { const r = o.dict.get(N.of(k)); if (r) masks.add(r.toString()); }
  let changed = 0;
  for (let i = 0; i < imgs.length; i++) {
    await report(i * 80 / imgs.length, `그림 ${i + 1}/${imgs.length} 줄이는 중…`);
    const [ref, o] = imgs[i], d = o.dict;
    try {
      const w = get(d, "Width").asNumber(), h = get(d, "Height").asNumber(), n = comps(get(d, "ColorSpace"));
      if (masks.has(ref.toString()) || !n || w * h < 22500 || d.has(N.of("Decode")) || get(d, "Mask") instanceof PDFArray) continue;
      let f = get(d, "Filter"); if (f instanceof PDFArray) { if (f.size() !== 1) continue; f = f.lookup(0); }
      let src;
      if (f === N.of("DCTDecode")) src = await createImageBitmap(new Blob([o.contents], { type: "image/jpeg" }), { imageOrientation: "none" });
      else if (f === N.of("FlateDecode") && get(d, "BitsPerComponent")?.asNumber() === 8) {
        let parm = get(d, "DecodeParms"); if (parm instanceof PDFArray) parm = parm.lookup(0);
        const pred = parm instanceof PDFDict ? get(parm, "Predictor")?.asNumber() ?? 1 : 1;
        if (pred === 2) continue;
        let raw = new Uint8Array(await new Response(new Blob([o.contents]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
        if (pred >= 10) raw = unpredict(raw, w * n, n);
        if (raw.length < w * h * n) continue;
        const px = new ImageData(w, h);
        for (let a = 0, b = 0; a < px.data.length; a += 4, b += n) { px.data[a] = raw[b]; px.data[a + 1] = raw[n === 3 ? b + 1 : b]; px.data[a + 2] = raw[n === 3 ? b + 2 : b]; px.data[a + 3] = 255; }
        src = await createImageBitmap(px);
      } else continue;
      const s = Math.min(1, max / Math.max(w, h)), c = canvas(w * s, h * s), g = c.getContext("2d");
      g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, c.width, c.height); src.close();
      const jpg = new Uint8Array(await (await toBlob(c, "image/jpeg", q)).arrayBuffer());
      if (jpg.length >= o.contents.length) continue;
      const nd = d.clone(ctx);
      nd.set(N.of("Width"), PDFNumber.of(c.width)); nd.set(N.of("Height"), PDFNumber.of(c.height)); nd.set(N.of("ColorSpace"), N.of("DeviceRGB"));
      nd.set(N.of("BitsPerComponent"), PDFNumber.of(8)); nd.set(N.of("Filter"), N.of("DCTDecode")); nd.delete(N.of("DecodeParms"));
      ctx.assign(ref, PDFRawStream.of(nd, jpg));
      changed++;
    } catch (e) { console.warn("그림 건너뜀", e); }          // 바꿀 수 없는 그림은 그대로 둔다
  }
  await report(85, "정리해서 저장하는 중…");
  let out = changed ? await doc.save() : bytes;
  const r = await qpdf(["--object-streams=generate", "--recompress-flate", "--compression-level=9", "/in.pdf", "/out.pdf"], out);
  if (r.output && r.output.length < out.length) out = r.output;
  const same = out.length >= file.size;
  return { blob: same ? file : pdfBlob(out), before: file.size, after: same ? file.size : out.length };
}

export async function lock(report, file, password) {
  if (!password) throw new Oops("암호를 적어 주세요.");
  await report(30, "암호를 거는 중…");
  const { bytes } = await open(file);
  const r = await qpdf(["--encrypt", `--user-password=${password}`, `--owner-password=${password}`, "--bits=256", "--", "/in.pdf", "/out.pdf"], bytes);
  if (!r.output) throw new Oops("암호를 걸지 못했어요. 파일이 손상되었을 수 있어요.");
  return pdfBlob(r.output);
}
export async function unlock(report, file, password) {
  await report(30, "암호를 푸는 중…");
  const bytes = await read(file);
  let enc = false;                                          // 암호 정보(/Encrypt)는 어떤 PDF든 그대로 읽히는 자리에 있다
  for (let i = bytes.indexOf(47); i >= 0 && !enc; i = bytes.indexOf(47, i + 1)) enc = bytes[i + 1] === 69 && bytes[i + 2] === 110 && String.fromCharCode(...bytes.subarray(i, i + 8)) === "/Encrypt";
  if (!enc) throw new Oops("암호가 걸려 있지 않은 PDF예요.");
  const r = await qpdf([`--password=${password}`, "--decrypt", "/in.pdf", "/out.pdf"], bytes);
  if (!r.output) throw new Oops("암호가 맞지 않아요. 다시 확인해 주세요.");
  return pdfBlob(r.output);
}
