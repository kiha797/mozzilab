//! 이용자 PC 글꼴 (홈페이지 web/public/app/js/fonts.js 와 짝). 두 웹판이 같은 파일을 쓴다.
//! 목록은 `window.mozziSetFonts` 로 받고, 글꼴 파일은 쓰일 때만 `window.mozziFontBytes` 로 읽는다. 서버로 보내지 않는다.
use js_sys::{Array, Function, Promise, Reflect, Uint8Array};
use wasm_bindgen::closure::Closure;
use wasm_bindgen::{JsCast as _, JsValue};

/// 설치된 글꼴 한 가족
pub struct PcFont {
    /// 브라우저가 아는 영문 이름 (문서에 적힌다)
    pub family: String,
    /// 메뉴에 보일 이름 (한글 이름이 있으면 한글)
    pub label: String,
    /// 모양마다 (모양, 고유 이름, 윈도우 프로그램이 쓰는 이름)
    pub styles: Vec<(String, String, String)>,
}

fn field(v: &JsValue, name: &str) -> JsValue {
    Reflect::get(v, &JsValue::from_str(name)).unwrap_or(JsValue::UNDEFINED)
}

fn items(v: &JsValue) -> Vec<JsValue> {
    if Array::is_array(v) { Array::from(v).iter().collect() } else { Vec::new() }
}

fn read(list: &JsValue) -> Vec<PcFont> {
    let mut out = Vec::new();
    for f in items(list) {
        let Some(family) = field(&f, "family").as_string().filter(|s| !s.is_empty()) else { continue };
        let label = field(&f, "label").as_string().filter(|s| !s.is_empty()).unwrap_or_else(|| family.clone());
        let styles = items(&field(&f, "styles"))
            .iter()
            .map(|s| {
                let mut parts = items(s).into_iter().map(|p| p.as_string().unwrap_or_default());
                let mut next = || parts.next().unwrap_or_default();
                (next(), next(), next())
            })
            .collect();
        out.push(PcFont { family, label, styles });
    }
    out
}

/// 글꼴 목록이 올 때마다 `on` 을 부른다.
pub fn listen(mut on: impl FnMut(Vec<PcFont>) + 'static) {
    let Some(window) = web_sys::window() else { return };
    let set = Closure::<dyn FnMut(JsValue)>::new(move |list: JsValue| on(read(&list)));
    if Reflect::set(&window, &JsValue::from_str("mozziSetFonts"), &set.into_js_value()).is_err() {
        log::warn!("PC 글꼴 목록을 받을 수 없습니다");
    }
}

/// `family` 의 글꼴 파일들: (모양, 내용). 허락이 없거나 읽지 못하면 비어 있다.
pub async fn bytes(family: &str) -> Vec<(String, Vec<u8>)> {
    files(family).await.unwrap_or_default()
}

async fn files(family: &str) -> Option<Vec<(String, Vec<u8>)>> {
    let window = web_sys::window()?;
    let get: Function = Reflect::get(&window, &JsValue::from_str("mozziFontBytes")).ok()?.dyn_into().ok()?;
    let wait: Promise = get.call1(&window, &JsValue::from_str(family)).ok()?.dyn_into().ok()?;
    let list = wasm_bindgen_futures::JsFuture::from(wait).await.ok()?;
    let mut out = Vec::new();
    for f in items(&list) {
        if let Ok(data) = field(&f, "bytes").dyn_into::<Uint8Array>() {
            out.push((field(&f, "style").as_string().unwrap_or_default(), data.to_vec()));
        }
    }
    Some(out)
}
