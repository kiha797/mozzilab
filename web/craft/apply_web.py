"""MozziPhoto · MozziVector 웹판 만들기 (GitHub Actions `web-craft.yml` 에서 실행)

  python web/craft/apply_web.py apply  photo|vector <원본 폴더> <버전>     원본을 모찌 웹판으로 바꾸기
  python web/craft/apply_web.py pack   photo|vector <만든 폴더> <글꼴 폴더> <결과.zip>  글꼴 · 라이선스를 넣고 ZIP 으로 묶기

이름 · 아이콘 · 링크는 PC 프로그램과 같은 artcraft_kit/apply.py 를 그대로 쓰고, 웹에만 필요한 것을 더한다:
로그인 · 광고 · 업데이트 코드 빼기, 한글 글꼴, 브라우저 언어, 한국어 여는 화면."""
import gzip
import os
import re
import sys
import tempfile
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "artcraft_kit"))
import apply as kit  # noqa: E402
from apply import edit, read, write  # noqa: E402

UI = "crates/ui-egui"
PART = 18 * 1024 * 1024
MAX_FILE = 24 * 1024 * 1024                      # Cloudflare 는 25MB 가 넘는 파일을 받지 않는다


def install_stub(root, app, version, ui_crate):
    write(os.path.join(root, ui_crate, "src", "mozzi.rs"), read(os.path.join(HERE, "mozzi_web.rs")).replace("@@VERSION@@", version))


def page(root, rel, up, name):
    p = os.path.join(root, rel)
    s = read(p)
    for a, b in (('<html lang="en">', '<html lang="ko">'), (f"<title>{up}</title>", f"<title>{name}</title>"),
                 (f"Loading {up}&hellip;", f"{name} 여는 중&hellip; (처음 한 번은 조금 걸려요)")):
        if a not in s:
            raise kit.ApplyError(f"{rel}: 찾지 못했어요: {a}")
        s = s.replace(a, b)
    s = re.sub(r'(<p id="photocraft_stalled">).*?</p>', r'\1평소보다 오래 걸리고 있어요. 열리지 않으면 <a href="">새로고침</a>해 주세요.</p>', s, flags=re.S)
    write(p, s.replace(up, name))


def apply(which, root, version):
    kit.install_mozzi = install_stub
    kit.LICENSE_NOTE = "이 프로그램에 쓰인 오픈소스 구성 요소의 라이선스는 이 화면 주소 뒤에 licenses/ 를 붙이면 볼 수 있습니다."
    {"photo": kit.apply_photo, "vector": kit.apply_vector}[which](root, version)
    edit(root, f"{UI}/src/theme.rs", "    ctx.set_fonts(fonts);\n", "    crate::mozzi::add_korean(&mut fonts);\n    ctx.set_fonts(fonts);\n", count=0)
    if which == "photo":
        web = "apps/photocraft-web/src/web.rs"
        edit(root, web, '        let force_cpu = q.contains("cpu");\n',
             '        let force_cpu = q.contains("cpu");\n'
             '        photocraft_ui_egui::mozzi::set_languages(browser_languages());\n'
             '        photocraft_ui_egui::mozzi::set_korean(\n'
             '            fetch_bytes("fonts/Pretendard-Regular.ttf", None).await.unwrap_or_default(),\n'
             '            fetch_bytes("fonts/Pretendard-SemiBold.ttf", None).await.unwrap_or_default(),\n'
             '        );\n')
        edit(root, f"{UI}/src/i18n/system.rs", '#[cfg(all(not(test), target_arch = "wasm32"))]\nfn detect_system_tags() -> Vec<String> {\n    Vec::new()\n}',
             '#[cfg(all(not(test), target_arch = "wasm32"))]\nfn detect_system_tags() -> Vec<String> {\n    crate::mozzi::languages()\n}')
        page(root, "apps/photocraft-web/index.html", "PhotoCraft", "MozziPhoto")
        page(root, "apps/photocraft-web-boot/index.html", "PhotoCraft", "MozziPhoto")
    else:
        edit(root, "apps/vectorcraft-web/src/web.rs", "        crate::fonts::load_startup_fonts().await;\n",
             "        crate::fonts::load_startup_fonts().await;\n        crate::fonts::load_korean().await;\n")
        f = "apps/vectorcraft-web/src/fonts.rs"
        edit(root, f, "    for _ in 0..BACKGROUND_PARALLEL.min(queue.len()) {\n",
             "    let korean = ctx.clone();\n"
             "    wasm_bindgen_futures::spawn_local(async move {\n"
             "        for file in [\"NanumMyeongjo-Regular.ttf\", \"BlackHanSans-Regular.ttf\", \"DoHyeon-Regular.ttf\", \"Jua-Regular.ttf\"] {\n"
             "            if let Ok(bytes) = fetch(&format!(\"fonts/{file}\"), \"\", BACKGROUND_TIMEOUT_MS).await\n"
             "                && FontDb::global().add_font(bytes) > 0\n"
             "            {\n"
             "                korean.request_repaint();\n"
             "            }\n"
             "        }\n"
             "    });\n"
             "    for _ in 0..BACKGROUND_PARALLEL.min(queue.len()) {\n")
        s = read(os.path.join(root, f))
        write(os.path.join(root, f), s + "\n/// 한글: 화면 글꼴과 문서 글꼴로 함께 쓴다.\npub async fn load_korean() {\n"
              "    let regular = fetch(\"fonts/Pretendard-Regular.ttf\", \"\", STARTUP_TIMEOUT_MS).await.unwrap_or_default();\n"
              "    let bold = fetch(\"fonts/Pretendard-SemiBold.ttf\", \"\", STARTUP_TIMEOUT_MS).await.unwrap_or_default();\n"
              "    for bytes in [&regular, &bold] {\n"
              "        if !bytes.is_empty() {\n"
              "            FontDb::global().add_font(bytes.clone());\n"
              "        }\n"
              "    }\n"
              "    vectorcraft_ui_egui::mozzi::set_korean(regular, bold);\n}\n")
        page(root, "apps/vectorcraft-web/index.html", "VectorCraft", "MozziVector")


def family_name(path):
    """글꼴 파일에 적힌 영문 이름 (ID 16, 없으면 1)"""
    from fontTools.ttLib import TTFont
    names = TTFont(path, lazy=True)["name"]
    for i in (16, 1):
        r = names.getName(i, 3, 1, 0x409)
        if r:
            return r.toUnicode()
    raise kit.ApplyError(f"글꼴 이름을 읽지 못했어요: {path}")


# 큰 실행 파일(wasm)은 압축해 조각으로 올리고, 화면이 열릴 때 이어 붙여 푼다
LOADER = """<script>
window.mozziWasm = async (parts) => {
  const bodies = await Promise.all(parts.map(async (p) => { const r = await fetch(p); if (!r.ok) throw new Error(p + " " + r.status); return r.body; }));
  const joined = new ReadableStream({ async start(c) {
    try { for (const b of bodies) { const r = b.getReader(); for (;;) { const { done, value } = await r.read(); if (done) break; c.enqueue(value); } } c.close(); } catch (e) { c.error(e); }
  } });
  return new Response(joined.pipeThrough(new DecompressionStream("gzip")), { headers: { "Content-Type": "application/wasm" } });
};
</script>
"""


def split_wasm(files, tmp):
    """24MB 가 넘는 wasm → 압축 조각, index.html 은 조각을 읽도록 바꾼다"""
    big = [r for r, p in files.items() if r.endswith(".wasm") and os.path.getsize(p) > MAX_FILE]
    if not big:
        return
    html = read(files["index.html"])
    for rel in big:
        with open(files.pop(rel), "rb") as f:
            data = gzip.compress(f.read(), 9, mtime=0)
        parts = []
        for i in range(0, len(data), PART):
            name = f"{rel[:-5]}-{i // PART}.bin"
            p = os.path.join(tmp, os.path.basename(name))
            with open(p, "wb") as f:
                f.write(data[i:i + PART])
            files[name] = p
            parts.append("./" + name)
        html = re.sub(r'<link\b[^>]*' + re.escape(rel) + r'[^>]*>\s*', "", html)
        html, n = re.subn(r"""(module_or_path\s*:\s*)(['"])[^'"]*""" + re.escape(rel) + r"\2", lambda m: m[1] + "window.mozziWasm([" + ", ".join(f'"{x}"' for x in parts) + "])", html)
        if n != 1:
            raise kit.ApplyError(f"index.html 에서 {rel} 을 여는 곳을 찾지 못했어요 ({n}곳)\n{html[-1500:]}")
        print(f"{rel}: 압축 {len(data) / 1048576:.1f}MB, 조각 {len(parts)}개")
    if "</head>" not in html:
        raise kit.ApplyError("index.html 에 </head> 가 없어요")
    p = os.path.join(tmp, "index.html")
    write(p, html.replace("</head>", LOADER + "</head>", 1))
    files["index.html"] = p


def pack(which, site, fonts, out):
    """site: 만든 웹 폴더, fonts: 받은 글꼴 폴더(*.ttf, *-OFL.txt, licenses/)"""
    root = os.path.abspath(site)
    files = {}
    for d, _, names in os.walk(root):
        for n in names:
            rel = os.path.relpath(os.path.join(d, n), root).replace(os.sep, "/")
            if rel in ("_headers", ".htaccess", "HOSTING.md", "README.md") or rel.startswith("LICENSE"):
                continue
            files[rel] = os.path.join(d, n)
    split_wasm(files, tempfile.mkdtemp())
    lines = []
    for n in sorted(os.listdir(fonts), key=lambda n: (not n.startswith("Pretendard"), n)):
        p = os.path.join(fonts, n)
        if n.endswith(".ttf"):
            files[f"fonts/{n}"] = p
            fam = family_name(p)
            scripts = "Kore" if fam.startswith("Pretendard") else ""
            lines.append(f"{fam} | {n.rsplit('-', 1)[1][:-4]} | fonts/{n} | {scripts} | OFL-1.1")
        elif n.endswith(".txt"):
            files[f"licenses/{n}"] = p
    lic = os.path.join(fonts, "licenses")
    for n in os.listdir(lic):
        files[f"licenses/{n}"] = os.path.join(lic, n)
    links = "".join(f'<li><a href="{n[9:]}">{n[9:]}</a></li>' for n in sorted(files) if n.startswith("licenses/"))
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for rel, p in sorted(files.items()):
            size = os.path.getsize(p)
            if size > MAX_FILE:
                raise kit.ApplyError(f"{rel}: {size / 1048576:.1f}MB, 파일 하나가 24MB 를 넘으면 홈페이지에 올릴 수 없어요")
            z.write(p, rel)
        if which == "photo":
            z.writestr("fonts/manifest.txt", "\n".join(lines) + "\n")
        z.writestr("licenses/index.html", f'<!doctype html><html lang="ko"><meta charset="utf-8"><title>오픈소스 라이선스</title><h1>오픈소스 라이선스</h1><ul>{links}</ul></html>')
    print("\n".join(lines))
    print(f"{out}: 파일 {len(files) + 2}개, {os.path.getsize(out) / 1048576:.1f}MB")


if __name__ == "__main__":
    try:
        if sys.argv[1] == "apply":
            apply(sys.argv[2], os.path.abspath(sys.argv[3]), sys.argv[4])
        else:
            pack(*sys.argv[2:6])
    except kit.ApplyError as e:
        print("[오류] " + str(e))
        sys.exit(1)
    print("완료!")
