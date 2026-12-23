//! 화면 캡처: 주 모니터 화면(마우스 커서 포함)을 찍어 JPEG 로 만든다.
//! Windows 는 GDI(BitBlt)로 찍고, 다른 OS(개발용)는 움직이는 시험 화면을 만든다.
//! 화면이 바뀌지 않았으면 None 을 돌려줘서 같은 그림을 다시 보내지 않는다.

/// 찍은 화면: BGRA 픽셀
pub struct Frame {
    pub w: usize,
    pub h: usize,
    pub bgra: Vec<u8>,
}

/// 주 모니터 크기 (픽셀)
pub fn size() -> (usize, usize) {
    imp::size()
}

pub fn grab() -> Option<Frame> {
    imp::grab()
}

/// 빠른 지문: 화면이 바뀌었는지 확인용 (모든 픽셀이 아니라 띄엄띄엄 본다)
pub fn fingerprint(f: &Frame) -> u64 {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325;
    let px = f.bgra.chunks_exact(4).len();
    let step = (px / 40_000).max(1);
    let mut i = 0;
    while i < px {
        let o = i * 4;
        let v = u32::from_le_bytes([f.bgra[o], f.bgra[o + 1], f.bgra[o + 2], f.bgra[o + 3]]);
        h = (h ^ u64::from(v)).wrapping_mul(0x100_0000_01b3);
        i += step;
    }
    h ^ ((f.w as u64) << 32) ^ f.h as u64
}

/// 가로가 max_w 를 넘으면 정수배로 줄인다 (여러 픽셀의 평균 → 글자가 덜 깨짐)
pub fn shrink(f: Frame, max_w: usize) -> Frame {
    let k = f.w.div_ceil(max_w.max(320));
    if k <= 1 {
        return f;
    }
    let (w, h) = (f.w / k, f.h / k);
    let mut out = vec![0u8; w * h * 4];
    let n = (k * k) as u32;
    for y in 0..h {
        for x in 0..w {
            let mut acc = [0u32; 3];
            for dy in 0..k {
                let row = (y * k + dy) * f.w;
                for dx in 0..k {
                    let o = (row + x * k + dx) * 4;
                    acc[0] += u32::from(f.bgra[o]);
                    acc[1] += u32::from(f.bgra[o + 1]);
                    acc[2] += u32::from(f.bgra[o + 2]);
                }
            }
            let o = (y * w + x) * 4;
            out[o] = (acc[0] / n) as u8;
            out[o + 1] = (acc[1] / n) as u8;
            out[o + 2] = (acc[2] / n) as u8;
            out[o + 3] = 255;
        }
    }
    Frame { w, h, bgra: out }
}

pub fn jpeg(f: &Frame, quality: u8) -> Option<Vec<u8>> {
    let mut buf = Vec::with_capacity(f.w * f.h / 4);
    let enc = jpeg_encoder::Encoder::new(&mut buf, quality);
    enc.encode(&f.bgra, f.w as u16, f.h as u16, jpeg_encoder::ColorType::Bgra).ok()?;
    Some(buf)
}

#[cfg(windows)]
mod imp {
    use super::Frame;
    use std::mem::{size_of, zeroed};
    use std::ptr::null_mut;
    use windows_sys::Win32::Graphics::Gdi::{
        BitBlt, CreateCompatibleDC, CreateDIBSection, DeleteDC, DeleteObject, GetDC, ReleaseDC, SelectObject, BITMAPINFO,
        BITMAPINFOHEADER, BI_RGB, CAPTUREBLT, DIB_RGB_COLORS, SRCCOPY,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        DrawIconEx, GetCursorInfo, GetIconInfo, GetSystemMetrics, CURSORINFO, CURSOR_SHOWING, DI_NORMAL, ICONINFO, SM_CXSCREEN,
        SM_CYSCREEN,
    };

    pub fn size() -> (usize, usize) {
        unsafe { (GetSystemMetrics(SM_CXSCREEN).max(1) as usize, GetSystemMetrics(SM_CYSCREEN).max(1) as usize) }
    }

    pub fn grab() -> Option<Frame> {
        let (w, h) = size();
        unsafe {
            let screen = GetDC(null_mut());
            if screen.is_null() {
                return None;
            }
            let mem = CreateCompatibleDC(screen);
            let mut bi: BITMAPINFO = zeroed();
            bi.bmiHeader.biSize = size_of::<BITMAPINFOHEADER>() as u32;
            bi.bmiHeader.biWidth = w as i32;
            bi.bmiHeader.biHeight = -(h as i32); // 위에서 아래로
            bi.bmiHeader.biPlanes = 1;
            bi.bmiHeader.biBitCount = 32;
            bi.bmiHeader.biCompression = BI_RGB;
            let mut bits: *mut core::ffi::c_void = null_mut();
            let bmp = CreateDIBSection(screen, &bi, DIB_RGB_COLORS, &mut bits, null_mut(), 0);
            if bmp.is_null() || bits.is_null() {
                DeleteDC(mem);
                ReleaseDC(null_mut(), screen);
                return None;
            }
            let old = SelectObject(mem, bmp);
            let ok = BitBlt(mem, 0, 0, w as i32, h as i32, screen, 0, 0, SRCCOPY | CAPTUREBLT) != 0;
            // 마우스 커서도 그려 넣는다 (원격에서 커서 위치가 보이게)
            let mut ci: CURSORINFO = zeroed();
            ci.cbSize = size_of::<CURSORINFO>() as u32;
            if GetCursorInfo(&mut ci) != 0 && ci.flags == CURSOR_SHOWING {
                let mut ii: ICONINFO = zeroed();
                if GetIconInfo(ci.hCursor, &mut ii) != 0 {
                    DrawIconEx(mem, ci.ptScreenPos.x - ii.xHotspot as i32, ci.ptScreenPos.y - ii.yHotspot as i32, ci.hCursor, 0, 0, 0, null_mut(), DI_NORMAL);
                    if !ii.hbmMask.is_null() {
                        DeleteObject(ii.hbmMask);
                    }
                    if !ii.hbmColor.is_null() {
                        DeleteObject(ii.hbmColor);
                    }
                }
            }
            let frame = if ok {
                let mut bgra = std::slice::from_raw_parts(bits as *const u8, w * h * 4).to_vec();
                for a in bgra.iter_mut().skip(3).step_by(4) {
                    *a = 255;
                }
                Some(Frame { w, h, bgra })
            } else {
                None
            };
            SelectObject(mem, old);
            DeleteObject(bmp);
            DeleteDC(mem);
            ReleaseDC(null_mut(), screen);
            frame
        }
    }
}

#[cfg(not(windows))]
mod imp {
    //! 개발용: Windows 가 아니면 움직이는 시험 화면을 만든다
    use super::Frame;
    use std::time::{SystemTime, UNIX_EPOCH};

    pub fn size() -> (usize, usize) {
        (1280, 720)
    }

    pub fn grab() -> Option<Frame> {
        let (w, h) = size();
        let t = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis()).unwrap_or(0);
        let bar = (t / 20 % w as u128) as usize;
        let mut bgra = vec![0u8; w * h * 4];
        for y in 0..h {
            for x in 0..w {
                let o = (y * w + x) * 4;
                let on = x.abs_diff(bar) < 40;
                bgra[o] = if on { 255 } else { (x * 255 / w) as u8 };
                bgra[o + 1] = (y * 255 / h) as u8;
                bgra[o + 2] = 120;
                bgra[o + 3] = 255;
            }
        }
        Some(Frame { w, h, bgra })
    }
}
