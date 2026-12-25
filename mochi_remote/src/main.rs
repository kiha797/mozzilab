//! MozziRemote — 이 PC 에 휴대폰 · 다른 PC 가 원격으로 접속하게 해 주는 프로그램 (Windows)
//!
//! - 창 화면(ui/)이 접속 번호 · 비밀번호를 보여 주고, 접속한 기기와 WebRTC 로 연결한다.
//! - 이 프로그램(Rust)은 화면을 찍어 주고(mozzicap 주소), 받은 마우스 · 키보드를 이 PC 에 넣고,
//!   연결 중임을 알리는 작은 막대 창을 띄운다.
//! - 모찌LAB. 로그인 · 광고 · 자동 업데이트는 mozzi.rs (다른 모찌 프로그램과 같은 코드).
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod input;
mod mozzi;
mod screen;

use std::sync::Mutex;
use std::time::Duration;

use tauri::http::{Response, StatusCode};
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder};

const OVERLAY: &str = include_str!("../../mochi_hwp/desk/overlay.js");

/// 직전에 보낸 화면의 지문 (같은 화면이면 다시 보내지 않는다)
static LAST: Mutex<u64> = Mutex::new(0);

#[tauri::command]
fn mozzi_state() -> serde_json::Value {
    mozzi::snapshot()
}

#[tauri::command]
fn mozzi_action(name: String, arg: serde_json::Value) {
    mozzi::action(&name, &arg);
}

/// 접속한 기기가 보낸 마우스 · 키보드 입력
#[tauri::command]
fn remote_input(ev: serde_json::Value) {
    input::handle(&ev);
}

/// 이 PC 화면 크기 (픽셀)
#[tauri::command]
fn screen_size() -> (usize, usize) {
    screen::size()
}

/// 연결 중 표시 막대: text 가 있으면 화면 위쪽 가운데에 항상 보이게, 없으면 닫는다
#[tauri::command]
fn set_indicator(app: tauri::AppHandle, text: Option<String>) {
    let existing = app.get_webview_window("indicator");
    match (text, existing) {
        (None, Some(w)) => {
            let _ = w.close();
        }
        (Some(t), Some(w)) => {
            let _ = w.emit("indicator-text", t);
        }
        (Some(t), None) => {
            let url = format!("indicator.html#{}", urlencode(&t));
            let built = WebviewWindowBuilder::new(&app, "indicator", WebviewUrl::App(url.into()))
                .title("MozziRemote 연결 중")
                .inner_size(420.0, 46.0)
                .resizable(false)
                .decorations(false)
                .always_on_top(true)
                .skip_taskbar(true)
                .focused(false)
                .build();
            if let Ok(w) = built {
                if let Ok(Some(m)) = w.primary_monitor() {
                    let scale = m.scale_factor();
                    let x = (f64::from(m.size().width) / scale - 420.0) / 2.0;
                    let _ = w.set_position(tauri::LogicalPosition::new(x.max(0.0), 6.0));
                }
            }
        }
        (None, None) => {}
    }
}

/// 연결 중 막대의 [끊기] → 본 창에 알린다
#[tauri::command]
fn disconnect_all(app: tauri::AppHandle) {
    let _ = app.emit("disconnect-all", ());
}

/// 접속 허락을 물을 때: 본 창을 앞으로 꺼내고 잠시 맨 위에 둔다
#[tauri::command]
fn attention(app: tauri::AppHandle, on: bool) {
    if let Some(w) = app.get_webview_window("main") {
        if on {
            let _ = w.unminimize();
            let _ = w.show();
            let _ = w.set_always_on_top(true);
            let _ = w.set_focus();
            let _ = w.request_user_attention(Some(tauri::UserAttentionType::Critical));
        } else {
            let _ = w.set_always_on_top(false);
        }
    }
}

/// 이 PC 에서 다른 PC 에 접속할 때: 접속 화면을 새 창으로 연다
#[tauri::command]
fn open_viewer(app: tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("viewer") {
        let _ = w.set_focus();
        return;
    }
    let Ok(url) = format!("{}/remote/", mozzi::SERVER).parse() else { return };
    let _ = WebviewWindowBuilder::new(&app, "viewer", WebviewUrl::External(url))
        .title("MozziRemote - 다른 PC에 접속")
        .inner_size(1280.0, 800.0)
        .center()
        .build();
}

fn urlencode(s: &str) -> String {
    s.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => (b as char).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}

fn query(uri: &str, key: &str) -> Option<String> {
    uri.split_once('?')?.1.split('&').find_map(|kv| kv.strip_prefix(key)?.strip_prefix('=')).map(String::from)
}

/// mozzicap://localhost/frame?max=1920&q=75&since=지문 → 지금 화면 JPEG (바뀌지 않았으면 204)
fn frame_response(uri: &str) -> Response<Vec<u8>> {
    let max = query(uri, "max").and_then(|v| v.parse().ok()).unwrap_or(1920usize);
    let q = query(uri, "q").and_then(|v| v.parse().ok()).unwrap_or(75u8).clamp(30, 95);
    let since = query(uri, "since").and_then(|v| v.parse().ok()).unwrap_or(0u64);
    let builder = Response::builder()
        .header("Access-Control-Allow-Origin", "*")
        .header("Access-Control-Expose-Headers", "X-Frame, X-Size")
        .header("Cache-Control", "no-store");
    let Some(f) = screen::grab() else {
        return builder.status(StatusCode::SERVICE_UNAVAILABLE).body(Vec::new()).unwrap_or_else(|_| Response::new(Vec::new()));
    };
    let fp = screen::fingerprint(&f);
    let size = format!("{}x{}", f.w, f.h);
    if fp == since {
        return builder.status(StatusCode::NO_CONTENT).header("X-Frame", fp.to_string()).body(Vec::new())
            .unwrap_or_else(|_| Response::new(Vec::new()));
    }
    let small = screen::shrink(f, max);
    match screen::jpeg(&small, q) {
        Some(jpg) => {
            if let Ok(mut l) = LAST.lock() {
                *l = fp;
            }
            builder.header("Content-Type", "image/jpeg").header("X-Frame", fp.to_string()).header("X-Size", size).body(jpg)
        }
        None => builder.status(StatusCode::INTERNAL_SERVER_ERROR).body(Vec::new()),
    }
    .unwrap_or_else(|_| Response::new(Vec::new()))
}

fn main() {
    if std::env::args().any(|a| a == "--version") {
        println!("{} {}", mozzi::APP_NAME, mozzi::VERSION);
        return;
    }

    let result = tauri::Builder::default()
        // 화면 찍기는 시간이 걸리므로 별도 스레드에서 처리한다
        .register_asynchronous_uri_scheme_protocol("mozzicap", |_ctx, req, responder| {
            let uri = req.uri().to_string();
            std::thread::spawn(move || responder.respond(frame_response(&uri)));
        })
        .invoke_handler(tauri::generate_handler![
            mozzi_state,
            mozzi_action,
            remote_input,
            screen_size,
            set_indicator,
            disconnect_all,
            attention,
            open_viewer
        ])
        .setup(|app| {
            // 시험할 때만: MOCHI_SERVER 로 다른 서버에 붙는다
            let server = std::env::var("MOCHI_SERVER").unwrap_or_default().replace(['"', '\\'], "");
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .initialization_script(format!("window.__MOZZI_SERVER = \"{server}\";"))
                .title(mozzi::APP_NAME)
                .inner_size(480.0, 720.0)
                .min_inner_size(420.0, 600.0)
                .center()
                .initialization_script(OVERLAY)
                .build()?;
            if std::env::args().any(|a| a == "--minimized") {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.minimize();
                }
            }
            // 0.5초마다 서버 응답 처리 · 로그인 확인 · 자동 업데이트
            let handle = app.handle().clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_millis(500));
                if mozzi::tick() {
                    handle.exit(0);
                    break;
                }
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            // 본 창을 닫으면 원격 접속도 끝낸다 (연결 중 막대 창도 함께 닫힘)
            if window.label() == "main" {
                if let tauri::WindowEvent::Destroyed = event {
                    window.app_handle().exit(0);
                }
            }
        })
        .run(tauri::generate_context!());
    if let Err(e) = result {
        eprintln!("MozziRemote를 시작하지 못했어요: {e}");
    }
}
