// MozziRemote — 제어될 PC(호스트) 쪽. 접속 번호 · 비밀번호를 보여 주고, 접속한 기기와 WebRTC 로 연결한다.
// 화면: Rust 가 찍어 준 JPEG(mozzicap 주소)를 캔버스에 그려 영상으로 보낸다.
// 입력: 접속한 기기가 데이터 채널로 보낸 마우스 · 키보드를 Rust(remote_input)에 넘긴다.
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const T = window.__TAURI__;
  const invoke = (cmd, args) => (T && T.core ? T.core.invoke(cmd, args || {}).catch(() => null) : Promise.resolve(null));
  const params = new URLSearchParams(location.search);
  const SERVER = (params.get("server") || window.__MOZZI_SERVER || "https://mozzilab.labelpos.com").replace(/\/$/, "");
  const WIN = /Windows/.test(navigator.userAgent);
  const CAP = WIN ? "http://mozzicap.localhost/frame" : "mozzicap://localhost/frame";
  const QUALITY = { hd: { max: 1920, q: 72, fps: 12 }, fast: { max: 1280, q: 58, fps: 20 } };

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 무시 */ } },
  };
  const rand = (n) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
  const digits = (n) => Array.from(rand(n), (b) => b % 10).join("");
  function newIdentity() {
    const id = String(1 + (rand(1)[0] % 9)) + digits(8);
    const key = Array.from(rand(24), (b) => b.toString(16).padStart(2, "0")).join("");
    store.set("mz-remote-id", id);
    store.set("mz-remote-key", key);
  }
  if (!/^\d{9}$/.test(store.get("mz-remote-id", "")) || store.get("mz-remote-key", "").length < 24) newIdentity();
  let password = digits(6);
  const fmtId = (v) => v.replace(/(\d{3})(?=\d)/g, "$1 ");

  // ---------- 화면 표시 ----------
  function showIds() {
    $("rid").textContent = fmtId(store.get("mz-remote-id", ""));
    $("rpw").textContent = password;
  }
  showIds();
  $("site").textContent = SERVER.replace(/^https?:\/\//, "") + "/remote";
  $("copyId").onclick = () => {
    navigator.clipboard && navigator.clipboard.writeText(store.get("mz-remote-id", "")).catch(() => {});
    $("copyId").textContent = "복사됨";
    setTimeout(() => { $("copyId").textContent = "복사"; }, 1200);
  };
  $("newPw").onclick = () => { password = digits(6); showIds(); };
  for (const id of ["approve", "newEach"]) {
    $(id).checked = store.get("mz-remote-" + id, "1") === "1";
    $(id).onchange = () => store.set("mz-remote-" + id, $(id).checked ? "1" : "0");
  }
  $("viewer").onclick = () => (T ? invoke("open_viewer") : window.open(SERVER + "/remote/", "_blank"));
  function net(text, cls) { $("net").textContent = text; $("net").className = "net " + (cls || ""); }

  // ---------- 접속한 기기들 ----------
  const viewers = new Map();     // 번호 → { device, authed, pc, dc, since }
  let fails = 0, lockUntil = 0, ice = null;

  function connected() { return [...viewers.values()].filter((v) => v.dc && v.dc.readyState === "open"); }
  // 자동 업데이트가 연결 중에는 기다리도록 (overlay.js 가 1초마다 확인)
  window.__documentState = { isDirty: () => connected().length > 0 };

  function drawViewers() {
    const list = $("viewers");
    const live = [...viewers.entries()].filter(([, v]) => v.authed);
    $("count").textContent = live.length;
    list.innerHTML = "";
    if (!live.length) list.innerHTML = '<li class="empty">아직 접속한 기기가 없어요.</li>';
    for (const [id, v] of live) {
      const li = document.createElement("li");
      const state = v.dc && v.dc.readyState === "open" ? "조작 중" : "연결하는 중…";
      li.innerHTML = `<span class="dot"></span><span class="who"><b></b><small>${state} · ${new Date(v.since).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })}부터</small></span><button>끊기</button>`;
      li.querySelector("b").textContent = v.device;
      li.querySelector("button").onclick = () => kick(id, "host");
      list.appendChild(li);
    }
    const names = connected().map((v) => v.device);
    invoke("set_indicator", { text: names.length ? `원격 연결 중 · ${names.join(", ")}` : null });
  }

  function cleanup(id) {
    const v = viewers.get(id);
    if (!v) return;
    try { v.dc && v.dc.close(); } catch (e) { /* 무시 */ }
    try { v.pc && v.pc.close(); } catch (e) { /* 무시 */ }
    const wasLive = v.authed;
    viewers.delete(id);
    if (wasLive && $("newEach").checked && !connected().length) { password = digits(6); showIds(); }
    drawViewers();
    if (!connected().length) stopCapture();
  }

  function kick(id, reason) {
    send({ to: id, type: "kick", reason });
    cleanup(id);
  }

  // ---------- 접속 허락 묻기 ----------
  let asking = null;
  function ask(id, device) {
    return new Promise((resolve) => {
      if (asking) return resolve(false);       // 한 번에 하나씩
      let sec = 30;
      $("askWho").textContent = device;
      $("askSec").textContent = sec;
      $("ask").hidden = false;
      invoke("attention", { on: true });
      const done = (ok) => {
        clearInterval(timer);
        $("ask").hidden = true;
        asking = null;
        invoke("attention", { on: false });
        resolve(ok);
      };
      const timer = setInterval(() => { sec -= 1; $("askSec").textContent = sec; if (sec <= 0) done(false); }, 1000);
      $("allow").onclick = () => done(true);
      $("deny").onclick = () => done(false);
      asking = { id, done };
    });
  }

  // ---------- 소개 서버 연결 ----------
  let ws = null, retry = 0, pingTimer = 0;
  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }

  function connect() {
    const url = SERVER.replace(/^http/, "ws") + `/api/remote/host?id=${store.get("mz-remote-id")}&key=${store.get("mz-remote-key")}`;
    ws = new WebSocket(url);
    ws.onopen = () => { retry = 0; net("접속을 기다리는 중이에요", "ok"); };
    ws.onclose = () => {
      clearInterval(pingTimer);
      net("서버 연결이 끊겼어요. 다시 연결하는 중…", "bad");
      const wait = [3, 10, 30, 60][Math.min(retry, 3)];
      retry += 1;
      setTimeout(connect, wait * 1000);
    };
    ws.onmessage = (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      onSignal(m);
    };
    clearInterval(pingTimer);
    pingTimer = setInterval(() => { if (ws.readyState === 1) ws.send("ping"); }, 45000);
  }

  async function onSignal(m) {
    if (m.type === "error" && m.code === "id-taken") {
      newIdentity(); showIds();               // 다른 PC 가 쓰는 번호 → 새 번호로
      return;
    }
    const id = m.from;
    if (!id) return;
    if (m.type === "join") {
      viewers.set(id, { device: "접속한 기기", authed: false, since: Date.now() });
    } else if (m.type === "auth") {
      const v = viewers.get(id) || { since: Date.now() };
      viewers.set(id, v);
      v.device = String(m.device || "접속한 기기").slice(0, 30);
      if (Date.now() < lockUntil) return send({ to: id, type: "auth", ok: false, reason: "locked" });
      if (String(m.pw || "") !== password) {
        fails += 1;
        if (fails >= 5) { lockUntil = Date.now() + 5 * 60_000; fails = 0; }
        return send({ to: id, type: "auth", ok: false, reason: "password" });
      }
      fails = 0;
      if ($("approve").checked) {
        send({ to: id, type: "waiting" });
        if (!(await ask(id, v.device))) {
          send({ to: id, type: "auth", ok: false, reason: "denied" });
          return cleanup(id);
        }
      }
      if (!viewers.has(id)) return;           // 기다리는 사이 나감
      v.authed = true;
      v.since = Date.now();
      send({ to: id, type: "auth", ok: true });
      drawViewers();
      startPeer(id, v);
    } else if (m.type === "sdp") {
      const v = viewers.get(id);
      if (v && v.authed && v.pc && m.sdp) await v.pc.setRemoteDescription(m.sdp).catch(() => {});
    } else if (m.type === "ice") {
      const v = viewers.get(id);
      if (v && v.authed && v.pc && m.candidate) await v.pc.addIceCandidate(m.candidate).catch(() => {});
    } else if (m.type === "leave" || m.type === "bye") {
      if (asking && asking.id === id) asking.done(false);
      cleanup(id);
    }
  }

  // ---------- WebRTC ----------
  async function startPeer(id, v) {
    if (!ice) {
      try { ice = (await (await fetch(SERVER + "/api/remote/ice", { cache: "no-store" })).json()).iceServers; } catch (e) { /* 아래 기본값 */ }
      ice = ice || [{ urls: ["stun:stun.cloudflare.com:3478"] }];
    }
    const track = await startCapture();
    const pc = new RTCPeerConnection({ iceServers: ice });
    v.pc = pc;
    pc.onicecandidate = (e) => { if (e.candidate) send({ to: id, type: "ice", candidate: e.candidate }); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") cleanup(id);
    };
    const sender = pc.addTrack(track, captureStream);
    const dc = pc.createDataChannel("input", { ordered: true });
    v.dc = dc;
    dc.onopen = () => { drawViewers(); dc.send(JSON.stringify({ t: "msg", text: "연결됐어요" })); };
    dc.onclose = () => cleanup(id);
    dc.onmessage = (e) => {
      let ev;
      try { ev = JSON.parse(e.data); } catch (err) { return; }
      if (ev.t === "q") { quality = QUALITY[ev.level] ? ev.level : "hd"; return; }
      invoke("remote_input", { ev });
      if (window.__mozziInputLog) window.__mozziInputLog.push(ev);   // 시험용
    };
    await pc.setLocalDescription(await pc.createOffer());
    try {
      const p = sender.getParameters();
      p.degradationPreference = "maintain-resolution";   // 글자가 뭉개지지 않게 해상도 유지
      p.encodings = p.encodings && p.encodings.length ? p.encodings : [{}];
      p.encodings[0].maxBitrate = 6_000_000;
      await sender.setParameters(p);
    } catch (e) { /* 지원 안 하면 기본값 */ }
    send({ to: id, type: "sdp", sdp: pc.localDescription });
  }

  // ---------- 화면 → 영상 ----------
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  let captureStream = null, capturing = false, quality = "hd", lastFp = "0", lastDraw = 0;

  async function startCapture() {
    if (!captureStream) {
      canvas.width = 1280; canvas.height = 720;
      ctx.fillStyle = "#0b1220"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      captureStream = canvas.captureStream(0);
      const t = captureStream.getVideoTracks()[0];
      try { t.contentHint = "detail"; } catch (e) { /* 무시 */ }
    }
    if (!capturing) { capturing = true; lastFp = "0"; loop(); }
    return captureStream.getVideoTracks()[0];
  }
  function stopCapture() { capturing = false; }

  async function nextFrame() {
    const qv = QUALITY[quality];
    if (!T) return testFrame();
    const r = await fetch(`${CAP}?max=${qv.max}&q=${qv.q}&since=${lastFp}`, { cache: "no-store" });
    if (r.status === 204 || !r.ok) return null;
    lastFp = r.headers.get("X-Frame") || "0";
    return createImageBitmap(await r.blob());
  }

  // 시험용(브라우저에서 열었을 때): 움직이는 시험 화면
  let testN = 0;
  async function testFrame() {
    const c = document.createElement("canvas");
    c.width = 1280; c.height = 720;
    const g = c.getContext("2d");
    g.fillStyle = "#1e293b"; g.fillRect(0, 0, 1280, 720);
    g.fillStyle = "#4f5bff"; g.fillRect((testN * 12) % 1280, 300, 120, 120);
    g.fillStyle = "#fff"; g.font = "48px sans-serif"; g.fillText("MozziRemote 시험 화면 " + testN++, 60, 120);
    return createImageBitmap(c);
  }

  async function loop() {
    const track = captureStream && captureStream.getVideoTracks()[0];
    while (capturing) {
      const t0 = performance.now();
      try {
        const img = await nextFrame();
        if (img) {
          if (canvas.width !== img.width || canvas.height !== img.height) { canvas.width = img.width; canvas.height = img.height; }
          ctx.drawImage(img, 0, 0);
          img.close && img.close();
          lastDraw = t0;
          track && track.requestFrame && track.requestFrame();
        } else if (t0 - lastDraw > 1000) {
          lastDraw = t0;                                  // 화면이 그대로여도 1초에 한 번은 보낸다
          track && track.requestFrame && track.requestFrame();
        }
      } catch (e) { /* 잠깐 실패해도 계속 */ }
      const wait = 1000 / QUALITY[quality].fps - (performance.now() - t0);
      await new Promise((ok) => setTimeout(ok, Math.max(5, wait)));
    }
  }

  // 연결 중 막대의 [끊기]
  if (T && T.event) T.event.listen("disconnect-all", () => { for (const id of [...viewers.keys()]) kick(id, "host"); });

  connect();
})();
