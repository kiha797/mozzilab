// 리본 그림 모으기:  node web/cell-src/icons.mjs  →  web/public/cell/icons.js (design/icons/20 · 32 의 그림을 한 파일로)
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const HERE = dirname(fileURLToPath(import.meta.url)), SRC = join(HERE, "../../design/icons"), out = {}, SKIP = new Set(["screenshot", "icon-lib", "background", "spelling", "consolidate", "new-window", "hide", "unhide"]);   // 아직 만들지 않은 기능의 그림은 넣지 않는다
for (const z of ["20", "32"]) for (const f of readdirSync(join(SRC, z))) if (f.endsWith(".svg") && !SKIP.has(f.slice(0, -4))) out[(z === "32" ? "32/" : "") + f.slice(0, -4)] = readFileSync(join(SRC, z, f), "utf8").replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace(/style="stroke:var\(--ic-accent,#457E5F\)"/g, 'class="ax"').replace(/style="fill:var\(--ic-accent,#457E5F\);stroke:none"/g, 'class="af"').trim();
writeFileSync(join(HERE, "../public/cell/icons.js"), `// icons.mjs 로 만든 파일 (직접 고치지 않는다)\nconst I = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\nexport const ico = (n, cls = "m") => { const b = n.startsWith("32/"), d = I[n]; return d == null ? "" : \`<svg class="\${cls}" viewBox="0 0 \${b ? "32 32" : "20 20"}" fill="none" stroke="currentColor" stroke-width="\${b ? 1.7 : 1.4}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">\${d}</svg>\`; };\nexport const has = (n) => n in I;\n`);
console.log(Object.keys(out).length, "개");
