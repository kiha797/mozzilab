//! 원격 입력: 접속한 기기가 보낸 마우스 · 키보드 · 글자를 이 PC 의 입력으로 넣는다 (Windows SendInput).
//! 받는 내용(JSON): {"t":"mm","x":0~1,"y":0~1} 이동 · md/mu 누름/뗌(b: 0왼쪽 1가운데 2오른쪽) · wh 휠
//!                  kd/ku 키 누름/뗌(code: 브라우저 KeyboardEvent.code) · key 한 번 누르기 · combo 여러 키 함께 · tx 글자
use serde_json::Value;

pub fn handle(ev: &Value) {
    let t = ev["t"].as_str().unwrap_or("");
    let x = ev["x"].as_f64().unwrap_or(-1.0);
    let y = ev["y"].as_f64().unwrap_or(-1.0);
    match t {
        "mm" => imp::move_to(x, y),
        "md" | "mu" => {
            if (0.0..=1.0).contains(&x) && (0.0..=1.0).contains(&y) {
                imp::move_to(x, y);
            }
            imp::button(ev["b"].as_u64().unwrap_or(0) as u8, t == "md");
        }
        "wh" => imp::wheel(ev["dx"].as_f64().unwrap_or(0.0), ev["dy"].as_f64().unwrap_or(0.0)),
        "kd" | "ku" => {
            if let Some((vk, ext)) = vk(ev["code"].as_str().unwrap_or("")) {
                imp::key(vk, ext, t == "kd");
            }
        }
        "key" => {
            if let Some((vk, ext)) = vk(ev["code"].as_str().unwrap_or("")) {
                imp::key(vk, ext, true);
                imp::key(vk, ext, false);
            }
        }
        "combo" => {
            let keys: Vec<(u16, bool)> = ev["codes"].as_array().into_iter().flatten().filter_map(|c| vk(c.as_str()?)).collect();
            for &(k, e) in &keys {
                imp::key(k, e, true);
            }
            for &(k, e) in keys.iter().rev() {
                imp::key(k, e, false);
            }
        }
        "tx" => {
            let text = ev["text"].as_str().unwrap_or("");
            if text.chars().count() <= 500 {
                imp::text(text);
            }
        }
        _ => {}
    }
}

/// 브라우저 키 이름(code) → Windows 가상 키 번호, 확장 키 여부
pub fn vk(code: &str) -> Option<(u16, bool)> {
    let b = code.as_bytes();
    if code.len() == 4 && code.starts_with("Key") && b[3].is_ascii_uppercase() {
        return Some((u16::from(b[3]), false));
    }
    if code.len() == 6 && code.starts_with("Digit") && b[5].is_ascii_digit() {
        return Some((u16::from(b[5]), false));
    }
    if code.len() == 7 && code.starts_with("Numpad") && b[6].is_ascii_digit() {
        return Some((0x60 + u16::from(b[6] - b'0'), false));
    }
    if let Some(n) = code.strip_prefix('F').and_then(|n| n.parse::<u16>().ok()) {
        if (1..=24).contains(&n) {
            return Some((0x6F + n, false));
        }
    }
    Some(match code {
        "Enter" => (0x0D, false),
        "NumpadEnter" => (0x0D, true),
        "Escape" => (0x1B, false),
        "Backspace" => (0x08, false),
        "Tab" => (0x09, false),
        "Space" => (0x20, false),
        "ShiftLeft" => (0xA0, false),
        "ShiftRight" => (0xA1, false),
        "ControlLeft" => (0xA2, false),
        "ControlRight" => (0xA3, true),
        "AltLeft" => (0xA4, false),
        "AltRight" => (0xA5, true),
        "MetaLeft" | "OSLeft" => (0x5B, true),
        "MetaRight" | "OSRight" => (0x5C, true),
        "ContextMenu" => (0x5D, true),
        "CapsLock" => (0x14, false),
        "NumLock" => (0x90, true),
        "ScrollLock" => (0x91, false),
        "Pause" => (0x13, false),
        "PrintScreen" => (0x2C, true),
        "ArrowLeft" => (0x25, true),
        "ArrowUp" => (0x26, true),
        "ArrowRight" => (0x27, true),
        "ArrowDown" => (0x28, true),
        "Insert" => (0x2D, true),
        "Delete" => (0x2E, true),
        "Home" => (0x24, true),
        "End" => (0x23, true),
        "PageUp" => (0x21, true),
        "PageDown" => (0x22, true),
        "Minus" => (0xBD, false),
        "Equal" => (0xBB, false),
        "BracketLeft" => (0xDB, false),
        "BracketRight" => (0xDD, false),
        "Backslash" => (0xDC, false),
        "IntlBackslash" => (0xE2, false),
        "Semicolon" => (0xBA, false),
        "Quote" => (0xDE, false),
        "Backquote" => (0xC0, false),
        "Comma" => (0xBC, false),
        "Period" => (0xBE, false),
        "Slash" => (0xBF, false),
        "NumpadMultiply" => (0x6A, false),
        "NumpadAdd" => (0x6B, false),
        "NumpadSubtract" => (0x6D, false),
        "NumpadDecimal" => (0x6E, false),
        "NumpadDivide" => (0x6F, true),
        "Lang1" | "HangulMode" => (0x15, false), // 한/영
        "Lang2" | "Hanja" => (0x19, false),      // 한자
        _ => return None,
    })
}

#[cfg(windows)]
mod imp {
    use std::mem::size_of;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, INPUT_MOUSE, KEYBDINPUT, KEYEVENTF_EXTENDEDKEY, KEYEVENTF_KEYUP, KEYEVENTF_UNICODE,
        MOUSEEVENTF_ABSOLUTE, MOUSEEVENTF_HWHEEL, MOUSEEVENTF_LEFTDOWN, MOUSEEVENTF_LEFTUP, MOUSEEVENTF_MIDDLEDOWN, MOUSEEVENTF_MIDDLEUP,
        MOUSEEVENTF_MOVE, MOUSEEVENTF_RIGHTDOWN, MOUSEEVENTF_RIGHTUP, MOUSEEVENTF_WHEEL, MOUSEINPUT,
    };

    fn send(inputs: &[INPUT]) {
        unsafe {
            SendInput(inputs.len() as u32, inputs.as_ptr(), size_of::<INPUT>() as i32);
        }
    }

    fn mouse(flags: u32, dx: i32, dy: i32, data: i32) -> INPUT {
        INPUT {
            r#type: INPUT_MOUSE,
            Anonymous: INPUT_0 { mi: MOUSEINPUT { dx, dy, mouseData: data as _, dwFlags: flags, time: 0, dwExtraInfo: 0 } },
        }
    }

    fn kb(vk: u16, scan: u16, flags: u32) -> INPUT {
        INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: vk, wScan: scan, dwFlags: flags, time: 0, dwExtraInfo: 0 } },
        }
    }

    /// 주 모니터 기준 0~1 비율 위치로 이동
    pub fn move_to(x: f64, y: f64) {
        if !(0.0..=1.0).contains(&x) || !(0.0..=1.0).contains(&y) {
            return;
        }
        let (ax, ay) = ((x * 65535.0).round() as i32, (y * 65535.0).round() as i32);
        send(&[mouse(MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE, ax, ay, 0)]);
    }

    pub fn button(b: u8, down: bool) {
        let f = match (b, down) {
            (0, true) => MOUSEEVENTF_LEFTDOWN,
            (0, false) => MOUSEEVENTF_LEFTUP,
            (1, true) => MOUSEEVENTF_MIDDLEDOWN,
            (1, false) => MOUSEEVENTF_MIDDLEUP,
            (2, true) => MOUSEEVENTF_RIGHTDOWN,
            (2, false) => MOUSEEVENTF_RIGHTUP,
            _ => return,
        };
        send(&[mouse(f, 0, 0, 0)]);
    }

    /// 브라우저 휠 값(픽셀) → Windows 휠 (한 칸 = 120)
    pub fn wheel(dx: f64, dy: f64) {
        let v = (-dy * 1.2).round().clamp(-2400.0, 2400.0) as i32;
        if v != 0 {
            send(&[mouse(MOUSEEVENTF_WHEEL, 0, 0, v)]);
        }
        let h = (dx * 1.2).round().clamp(-2400.0, 2400.0) as i32;
        if h != 0 {
            send(&[mouse(MOUSEEVENTF_HWHEEL, 0, 0, h)]);
        }
    }

    pub fn key(vk: u16, ext: bool, down: bool) {
        let mut f = if ext { KEYEVENTF_EXTENDEDKEY } else { 0 };
        if !down {
            f |= KEYEVENTF_KEYUP;
        }
        send(&[kb(vk, 0, f)]);
    }

    /// 글자 그대로 입력 (한글 · 이모지 포함, 키보드 배열과 상관없이)
    pub fn text(s: &str) {
        let mut v = Vec::new();
        for u in s.encode_utf16() {
            if u == u16::from(b'\n') {
                v.push(kb(0x0D, 0, 0));
                v.push(kb(0x0D, 0, KEYEVENTF_KEYUP));
                continue;
            }
            v.push(kb(0, u, KEYEVENTF_UNICODE));
            v.push(kb(0, u, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP));
        }
        if !v.is_empty() {
            send(&v);
        }
    }
}

#[cfg(not(windows))]
mod imp {
    //! 개발용: Windows 가 아니면 받은 입력을 기록만 한다
    pub fn move_to(_x: f64, _y: f64) {}
    pub fn button(b: u8, down: bool) {
        log::info!("button {b} {down}");
    }
    pub fn wheel(dx: f64, dy: f64) {
        log::info!("wheel {dx} {dy}");
    }
    pub fn key(vk: u16, ext: bool, down: bool) {
        log::info!("key {vk:#x} ext={ext} down={down}");
    }
    pub fn text(s: &str) {
        log::info!("text {s}");
    }
}
