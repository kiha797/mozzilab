// 7Z · TAR(GZ/BZ2/XZ) 열기와 7Z 만들기 (7-Zip WebAssembly). 원본 파일은 복사하지 않고 읽는다
importScripts("/app/vendor/7z/7zz.umd.js");
let S, lines = [], src = "/in/";
const run = (args) => { lines = []; try { S.callMain(args); } catch (x) { lines.push(String(x && x.message || x)); } return lines.join("\n"); };
const fail = (t) => /wrong password|password is incorrect|encrypted archive/i.test(t) ? "password" : /No space|memory|allocation/i.test(t) ? "memory" : "broken";
const start = async (blobs) => {
  S = await SevenZip({ locateFile: () => "/app/vendor/7z/7zz.wasm", noInitialRun: true, print: (s) => { lines.push(s); const m = /(\d+)%/.exec(s); if (m) postMessage({ progress: +m[1] }); }, printErr: (s) => lines.push(s) });
  S.FS.mkdir("/in"); S.FS.mount(S.WORKERFS, { blobs }, "/in"); S.FS.mkdir("/out");
};
const list = (path, pw) => {
  const t = run(["l", "-slt", "-sccUTF-8", `-p${pw || ""}`, path]);
  const body = t.split(/^-{10}$/m)[1];
  if (body == null) return { error: fail(t) };
  return { items: body.split(/\n\s*\n/).map((b) => Object.fromEntries(b.split("\n").map((l) => { const i = l.indexOf(" = "); return i < 0 ? [l.replace(/ =$/, ""), ""] : [l.slice(0, i), l.slice(i + 3)]; }))).filter((x) => x.Path)
    .map((x) => ({ path: x.Path, size: +x.Size || 0, dir: x.Folder === "+" || /^D/.test(x.Attributes || ""), enc: x.Encrypted === "+", date: x.Modified || "" })) };
};
const H = {
  async list({ file, pw }) {
    await start([{ name: "a" + (/(\.tar\.(gz|bz2|xz)|\.t(gz|bz2|xz)|\.7z|\.tar)$/i.exec(file.name) || [".7z"])[0].toLowerCase(), data: file }]);
    src = "/in/" + S.FS.readdir("/in").find((n) => !/^\.\.?$/.test(n));
    let r = list(src, pw);
    if (r.items && r.items.length === 1 && /\.(tar\.\w+|t(gz|bz2|xz))$/.test(src)) {        // tar.gz 는 두 겹: 바깥을 풀고 안의 tar 를 연다
      const t = run(["x", "-y", "-o/out", src]);
      const inner = S.FS.readdir("/out").find((n) => !/^\.\.?$/.test(n));
      if (!inner) return { error: fail(t) };
      S.FS.rename("/out/" + inner, "/inner.tar"); src = "/inner.tar"; r = list(src, pw);
    }
    return r;
  },
  async extract({ pw }) {                      // 풀어서 하나씩 보내고 바로 지운다
    const t = run(["x", "-y", "-bsp1", "-mmt1", `-p${pw || ""}`, "-o/out", src]);
    if (/ERROR|Wrong password/i.test(t)) return { error: fail(t) };
    let n = 0;
    const walk = (d, rel) => { for (const x of S.FS.readdir(d)) { if (x === "." || x === "..") continue; const p = d + "/" + x, st = S.FS.lstat(p);
      if (S.FS.isLink(st.mode)) continue;
      if (S.FS.isDir(st.mode)) { postMessage({ dir: rel + x }); walk(p, rel + x + "/"); } else { const b = S.FS.readFile(p); S.FS.unlink(p); n++; postMessage({ file: rel + x, blob: new Blob([b]) }); } } };
    walk("/out", "");
    return { count: n };
  },
  async create({ items, level, pw }) {
    await start(items.map((i) => ({ name: i.path, data: i.file })));
    S.FS.chdir("/in");
    const t = run(["a", "-t7z", "-y", "-bsp1", "-mmt1", `-mx=${level}`, ...(pw ? [`-p${pw}`, "-mhe=on"] : []), "/out/a.7z", "--", ...new Set(items.map((i) => i.path.split("/")[0]))]);
    try { return { blob: new Blob([S.FS.readFile("/out/a.7z")], { type: "application/x-7z-compressed" }) }; } catch { return { error: fail(t), log: t.slice(-400) }; }
  },
};
onmessage = async (e) => { let r; try { r = await H[e.data.op](e.data); } catch (x) { r = { error: /memory|allocation/i.test(String(x)) ? "memory" : "broken", log: String(x) }; } postMessage({ done: r }); };
