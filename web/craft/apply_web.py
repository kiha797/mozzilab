"""MozziPhoto · MozziVector 웹판 만들기 (GitHub Actions `web-craft.yml` 에서 실행)

  python web/craft/apply_web.py apply  photo|vector <원본 폴더> <버전>     원본을 모찌 웹판으로 바꾸기
  python web/craft/apply_web.py pack   photo|vector <만든 폴더> <글꼴 폴더> <결과.zip>  글꼴 · 라이선스를 넣고 ZIP 으로 묶기

이름 · 아이콘 · 링크는 PC 프로그램과 같은 artcraft_kit/apply.py 를 그대로 쓰고, 웹에만 필요한 것을 더한다:
로그인 · 광고 · 업데이트 코드 빼기, 한글 글꼴, 이용자 PC 글꼴(mozzi_fonts.rs), 브라우저 언어, 한국어 여는 화면."""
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


def pc_fonts(root, which):
    """이용자 PC 에 설치된 글꼴을 글꼴 메뉴에 넣고, 쓰일 때 읽는다 (홈페이지 app/js/fonts.js 의 bridge 와 짝)"""
    app = f"apps/{which}craft-web/src"
    write(os.path.join(root, app, "mozzi_fonts.rs"), read(os.path.join(HERE, "mozzi_fonts.rs")))
    edit(root, f"{app}/main.rs", '#[cfg(target_arch = "wasm32")]\nmod web;\n', '#[cfg(target_arch = "wasm32")]\nmod mozzi_fonts;\n\n#[cfg(target_arch = "wasm32")]\nmod web;\n')
    {"photo": pc_fonts_photo, "vector": pc_fonts_vector}[which](root, app)


def pc_fonts_photo(root, app):
    web = f"{app}/web.rs"
    edit(root, web, "                    load_font_manifest(served.clone(), cc.egui_ctx.clone());\n",
         "                    load_font_manifest(served.clone(), cc.egui_ctx.clone());\n"
         "                    listen_pc_fonts(served.clone(), cc.egui_ctx.clone());\n")
    edit(root, web, "/// Reads the served font manifest, if the host has one,", '''/// 이용자 PC 글꼴: 목록을 받아 글꼴 메뉴에 넣는다. 파일은 고르거나 문서에 쓰일 때 읽는다.
const PC_FONT: &str = "local";

fn listen_pc_fonts(served: Served, ctx: egui::Context) {
    crate::mozzi_fonts::listen(move |fonts| {
        photocraft_ui_egui::mozzi::set_font_labels(fonts.iter().map(|f| (f.family.clone(), f.label.clone())).collect());
        {
            let mut s = served.lock().unwrap_or_else(|e| e.into_inner());
            for f in &fonts {
                s.files.entry(f.family.clone()).or_insert_with(|| vec![(PC_FONT.to_owned(), None)]);
            }
        }
        served_fonts::add_families(fonts.into_iter().map(|f| f.family));
        ctx.request_repaint();
    });
}

/// Reads the served font manifest, if the host has one,''')
    edit(root, web, ".unwrap_or_else(|e| e.into_inner()).files = files;", ".unwrap_or_else(|e| e.into_inner()).files.extend(files);")
    edit(root, web, "                match fetch_bytes(&file, integrity.as_deref()).await {\n                    Ok(bytes) => {\n                        served.lock()",
         "                if file == PC_FONT {\n"
         "                    let files = crate::mozzi_fonts::bytes(&family).await;\n"
         "                    served.lock().unwrap_or_else(|e| e.into_inner()).arrived.extend(files.into_iter().map(|(_, bytes)| (family.clone(), bytes)));\n"
         "                    ctx.request_repaint();\n"
         "                    return;\n"
         "                }\n"
         "                match fetch_bytes(&file, integrity.as_deref()).await {\n                    Ok(bytes) => {\n                        served.lock()")
    # 파일 속 이름과 브라우저가 부르는 이름이 달라도, 메뉴에 보인 이름으로 찾을 수 있게 등록한다
    edit(root, f"{UI}/src/served_fonts.rs", "eng.fonts.register_font_data(bytes);", "eng.fonts.register_named(bytes, &family);")
    edit(root, "crates/text/src/fonts.rs", "    /// Registers embedded font data without copying it.\n", '''    /// [`Self::register_font_data`], and under `family` too when the font's own names don't have it.
    pub fn register_named(&mut self, bytes: Vec<u8>, family: &str) -> Vec<String> {
        let blob = Blob::new(Arc::new(bytes));
        let mut names = self.register_blob(blob.clone(), None);
        if !names.iter().any(|n| n == family) {
            names.extend(self.register_blob(blob, Some(family)));
        }
        names
    }

    /// Registers embedded font data without copying it.
''')
    # 글꼴 메뉴는 한글 이름으로
    edit(root, "crates/engine/src/prefs.rs", "            show_font_names_in_english: true,\n", "            show_font_names_in_english: false,\n")
    tool = f"{UI}/src/type_tool.rs"
    edit(root, tool, "    type Cached = Option<(u64, Arc<HashMap<String, String>>)>;\n", "    type Cached = Option<((u64, u64), Arc<HashMap<String, String>>)>;\n")
    edit(root, tool, "    let key = photocraft_text::fonts::shared_generation();\n    let mut cached = LOCALIZED",
         "    let key = (photocraft_text::fonts::shared_generation(), photocraft_text::served::generation());\n    let mut cached = LOCALIZED")
    edit(root, tool, "    let v = Arc::new(photocraft_text::shared().lock().map(|mut e| e.fonts.localized_family_names()).unwrap_or_default());\n",
         "    let mut v = photocraft_text::shared().lock().map(|mut e| e.fonts.localized_family_names()).unwrap_or_default();\n"
         "    v.extend(crate::mozzi::font_labels());\n"
         "    let v = Arc::new(v);\n")


def pc_fonts_vector(root, app):
    edit(root, f"{app}/web.rs", "                crate::fonts::spawn_background_fonts(ctx.clone());\n",
         "                crate::fonts::spawn_background_fonts(ctx.clone());\n                crate::fonts::listen_pc_fonts(ctx.clone());\n")
    # 글꼴 파일은 쓰일 때 읽으므로, 다 읽으면 그 글꼴을 쓰는 글자를 다시 배치하고 그린다
    edit(root, f"{app}/web.rs", "        app.logic(ctx);\n        crate::api::poll_replies();\n",
         "        if crate::fonts::pc_fonts_arrived() {\n            app.session.fonts_arrived();\n        }\n        app.logic(ctx);\n        crate::api::poll_replies();\n")
    edit(root, "crates/engine/src/cmd/fonts.rs", "pub(crate) fn rescan(s: &mut Session, _: &Value) -> Result<Value> {\n", '''impl Session {
    /// 글꼴이 새로 들어왔다: 열린 문서의 글자를 다시 배치하고 그린다 (문서를 고친 것이 아니라 저장 표시는 그대로)
    pub fn fonts_arrived(&mut self) {
        // 돌려주는 값은 글꼴 수뿐이다.
        let _ = rescan(self, &Value::Null);
    }
}

pub(crate) fn rescan(s: &mut Session, _: &Value) -> Result<Value> {
''')
    f = os.path.join(root, app, "fonts.rs")
    write(f, read(f) + '''
thread_local! {
    static PC_CTX: std::cell::RefCell<Option<egui::Context>> = const { std::cell::RefCell::new(None) };
    static PC_ASKED: std::cell::RefCell<std::collections::HashSet<String>> = std::cell::RefCell::new(std::collections::HashSet::new());
    static PC_ARRIVED: Cell<bool> = const { Cell::new(false) };
}

/// 지난번에 물어본 뒤로 PC 글꼴 파일을 새로 읽었나
pub fn pc_fonts_arrived() -> bool {
    PC_ARRIVED.with(|a| a.replace(false))
}

fn pc_repaint() {
    PC_CTX.with(|c| {
        if let Some(ctx) = c.borrow().as_ref() {
            ctx.request_repaint();
        }
    });
}

/// 이용자 PC 글꼴: 목록을 받아 글꼴 메뉴에 넣는다. 파일은 쓰일 때 [`want_pc_font`] 가 읽는다.
pub fn listen_pc_fonts(ctx: egui::Context) {
    PC_CTX.with(|c| *c.borrow_mut() = Some(ctx));
    crate::mozzi_fonts::listen(|fonts| {
        FontDb::global().set_installed(fonts.into_iter().map(|f| (f.family, f.label, f.styles)).collect(), want_pc_font);
        pc_repaint();
    });
}

fn want_pc_font(family: &str) {
    if !PC_ASKED.with(|a| a.borrow_mut().insert(family.to_owned())) {
        return;
    }
    let family = family.to_owned();
    wasm_bindgen_futures::spawn_local(async move {
        let files = crate::mozzi_fonts::bytes(&family).await;
        if FontDb::global().add_installed(&family, files) > 0 {
            PC_ARRIVED.with(|a| a.set(true));
            pc_repaint();
        }
    });
}
''')
    db = "crates/text/src/fontdb.rs"
    edit(root, db, "    pub(crate) fn is_loaded(&self, family: &str) -> bool {", "    pub fn is_loaded(&self, family: &str) -> bool {")
    # 아직 읽지 않은 글꼴이 필요하면 읽어 달라고 한다 (읽을 때까지는 기본 글꼴로 보인다)
    edit(root, db, "        found\n            .or_else(|| self.find(FALLBACK_FAMILY, style))\n",
         "        #[cfg(target_arch = \"wasm32\")]\n        if found.is_none() {\n            self.want_installed(family);\n        }\n"
         "        found\n            .or_else(|| self.find(FALLBACK_FAMILY, style))\n")
    s = read(os.path.join(root, db))
    write(os.path.join(root, db), s + '''
/// 이용자 PC 글꼴 (웹): 목록만 먼저 받아 두고, 글꼴이 쓰일 때 이 함수로 읽어 달라고 한다.
#[cfg(target_arch = "wasm32")]
static WANT_INSTALLED: std::sync::OnceLock<fn(&str)> = std::sync::OnceLock::new();

#[cfg(target_arch = "wasm32")]
impl FontDb {
    /// 설치된 글꼴 목록: (영문 이름, 보일 이름, [(모양, 고유 이름, 윈도우 프로그램이 쓰는 이름)])
    #[allow(clippy::type_complexity)]
    pub fn set_installed(&self, fonts: Vec<(String, String, Vec<(String, String, String)>)>, want: fn(&str)) {
        let _ = WANT_INSTALLED.set(want);
        let mut catalog = Catalog::new();
        let mut postscript = PostScriptNames::new();
        let mut aliases: HashMap<String, Vec<Alias>> = HashMap::new();
        for (name, label, styles) in fonts {
            if self.is_loaded(&name) {
                continue;
            }
            if norm(&label) != norm(&name) {
                aliases.entry(norm(&label)).or_default().push(Alias { family: name.clone(), style: None, paired: None });
            }
            let mut faces = Vec::new();
            for (style, ps, own) in styles {
                for other in [&ps, &own] {
                    if !other.is_empty() && norm(other) != norm(&name) && norm(other) != norm(&label) {
                        aliases.entry(norm(other)).or_default().push(Alias { family: name.clone(), style: Some(style.clone()), paired: None });
                    }
                }
                if !ps.is_empty() {
                    postscript.insert(norm(&ps), (name.clone(), style.clone()));
                }
                faces.push(CatalogFace { weight: style_weight(&style), italic: style_italic(&style), style, path: PathBuf::new() });
            }
            let native = (label != name).then_some(label);
            catalog.insert(name.to_ascii_lowercase(), CatalogFamily { name, native, faces, traits: None });
        }
        *self.catalog.write().unwrap_or_else(|e| e.into_inner()) = catalog;
        *self.postscript.write().unwrap_or_else(|e| e.into_inner()) = postscript;
        *self.aliases.write().unwrap_or_else(|e| e.into_inner()) = aliases;
        self.changed();
    }

    fn want_installed(&self, family: &str) {
        let listed = self.read_catalog().get(&family.to_ascii_lowercase()).map(|c| c.name.clone());
        if let (Some(name), Some(want)) = (listed, WANT_INSTALLED.get()) {
            want(&name);
        }
    }

    /// 읽어 온 `family` 의 파일들 (모양, 내용) 을 넣는다. 파일 속 이름이 목록의 이름과 다르면 목록의 이름으로 부른다.
    pub fn add_installed(&self, family: &str, files: Vec<(String, Vec<u8>)>) -> usize {
        let key = family.to_ascii_lowercase();
        let native = self.read_catalog().get(&key).and_then(|c| c.native.clone());
        let mut made: Vec<Arc<FontFace>> = Vec::new();
        for (style, bytes) in files {
            let data = Arc::new(bytes);
            let mut specs = enumerate_faces(&data);
            if !specs.iter().any(|(_, s)| s.family.eq_ignore_ascii_case(family)) {
                let one = specs.len() == 1;
                for (_, s) in &mut specs {
                    s.family = family.to_owned();
                    if one && !style.is_empty() {
                        s.style.clone_from(&style);
                    }
                }
            }
            // 메뉴에 보이던 이름을 읽은 뒤에도 그대로
            if native.is_some() {
                for (_, s) in specs.iter_mut().filter(|(_, s)| s.family.eq_ignore_ascii_case(family)) {
                    s.native_family.clone_from(&native);
                }
            }
            made.extend(specs.into_iter().filter_map(|(i, s)| make_face(FontBytes::Owned(data.clone()), i, s, None)).map(Arc::new));
        }
        let mut faces = self.faces.write().unwrap_or_else(|e| e.into_inner());
        let before = faces.len();
        for f in made {
            if !faces.iter().any(|g| g.family.eq_ignore_ascii_case(&f.family) && g.style.eq_ignore_ascii_case(&f.style) && g.version == f.version) {
                faces.push(f);
            }
        }
        let added = faces.len() - before;
        drop(faces);
        if self.is_loaded(family) {
            self.catalog.write().unwrap_or_else(|e| e.into_inner()).remove(&key);
        }
        self.changed();
        added
    }
}
''')
    menu = f"{UI}/src/font_menu.rs"
    # 닫힌 칸에도 메뉴와 같은 이름(한글)
    edit(root, menu, "    let picked = widgets::combo(ui, &id, current, width, true, |ui| {\n",
         "    let shown = if current.is_empty() { String::new() } else { vectorcraft_text::FontDb::global().family_display_name(current, look.english_names) };\n"
         "    let picked = widgets::combo(ui, &id, &shown, width, true, |ui| {\n")
    # 글꼴 메뉴를 열거나 훑고 지나갈 때 설치된 글꼴을 모두 읽지 않게: 견본은 읽은 글꼴만, 미리 보기는 잠깐 머문 줄만
    edit(root, menu, "        #[cfg(target_arch = \"wasm32\")]\n        {\n            if !s.take_budget(ctx) {\n",
         "        #[cfg(target_arch = \"wasm32\")]\n        {\n            if !vectorcraft_text::FontDb::global().is_loaded(&key.0) || !s.take_budget(ctx) {\n")
    edit(root, menu, "        Some(pick) if st.previewed.as_ref() != Some(&pick) => {\n", "        Some(pick) if st.previewed.as_ref() != Some(&pick) && rested(ui.ctx(), &pick.0) => {\n")
    edit(root, menu, "// ---------- samples ----------\n", '''/// 읽은 글꼴이거나, 포인터가 이 글꼴에 잠깐 머물렀나
fn rested(ctx: &egui::Context, family: &str) -> bool {
    const REST: f64 = 0.25;
    if vectorcraft_text::FontDb::global().is_loaded(family) {
        return true;
    }
    let id = egui::Id::new("mozzi-font-rest");
    let now = ctx.input(|i| i.time);
    let since = ctx.data_mut(|d| match d.get_temp::<(String, f64)>(id) {
        Some((f, t)) if f == family => t,
        _ => {
            d.insert_temp(id, (family.to_owned(), now));
            now
        }
    });
    if now - since >= REST {
        return true;
    }
    ctx.request_repaint_after(std::time::Duration::from_secs_f64(REST - (now - since)));
    false
}

// ---------- samples ----------
''')
    edit(root, "crates/engine/src/lib.rs", "            font_names_in_english: true,\n", "            font_names_in_english: false,\n")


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
    pc_fonts(root, which)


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


# 홈페이지의 글꼴 부품과 이어 준다 (목록을 넘기고, 고른 글꼴만 읽어 준다)
BRIDGE = '<script type="module">import { bridge } from "/app/js/fonts.js"; bridge();</script>\n'


def add_bridge(files, tmp):
    html = read(files["index.html"])
    if html.count("</body>") != 1:
        raise kit.ApplyError("index.html 에 </body> 가 없어요")
    p = os.path.join(tmp, "bridge.html")
    write(p, html.replace("</body>", BRIDGE + "</body>"))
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
    tmp = tempfile.mkdtemp()
    split_wasm(files, tmp)
    add_bridge(files, tmp)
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
