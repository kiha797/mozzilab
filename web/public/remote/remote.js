// MozziRemote — 접속하는 쪽(뷰어). PC 브라우저와 휴대폰에서 같은 코드로 동작한다.
// 흐름: 접속 번호로 소개 서버의 방에 들어감 → 비밀번호를 호스트 PC 에 보냄(서버는 전달만)
//      → 호스트가 확인/허락하면 WebRTC 로 화면을 받고, 마우스·키보드·터치를 데이터 채널로 보낸다.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const form = $("form"), ridIn = $("rid"), pwIn = $("rpw"), go = $("go"), msg = $("msg");
  const connectView = $("connect"), screenView = $("screen"), stage = $("stage"), video = $("video");
  const toolbar = $("toolbar"), showbar = $("showbar"), keysPanel = $("keys"), kbd = $("kbd"), statusEl = $("status"), toast = $("toast");
  const RECENT = "mz-remote-recent";
  let ws = null, pc = null, dc = null, myId = "", ended = true, statsTimer = 0;
  let mode = "touch";           // touch: 누른 곳을 클릭 · pad: 노트북 터치패드처럼
  let quality = "hd";

  // ---------- 접속 화면 ----------
  const fmtId = (v) => v.replace(/\D/g, "").slice(0, 9).replace(/(\d{3})(?=\d)/g, "$1 ");
  ridIn.addEventListener("input", () => { ridIn.value = fmtId(ridIn.value); });
  const hashId = /id=(\d{9})/.exec(location.hash || "");
  if (hashId) ridIn.value = fmtId(hashId[1]);

  function recentList() {
    try { return JSON.parse(localStorage.getItem(RECENT) || "[]"); } catch (e) { return []; }
  }
  function saveRecent(id) {
    try { localStorage.setItem(RECENT, JSON.stringify([id, ...recentList().filter((x) => x !== id)].slice(0, 5))); } catch (e) { /* 무시 */ }
  }
  function drawRecent() {
    const box = $("recent");
    box.innerHTML = "";
    for (const id of recentList()) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "최근 " + fmtId(id);
      b.onclick = () => { ridIn.value = fmtId(id); pwIn.focus(); };
      box.appendChild(b);
    }
  }
  drawRecent();

  function say(text, err) {
    msg.textContent = text || "";
    msg.className = "msg" + (err ? " err" : "");
  }

  function device() {
    const ua = navigator.userAgent;
    if (/iPhone/.test(ua)) return "아이폰";
    if (/iPad|Macintosh/.test(ua) && "ontouchend" in document) return "아이패드";
    if (/Android/.test(ua)) return /Mobile/.test(ua) ? "안드로이드 휴대폰" : "안드로이드 태블릿";
    if (/Windows/.test(ua)) return "Windows PC";
    if (/Mac/.test(ua)) return "Mac";
    return "다른 기기";
  }

  const REASONS = {
    password: "비밀번호가 맞지 않아요. 상대 PC 화면의 비밀번호를 다시 확인해 주세요.",
    denied: "상대 PC에서 연결을 거절했어요.",
    timeout: "상대 PC에서 응답이 없어 연결하지 못했어요.",
    locked: "비밀번호를 여러 번 틀려서 5분 동안 접속이 막혔어요.",
    offline: "그 번호의 PC가 꺼져 있거나 MozziRemote가 실행 중이 아니에요.",
    busy: "접속 시도가 너무 많아요. 잠시 후 다시 시도해 주세요.",
    full: "이미 여러 기기가 접속해 있어요.",
    "host-gone": "상대 PC의 MozziRemote가 종료됐어요.",
    kicked: "상대 PC에서 연결을 끊었어요.",
    network: "인터넷 연결을 확인해 주세요.",
    rtc: "화면을 연결하지 못했어요. 회사 방화벽처럼 네트워크가 막혀 있을 수 있어요.",
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = ridIn.value.replace(/\D/g, "");
    const pw = pwIn.value.trim();
    if (id.length !== 9) return say("접속 번호 9자리를 넣어 주세요.", true);
    if (!pw) return say("비밀번호를 넣어 주세요.", true);
    start(id, pw);
  });

  // ---------- 연결 ----------
  async function start(id, pw) {
    go.disabled = true;
    ended = false;
    say("연결하는 중…");
    let ice = [{ urls: ["stun:stun.cloudflare.com:3478"] }];
    try { ice = (await (await fetch("/api/remote/ice", { cache: "no-store" })).json()).iceServers || ice; } catch (e) { /* 기본값 */ }
    const proto = location.protocol === "https:" ? "wss://" : "ws://";
    try { ws = new WebSocket(`${proto}${location.host}/api/remote/view?id=${id}`); } catch (e) { return fail("network"); }
    ws.onerror = () => fail("network");
    ws.onclose = () => { if (!ended && !pc) fail("network"); };
    ws.onmessage = async (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === "hello") {
        myId = m.id;
        ws.send(JSON.stringify({ type: "auth", pw, device: device() }));
      } else if (m.type === "waiting") {
        say("상대 PC에서 허락을 기다리는 중이에요…");
      } else if (m.type === "auth") {
        if (!m.ok) return fail(m.reason || "password");
        saveRecent(id);
        say("화면을 연결하는 중…");
        makePeer(ice);
      } else if (m.type === "sdp" && pc) {
        await pc.setRemoteDescription(m.sdp);
        if (m.sdp.type === "offer") {
          await pc.setLocalDescription(await pc.createAnswer());
          send({ type: "sdp", sdp: pc.localDescription });
        }
      } else if (m.type === "ice" && pc && m.candidate) {
        try { await pc.addIceCandidate(m.candidate); } catch (e) { /* 무시 */ }
      } else if (m.type === "bye") {
        fail("kicked");
      } else if (m.type === "error") {
        fail(m.code);
      }
    };
  }

  function send(o) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(o));
  }

  function makePeer(ice) {
    pc = new RTCPeerConnection({ iceServers: ice });
    pc.onicecandidate = (e) => { if (e.candidate) send({ type: "ice", candidate: e.candidate }); };
    pc.ontrack = (e) => {
      video.srcObject = e.streams[0] || new MediaStream([e.track]);
      showScreen();
    };
    pc.ondatachannel = (e) => {
      dc = e.channel;
      dc.onopen = () => sendInput({ t: "q", level: quality });
      dc.onmessage = (ev) => {
        let m;
        try { m = JSON.parse(ev.data); } catch (e2) { return; }
        if (m.t === "msg") showToast(m.text, 2500);
      };
    };
    pc.onconnectionstatechange = () => {
      if (pc && pc.connectionState === "failed") fail("rtc");
    };
    setTimeout(() => { if (pc && pc.connectionState !== "connected" && !ended) fail("rtc"); }, 25000);
  }

  function fail(code) {
    if (ended) return;
    end();
    say(REASONS[code] || "연결이 끊어졌어요.", true);
  }

  function end() {
    ended = true;
    clearInterval(statsTimer);
    releaseKeys();
    try { send({ type: "bye" }); } catch (e) { /* 무시 */ }
    try { dc && dc.close(); } catch (e) { /* 무시 */ }
    try { pc && pc.close(); } catch (e) { /* 무시 */ }
    try { ws && ws.close(); } catch (e) { /* 무시 */ }
    ws = pc = dc = null;
    video.srcObject = null;
    screenView.hidden = true;
    connectView.hidden = false;
    go.disabled = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    drawRecent();
  }

  function showScreen() {
    if (!screenView.hidden) return;
    connectView.hidden = true;
    screenView.hidden = false;
    pwIn.value = "";
    resetView();
    video.focus();
    showToast(isTouch() ? "탭 = 클릭 · 길게 누르기 = 오른쪽 클릭\n두 손가락 = 확대 · 스크롤" : "마우스와 키보드로 그대로 조작하세요", 3500);
    statsTimer = setInterval(stats, 2000);
  }

  async function stats() {
    if (!pc) return;
    let fps = 0, relay = false;
    try {
      const rep = await pc.getStats();
      let pairId = "";
      rep.forEach((s) => {
        if (s.type === "inbound-rtp" && s.kind === "video") fps = Math.round(s.framesPerSecond || 0);
        if (s.type === "transport" && s.selectedCandidatePairId) pairId = s.selectedCandidatePairId;
      });
      const pair = pairId && rep.get(pairId);
      const local = pair && rep.get(pair.localCandidateId);
      relay = !!(local && local.candidateType === "relay");
    } catch (e) { /* 무시 */ }
    statusEl.textContent = `${relay ? "중계 서버로 연결" : "직접 연결"} · ${fps}fps`;
  }

  let toastTimer = 0;
  function showToast(text, ms) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, ms || 2000);
  }

  // ---------- 입력 보내기 ----------
  function sendInput(o) {
    if (dc && dc.readyState === "open") dc.send(JSON.stringify(o));
  }

  // 화면 위 좌표 → 원격 화면의 0~1 비율 (검은 여백은 제외)
  function toRemote(cx, cy) {
    const r = video.getBoundingClientRect();
    const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
    const k = Math.min(r.width / vw, r.height / vh);
    const w = vw * k, h = vh * k;
    const x0 = r.left + (r.width - w) / 2, y0 = r.top + (r.height - h) / 2;
    return { x: Math.min(1, Math.max(0, (cx - x0) / w)), y: Math.min(1, Math.max(0, (cy - y0) / h)) };
  }

  const isTouch = () => matchMedia("(pointer: coarse)").matches;

  // ----- PC 마우스 -----
  let moveQueued = null, rafOn = false;
  function queueMove(p) {
    moveQueued = p;
    if (rafOn) return;
    rafOn = true;
    requestAnimationFrame(() => {
      rafOn = false;
      if (moveQueued) sendInput({ t: "mm", x: moveQueued.x, y: moveQueued.y });
      moveQueued = null;
    });
  }
  video.addEventListener("contextmenu", (e) => e.preventDefault());
  video.addEventListener("wheel", (e) => {
    e.preventDefault();
    const scale = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1;
    sendInput({ t: "wh", dx: e.deltaX * scale, dy: e.deltaY * scale });
  }, { passive: false });

  // ----- 포인터 (마우스 · 터치 · 펜 공통) -----
  const pts = new Map();
  let gesture = null;       // 한 손가락: {x0,y0,t0,drag,long} / 두 손가락: {pinch...}
  let longTimer = 0;
  let cursor = { x: 0.5, y: 0.5 };   // 터치패드 방식일 때의 원격 커서 위치
  let view = { s: 1, tx: 0, ty: 0 };

  function applyView() {
    stage.style.transform = `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`;
  }
  function resetView() { view = { s: 1, tx: 0, ty: 0 }; applyView(); }
  function clampView() {
    const w = stage.clientWidth, h = stage.clientHeight;
    view.s = Math.min(5, Math.max(1, view.s));
    view.tx = Math.min(0, Math.max(w - w * view.s, view.tx));
    view.ty = Math.min(0, Math.max(h - h * view.s, view.ty));
    applyView();
  }

  function click(p, button) {
    const b = button || 0;
    sendInput({ t: "mm", x: p.x, y: p.y });
    sendInput({ t: "md", b, x: p.x, y: p.y });
    sendInput({ t: "mu", b, x: p.x, y: p.y });
  }

  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".toolbar, .keys")) return;
    stage.setPointerCapture(e.pointerId);
    if (e.pointerType === "mouse") {
      video.focus();
      const p = toRemote(e.clientX, e.clientY);
      sendInput({ t: "md", b: e.button, x: p.x, y: p.y });
      return;
    }
    e.preventDefault();
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    clearTimeout(longTimer);
    if (pts.size === 1) {
      gesture = { one: true, x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, t0: Date.now(), drag: false, long: false };
      longTimer = setTimeout(() => {
        if (!gesture || !gesture.one || gesture.drag) return;
        gesture.long = true;
        const p = mode === "pad" ? cursor : toRemote(gesture.x0, gesture.y0);
        click(p, 2);
        if (navigator.vibrate) navigator.vibrate(20);
      }, 550);
    } else if (pts.size === 2) {
      if (gesture && gesture.drag && mode === "touch") {
        const p = toRemote(gesture.lx, gesture.ly);
        sendInput({ t: "mu", b: 0, x: p.x, y: p.y });
      }
      const [a, b] = [...pts.values()];
      gesture = { two: true, d0: Math.hypot(a.x - b.x, a.y - b.y), s0: view.s, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2,
                  t0: Date.now(), moved: 0 };
    }
  });

  stage.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") {
      queueMove(toRemote(e.clientX, e.clientY));
      return;
    }
    if (!pts.has(e.pointerId)) return;
    e.preventDefault();
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture && gesture.one) {
      const dx = e.clientX - gesture.lx, dy = e.clientY - gesture.ly;
      if (!gesture.drag && Math.hypot(e.clientX - gesture.x0, e.clientY - gesture.y0) > 9 && !gesture.long) {
        gesture.drag = true;
        clearTimeout(longTimer);
        if (mode === "touch") {
          const p0 = toRemote(gesture.x0, gesture.y0);
          sendInput({ t: "mm", x: p0.x, y: p0.y });
          sendInput({ t: "md", b: 0, x: p0.x, y: p0.y });
        }
      }
      if (gesture.drag) {
        if (mode === "touch") {
          queueMove(toRemote(e.clientX, e.clientY));
        } else {
          const r = video.getBoundingClientRect();
          cursor = { x: Math.min(1, Math.max(0, cursor.x + dx * 1.6 / r.width)), y: Math.min(1, Math.max(0, cursor.y + dy * 1.6 / r.height)) };
          queueMove(cursor);
        }
      }
      gesture.lx = e.clientX;
      gesture.ly = e.clientY;
    } else if (gesture && gesture.two && pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const ns = Math.min(5, Math.max(1, gesture.s0 * d / gesture.d0));
      gesture.moved += Math.abs(mx - gesture.mx) + Math.abs(my - gesture.my);
      if (Math.abs(ns - view.s) > 0.01 || view.s > 1.01) {
        // 두 손가락 가운데를 기준으로 확대 · 이동
        const k = ns / view.s;
        view.tx = mx - (mx - view.tx) * k + (mx - gesture.mx);
        view.ty = my - (my - view.ty) * k + (my - gesture.my);
        view.s = ns;
        clampView();
      } else {
        // 확대하지 않은 상태: 두 손가락으로 위아래 밀면 스크롤
        sendInput({ t: "wh", dx: 0, dy: (gesture.my - my) * 3 });
      }
      gesture.mx = mx;
      gesture.my = my;
    }
  });

  function pointerEnd(e) {
    if (e.pointerType === "mouse") {
      const p = toRemote(e.clientX, e.clientY);
      sendInput({ t: "mu", b: e.button, x: p.x, y: p.y });
      return;
    }
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    clearTimeout(longTimer);
    if (gesture && gesture.one && pts.size === 0) {
      if (gesture.drag && mode === "touch") {
        const p = toRemote(gesture.lx, gesture.ly);
        sendInput({ t: "mu", b: 0, x: p.x, y: p.y });
      } else if (!gesture.drag && !gesture.long && e.type === "pointerup") {
        click(mode === "pad" ? cursor : toRemote(gesture.x0, gesture.y0), 0);
      }
      gesture = null;
    } else if (gesture && gesture.two && pts.size === 0) {
      // 두 손가락으로 살짝 탭 = 오른쪽 클릭
      if (Date.now() - gesture.t0 < 300 && gesture.moved < 20 && Math.abs(view.s - gesture.s0) < 0.05) {
        click(mode === "pad" ? cursor : toRemote(gesture.mx, gesture.my), 2);
      }
      gesture = null;
    }
  }
  stage.addEventListener("pointerup", pointerEnd);
  stage.addEventListener("pointercancel", pointerEnd);

  // ----- PC 키보드 (화면을 누른 뒤 치면 원격 PC 로) -----
  const down = new Set();
  function keyEvent(e, up) {
    if (screenView.hidden || document.activeElement === kbd) return;
    e.preventDefault();
    if (up) down.delete(e.code); else down.add(e.code);
    sendInput({ t: up ? "ku" : "kd", code: e.code, key: e.key });
  }
  window.addEventListener("keydown", (e) => keyEvent(e, false));
  window.addEventListener("keyup", (e) => keyEvent(e, true));
  function releaseKeys() {
    for (const code of down) sendInput({ t: "ku", code });
    down.clear();
  }
  window.addEventListener("blur", releaseKeys);

  // ----- 휴대폰 키보드 -----
  let composing = false;
  kbd.addEventListener("compositionstart", () => { composing = true; });
  kbd.addEventListener("compositionend", (e) => {
    composing = false;
    if (e.data) sendInput({ t: "tx", text: e.data });
    kbd.value = "";
  });
  kbd.addEventListener("beforeinput", (e) => {
    if (e.inputType === "deleteContentBackward") { e.preventDefault(); sendInput({ t: "key", code: "Backspace" }); }
    else if (e.inputType === "insertLineBreak" || e.inputType === "insertParagraph") { e.preventDefault(); sendInput({ t: "key", code: "Enter" }); }
  });
  kbd.addEventListener("input", (e) => {
    if (composing || e.isComposing) return;
    if (kbd.value) sendInput({ t: "tx", text: kbd.value });
    kbd.value = "";
  });
  kbd.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); sendInput({ t: "key", code: "Enter" }); }
    else if (e.key === "Backspace" && !kbd.value) { e.preventDefault(); sendInput({ t: "key", code: "Backspace" }); }
  });

  // ---------- 도구 막대 ----------
  toolbar.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const a = b.dataset.a;
    if (a === "kbd") { kbd.focus(); kbd.click(); }
    else if (a === "keys") { keysPanel.hidden = !keysPanel.hidden; b.classList.toggle("on", !keysPanel.hidden); }
    else if (a === "mode") {
      mode = mode === "touch" ? "pad" : "touch";
      b.textContent = mode === "touch" ? "터치" : "패드";
      showToast(mode === "touch" ? "직접 터치: 누른 곳을 클릭해요" : "터치패드: 손가락으로 커서를 움직이고 탭하면 클릭해요", 2500);
    } else if (a === "quality") {
      quality = quality === "hd" ? "fast" : "hd";
      b.textContent = quality === "hd" ? "선명" : "빠름";
      sendInput({ t: "q", level: quality });
      showToast(quality === "hd" ? "선명하게 (글자가 잘 보여요)" : "빠르게 (움직임이 부드러워요)", 1800);
    } else if (a === "full") {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else (screenView.requestFullscreen ? screenView.requestFullscreen() : Promise.reject()).catch(() => showToast("이 기기에서는 전체 화면을 지원하지 않아요", 2000));
      resetView();
    } else if (a === "hide") { toolbar.hidden = true; keysPanel.hidden = true; showbar.hidden = false; }
    else if (a === "end") { end(); say("연결을 끊었어요."); }
  });
  showbar.addEventListener("click", () => { toolbar.hidden = false; showbar.hidden = true; });
  keysPanel.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.k) sendInput({ t: "key", code: b.dataset.k });
    if (b.dataset.combo) sendInput({ t: "combo", codes: b.dataset.combo.split("+") });
  });
  window.addEventListener("resize", () => { if (!screenView.hidden) clampView(); });
  window.addEventListener("beforeunload", () => { if (!ended) send({ type: "bye" }); });
})();
