//! 웹판 연결. PC 전용 기능(로그인 · 광고 · 자동 업데이트)은 비워 두고, 한글 글꼴과 브라우저 언어만 전달한다.
use std::sync::{Arc, OnceLock};

pub const VERSION: &str = "@@VERSION@@";

static KOREAN: OnceLock<(Vec<u8>, Vec<u8>)> = OnceLock::new();
static LANGUAGES: OnceLock<Vec<String>> = OnceLock::new();

pub fn title_controls(_ui: &mut egui::Ui) {}
pub fn show(_ctx: &egui::Context) {}
pub fn note_dirty(_dirty: bool) {}

/// 화면 글꼴에 없는 한글을 그릴 글꼴 (보통, 굵게). 시작할 때 한 번만 부른다.
pub fn set_korean(regular: Vec<u8>, bold: Vec<u8>) {
    let _ = KOREAN.set((regular, bold));
}

pub fn set_languages(tags: Vec<String>) {
    let _ = LANGUAGES.set(tags);
}

pub fn languages() -> Vec<String> {
    LANGUAGES.get().cloned().unwrap_or_default()
}

/// 모든 글꼴 묶음의 맨 뒤에 한글 글꼴을 붙인다 (굵은 묶음에는 굵은 한글을 먼저).
pub fn add_korean(fonts: &mut egui::FontDefinitions) {
    let Some((regular, bold)) = KOREAN.get() else { return };
    let mut have: Vec<&str> = Vec::new();
    for (name, bytes) in [("mozzi-ko", regular), ("mozzi-ko-bold", bold)] {
        if !bytes.is_empty() {
            fonts.font_data.insert(name.to_owned(), Arc::new(egui::FontData::from_static(bytes.as_slice())));
            have.push(name);
        }
    }
    for (family, stack) in &mut fonts.families {
        let heavy = matches!(family, egui::FontFamily::Name(n) if n.to_lowercase().contains("bold"));
        let order = if heavy { ["mozzi-ko-bold", "mozzi-ko"] } else { ["mozzi-ko", "mozzi-ko-bold"] };
        let missing: Vec<String> = order.into_iter().filter(|n| have.contains(n) && !stack.iter().any(|x| x == n)).map(str::to_owned).collect();
        stack.extend(missing);
    }
}

static FONT_LABELS: std::sync::Mutex<Vec<(String, String)>> = std::sync::Mutex::new(Vec::new());

/// 이용자 PC 글꼴의 메뉴 이름 (영문 이름, 보일 이름)
pub fn set_font_labels(labels: Vec<(String, String)>) {
    *FONT_LABELS.lock().unwrap_or_else(|e| e.into_inner()) = labels;
}

pub fn font_labels() -> Vec<(String, String)> {
    FONT_LABELS.lock().unwrap_or_else(|e| e.into_inner()).clone()
}
