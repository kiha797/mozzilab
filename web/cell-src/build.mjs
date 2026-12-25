// 표 엔진 묶음 만들기:  node web/cell-src/build.mjs <package.json 대로 npm install 한 폴더>
// 결과(web/public/cell/engine.js · engine.css · LICENSES.txt)를 저장소에 함께 올린다. 판을 바꿀 때만 다시 만들면 된다.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, "../public/cell"), MODS = join(resolve(process.argv[2] || HERE), "node_modules");
mkdirSync(OUT, { recursive: true });
// 묶는 도구(esbuild)는 web 폴더에 있으면 그것을, 없으면 재료 폴더 · NODE_PATH 의 것을 쓴다
const { build } = ((l) => { for (const b of l) try { return createRequire(b)("esbuild"); } catch { /* 다음 자리 */ } throw new Error("esbuild 가 없어요. web 폴더에서 npm install 을 먼저 하세요."); })([import.meta.url, join(MODS, "x.js")]);
const r = await build({
  entryPoints: { engine: join(HERE, "engine.js") }, outdir: OUT, bundle: true, minify: true, format: "esm", target: "es2022", nodePaths: [MODS], metafile: true, legalComments: "none",
  // 함수 도움말에 붙은 바깥 주소는 넣지 않는다 (다른 회사 안내로 나가지 않게)
  plugins: [{ name: "no-links", setup(b) { b.onLoad({ filter: /engine-formula[\\/]lib[\\/]es[\\/]locale[\\/]ko-KR\.js$|preset-sheets-core[\\/]lib[\\/].*ko-KR\.js$/ }, (a) => ({ contents: readFileSync(a.path, "utf8").replace(/https:\/\/support\.microsoft\.com[^"'`]*/g, ""), loader: "js" })); } }],
  define: { "process.env.NODE_ENV": '"production"' }, loader: { ".woff2": "dataurl", ".svg": "dataurl", ".png": "dataurl" }, logLevel: "warning",
});
copyFileSync(join(MODS, "exceljs/dist/exceljs.min.js"), join(OUT, "exceljs.min.js"));
copyFileSync(join(MODS, "xlsx/dist/xlsx.full.min.js"), join(OUT, "sheetjs.min.js"));
// 묶음에 들어간 모든 꾸러미의 라이선스 전문
const pk = new Map(), add = (dir) => { const f = join(dir, "package.json"); if (existsSync(f)) { const j = JSON.parse(readFileSync(f, "utf8")); if (j.name && j.version) pk.set(j.name + "@" + j.version, [dir, j]); } };
for (const f of Object.keys(r.metafile.inputs)) { const m = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)/.exec(f.replace(/\\/g, "/")); if (m) add(resolve(m[1])); }
for (const n of ["exceljs", "xlsx"]) add(join(MODS, n));
let txt = "MozziCell 웹에 쓰인 오픈소스\n";
for (const [n, [dir, j]] of [...pk].sort((a, b) => a[0].localeCompare(b[0]))) {
  const lf = readdirSync(dir).find((x) => /^(licen[sc]e|copying)/i.test(x) && statSync(join(dir, x)).isFile());
  txt += `\n\n${"=".repeat(70)}\n${n}  (${typeof j.license === "string" ? j.license : j.license?.type || "?"})\n${"=".repeat(70)}\n${lf ? readFileSync(join(dir, lf), "utf8").trim() : j.homepage || ""}`;
}
writeFileSync(join(OUT, "LICENSES.txt"), txt + "\n");
for (const f of ["engine.js", "engine.css", "exceljs.min.js", "sheetjs.min.js", "LICENSES.txt"]) console.log(f, (statSync(join(OUT, f)).size / 1048576).toFixed(2) + "MB");
console.log("꾸러미", pk.size, [...new Set([...pk.values()].map(([, j]) => (typeof j.license === "string" ? j.license : j.license?.type || "?")))].join(", "));
