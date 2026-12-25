// 홈페이지 배포 직전에 실행 (wrangler.toml 의 [build]):
// 다운로드 페이지(GitHub Releases)에서 MozziDocs 웹 버전(MozziDocs_Web.zip)을 받아 web/public/docs 에 푼다.
// - 받을 버전은 web/hwp-version.txt (설치파일 배포가 끝나면 자동으로 바뀜)
// - 받지 못하면 배포를 멈춰서, 홈페이지에 /docs/ 가 빠진 채로 올라가지 않게 한다
// - 내 PC 에서 시험할 때 건너뛰려면 MOZZI_SKIP_HWP=1
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(WEB, "public", "docs");
const REPO = "kiha797/mozzilab";

if (process.env.MOZZI_SKIP_HWP === "1") {
  console.log("MozziDocs 웹: 건너뜀 (MOZZI_SKIP_HWP=1)");
  process.exit(0);
}
async function download(what, urls) {
  for (let i = 1; ; i++) {
    try {
      let r;
      for (const url of urls) { r = await fetch(url, { redirect: "follow" }); if (r.ok) break; }
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return Buffer.from(await r.arrayBuffer());
    } catch (e) {
      console.log(`  ${what} ${i}번째 실패: ${e.message}`);
      if (i === 4) { console.error(`${what} 웹을 받지 못해 배포를 멈춥니다.`); process.exit(1); }
      await new Promise((ok) => setTimeout(ok, 2000 * i));
    }
  }
}

// ZIP 풀기 (압축 안 함 · deflate 두 가지만 쓰임)
function unzip(zip, out, fix = (name, data) => data) {
  let eocd = zip.length - 22;
  while (eocd >= 0 && zip.readUInt32LE(eocd) !== 0x06054b50) eocd--;
  if (eocd < 0) { console.error("ZIP 파일이 올바르지 않아요."); process.exit(1); }
  const count = zip.readUInt16LE(eocd + 10);
  let p = zip.readUInt32LE(eocd + 16);
  rmSync(out, { recursive: true, force: true });
  let files = 0;
  for (let n = 0; n < count; n++) {
    const method = zip.readUInt16LE(p + 10);
    const csize = zip.readUInt32LE(p + 20);
    const nlen = zip.readUInt16LE(p + 28), xlen = zip.readUInt16LE(p + 30), clen = zip.readUInt16LE(p + 32);
    const local = zip.readUInt32LE(p + 42);
    const name = zip.toString("utf8", p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    if (name.endsWith("/")) continue;
    const target = normalize(join(out, name));
    if (!target.startsWith(out)) continue; // 폴더 밖으로 나가는 이름은 무시
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const raw = zip.subarray(start, start + csize);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, fix(name, method === 8 ? inflateRawSync(raw) : raw));
    files++;
  }
  if (!existsSync(join(out, "index.html"))) { console.error(`웹 버전에 index.html 이 없어요: ${out}`); process.exit(1); }
  return files;
}

const version = readFileSync(join(WEB, "hwp-version.txt"), "utf8").trim();
const docs = download("MozziDocs", ["MozziDocs_Web.zip", "MochiHwp_Web.zip"].map((f) => `https://github.com/${REPO}/releases/download/v${version}/${f}`)); // 두 번째는 예전 파일 이름 (v1.3.11 까지)

// MozziPhoto · MozziVector 웹판: 받을 판은 web/craft/version.txt (web-craft.yml 이 만들고 나서 자동으로 바뀜)
const CRAFT = join(WEB, "craft", "version.txt");
if (existsSync(CRAFT)) {
  const n = readFileSync(CRAFT, "utf8").trim();
  await Promise.all([["photo", "MozziPhoto"], ["vector", "MozziVector"]].map(async ([dir, name]) => {
    const zip = await download(name, [`https://github.com/${REPO}/releases/download/web-craft-${n}/${name}_Web.zip`]);
    console.log(`${name} 웹 ${n} 준비 완료: 파일 ${unzip(zip, join(WEB, "public", dir))}개 → web/public/${dir}`);
  }));
}

// 예전 웹 버전은 /hwp/ 주소로 만들어져 있어서 새 주소로 바꿔 준다
// 글꼴 목록에는 프로그램이 이름을 아는 글꼴(굴림 · 궁서 등)이 빠져 있어서, PC 에 설치된 것이면 모두 나오게 한다
const HIDE = /(function \w+\(e=)\{\}(\)\{return \w+\(\w+\(e\)\.map\(e=>e\.displayName\)\)\})/;
let shown = 0;
const files = unzip(await docs, OUT, (name, data) => {
  if (!/\.(html|js|css|webmanifest|json)$/.test(name)) return data;
  const old = data.toString("utf8");
  let s = old.replaceAll("/hwp/", "/docs/");
  if (/assets\/index-.*\.js$/.test(name)) s = s.replace(HIDE, (_, a, b) => (shown++, `${a}{includeRegistered:!0}${b}`));
  return s === old ? data : Buffer.from(s);
});
if (!shown) console.log("  알림: MozziDocs 글꼴 목록 고칠 자리를 찾지 못했어요 (기본 글꼴 일부가 「시스템 글꼴」에 안 보일 수 있음)");
// 위쪽 막대는 저장소의 최신 것으로 (막대만 바꿀 때 설치파일을 다시 만들지 않아도 되게)
copyFileSync(join(WEB, "..", "mochi_hwp", "web", "mozzi-web.js"), join(OUT, "mozzi-web.js"));

// 라이선스 원문 (/docs/licenses/): 함께 넣은 글꼴과 원본 프로그램. 라이선스 의무라서 빠지면 안 된다
const LIC = join(OUT, "licenses"), FONTS = join(WEB, "..", "mochi_hwp", "licenses", "fonts");
mkdirSync(LIC, { recursive: true });
for (const f of readdirSync(FONTS)) if (f.endsWith("-OFL.txt")) copyFileSync(join(FONTS, f), join(LIC, f));
for (const f of readdirSync(join(OUT, "fonts"))) if (/OFL.*\.txt$/.test(f)) copyFileSync(join(OUT, "fonts", f), join(LIC, f));
const up = JSON.parse(readFileSync(join(WEB, "..", "artcraft_kit", "upstream.json"), "utf8")).hwp;
const raw = `${up.repo.replace(/\.git$/, "").replace("github.com", "raw.githubusercontent.com")}/${up.rev}/`;
const take = async (file, urls, instead) => {
  for (const u of urls) try { const r = await fetch(u, { signal: AbortSignal.timeout(10000) }); if (r.ok) return writeFileSync(join(LIC, file), await r.text()); } catch { /* 다음 주소 */ }
  console.log(`  알림: ${file} 원문을 받지 못해 안내 글로 대신합니다`);
  writeFileSync(join(LIC, file), instead + "\n");
};
await Promise.all([
  take("PROGRAM-LICENSE.txt", [raw + "LICENSE"], `MIT License - ${up.repo}`),
  take("THIRD_PARTY.txt", [raw + "THIRD_PARTY_LICENSES.md", raw + "THIRD_PARTY.md"], `${up.repo}`),
  take("LatinModernMath-GUST.txt", ["https://www.gust.org.pl/projects/e-foundry/licenses/GUST-FONT-LICENSE.txt"], "Latin Modern Math: Copyright 2012-2014 B. Jackowski, P. Strzelczyk, P. Pianowski (GUST e-foundry). GUST Font License - https://www.gust.org.pl/projects/e-foundry/licenses"),
]);
writeFileSync(join(LIC, "index.html"), `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><title>오픈소스 라이선스</title><h1>MozziDocs 웹 오픈소스 라이선스</h1><ul>${readdirSync(LIC).filter((f) => f.endsWith(".txt")).map((f) => `<li><a href="${f}">${f}</a></li>`).join("")}</ul></html>`);
console.log(`MozziDocs 웹 v${version} 준비 완료: 파일 ${files}개 → web/public/docs`);
