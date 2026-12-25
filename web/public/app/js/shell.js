// 통합 웹 틀: 위쪽 메뉴로 프로그램을 바꾼다. 바꿔도 하던 작업은 화면 뒤에 그대로 남는다.
// 로그인하지 않은 방문자는 서버(Worker)를 한 번도 부르지 않는다 → 방문자가 늘어도 무료 한도를 쓰지 않음.
import { el } from "./ui.js";
import { inApp } from "./extras.js";
import { panel } from "./fonts.js";
import { mochiSvg, occasionLabel, todayOccasion } from "/js/mochi-art.js";

// 구글 애드센스 광고 단위 번호 (웹에만! PC 프로그램에는 넣지 않는다)
//   page: MOZZI_웹옆_일반(첫 화면 · PDF · Zip), app: MOZZI_웹옆_편집기, text: MOZZI_웹_설명글(사용법 글 중간)
const AD_CLIENT = "ca-pub-2520258098503069", AD = { page: "4441460699", app: "5914645266", text: "4788110908" };

const main = document.getElementById("work"), stage = document.querySelector(".stage"), guide = document.getElementById("guide"), guide2 = document.getElementById("guide2");
const tabs = [...document.querySelectorAll(".tabs a[data-app]")];
const frame = (src, title) => async (h) => { const f = el("iframe", { class: "frame", src, title, allow: "fullscreen; clipboard-read; clipboard-write; local-fonts" }); f.addEventListener("load", () => keep(f)); h.append(f); };
// 구글 광고의 접속 확인 부품이 늦게 뜨면서 글 쓰던 자리(초점)를 가져가는 일이 있다. 이용자가 바깥을 누르지 않았는데 풀리면 되돌린다
let hand = -1e9, gave = 0;
for (const t of ["pointerdown", "keydown"]) addEventListener(t, () => { hand = performance.now(); }, true);
function keep(f) {
  let w, last = null; try { w = f.contentWindow; w.document.addEventListener("focusin", (e) => { last = e.target; }); } catch { return; }
  w.document.addEventListener("focusout", (e) => { setTimeout(() => { if (last === e.target && w.document.activeElement !== last) last = null; }); });
  w.addEventListener("blur", (e) => {
    if (e.target !== w) return; const was = last;
    setTimeout(() => { if (gave > 9 || document.activeElement !== document.body || !document.hasFocus() || !f.offsetParent || performance.now() - hand < 600) return; gave++; w.focus(); if (was?.isConnected) was.focus({ preventScroll: true }); });
  });
}
const APPS = {
  home: { full: false },
  docs: { full: true, mount: frame("/docs/", "MozziDocs 문서 편집기") },
  memo: { full: true, mount: frame("/memo/", "MozziMemo 메모") },
  pdf: { full: false, mount: async (h) => (await import("./pdf-ui.js")).mount(h) },
  zip: { full: false, mount: async (h) => (await import("./zip-ui.js")).mount(h) },
  cell: { full: true, mount: frame("/cell/", "MozziCell 표 계산") },
  slide: { full: true, mount: frame("/slide/", "MozziSlide 발표 자료") },
  photo: { full: true, mount: frame("/photo/", "MozziPhoto 이미지 편집") },
  vector: { full: true, mount: frame("/vector/", "MozziVector 벡터 디자인") },
  cad: { full: true, mount: frame("/cad/", "MozziCAD 도면") },
  remote: { full: true, bare: true, mount: frame("/remote/", "MozziRemote 원격 접속") },
};
const panes = { home: document.getElementById("pane-home") }, pages = {};
const nameOf = (path) => { const k = path.replace(/^\/app\/?/, "").replace(/\/.*$/, ""); return APPS[k] ? k : "home"; };
let now = nameOf(location.pathname);
pages[now] = { title: document.title, guide: guide.innerHTML, guide2: guide2.innerHTML };

async function show(k) {
  now = k;
  if (!panes[k]) {
    const h = panes[k] = el("section", { "aria-label": k });
    main.append(h);
    APPS[k].mount(h).catch((e) => { console.error(e); delete panes[k]; h.replaceChildren(el("div", { class: "msg bad" }, "프로그램을 불러오지 못했어요. 새로고침해 주세요.")); });
  }
  for (const [x, p] of Object.entries(panes)) if (p) p.hidden = x !== k;
  stage.classList.toggle("full", APPS[k].full); stage.classList.toggle("bare", !!APPS[k].bare); document.documentElement.classList.toggle("calm", APPS[k].full);   // bare: 원격 조작 화면 옆에는 광고를 두지 않는다 (잘못 누르기 쉬움)
  for (const t of tabs) t.dataset.app === k ? t.setAttribute("aria-current", "page") : t.removeAttribute("aria-current");
  tabs.find((t) => t.dataset.app === k)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  if (!pages[k]) {                                  // 설명 글은 그 프로그램의 화면 파일에서 가져온다 (고정 파일이라 한도와 무관)
    try { const d = new DOMParser().parseFromString(await (await fetch(k === "home" ? "/app/" : `/app/${k}/`)).text(), "text/html"); pages[k] = { title: d.title, guide: d.getElementById("guide").innerHTML, guide2: d.getElementById("guide2").innerHTML }; } catch { return; }
  }
  if (now === k) { document.title = pages[k].title; guide.innerHTML = pages[k].guide; guide2.innerHTML = pages[k].guide2; }
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-app]");
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  if (a.dataset.app !== now) { history.pushState(null, "", a.getAttribute("href")); show(a.dataset.app); scrollTo(0, 0); }
});
const fontPanel = () => panel(() => !!panes.docs);
document.addEventListener("click", (e) => { if (e.target.closest("[data-fonts]")) fontPanel(); });
if (location.hash === "#fonts") { history.replaceState(null, "", location.pathname); fontPanel(); }
addEventListener("popstate", () => show(nameOf(location.pathname)));
// 파일을 빈 곳에 떨어뜨려도 브라우저가 화면을 떠나지 않게
for (const t of ["dragover", "drop"]) addEventListener(t, (e) => { if (!e.defaultPrevented) e.preventDefault(); });

/* ───────── 광고 (웹에만!) ─────────
   자리마다 한 번만 부른다. 메뉴를 바꿔도 새로 부르지 않고(자동 새로고침 금지 규정), 화면에 가까워졌을 때 부른다.
   크기는 화면 파일의 <style>(make-app.mjs 의 AD_CSS)에서 정한다. 구글 광고가 없으면 라벨포스 광고를 보여 준다. */
const box = (k) => document.getElementById("ad-" + k), label = () => el("small", {}, "광고"), local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
const house = (b) => b.replaceChildren(label(), el("a", { class: "house", href: "https://labelpos.com/", target: "_blank", rel: "sponsored noopener" }, el("b", {}, "택배 · 배달 · 소비기한 스티커"), el("span", {}, "라벨 주문은 라벨포스"), el("i", {}, "라벨포스 보기")));
// 광고 쿠키에 사전 동의가 필요한 나라에서는 구글 광고를 부르지 않는다 (web/src/ctx.ts 와 같은 목록). /cdn-cgi/trace 는 Cloudflare 가 바로 답해서 한도를 쓰지 않는다
const CONSENT = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH".split(" ");
// 바탕화면에 설치한 앱 창에서도 구글 광고를 부르지 않는다: 「앱 안의 광고」로 볼 수 있는지 구글 안내가 분명하지 않아 계정을 지키기 위해 라벨포스 광고만 보여 준다
async function googleOk() { if (inApp()) return false; if (local) return true; try { const c = (await (await fetch("/cdn-cgi/trace")).text()).match(/^loc=(\w+)/m)?.[1]; return !!c && !CONSENT.includes(c); } catch { return false; } }
let script = null;
const load = () => script ||= new Promise((ok, no) => document.head.append(el("script", { async: true, src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`, crossorigin: "anonymous", onload: ok, onerror: no })));
function google(k) {
  const b = box(k), none = () => { if (k === "text") b.hidden = true; else house(b); };
  const ins = el("ins", { class: "adsbygoogle ad-" + k, "data-ad-client": AD_CLIENT, "data-ad-slot": AD[k], ...(k === "text" ? { style: "display:block;text-align:center", "data-ad-layout": "in-article", "data-ad-format": "fluid" } : { "data-full-width-responsive": "false" }), "data-adtest": local && "on" });
  b.replaceChildren(label(), ins);
  if (k !== "text") { const s = getComputedStyle(ins); ins.style.cssText = `display:inline-block;width:${s.width};height:${s.height}`; }   // 부른 크기로 고정
  new MutationObserver(() => { if (ins.dataset.adStatus === "unfilled") none(); }).observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });
  load().then(() => (window.adsbygoogle ||= []).push({})).catch(none);
}
// 창 크기를 바꿔 광고가 자리보다 커지면 잘린 채 보이지 않게 잠시 숨긴다
const fitAds = () => { for (const b of document.querySelectorAll(".rail .ad")) { const i = b.querySelector("ins"); if (i) i.style.visibility = parseInt(i.style.width) > b.parentElement.clientWidth + 1 ? "hidden" : ""; } };
async function ads() {
  const ok = await googleOk(), io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { io.unobserve(e.target); const k = e.target.id.slice(3); if (ok) google(k); else if (k === "text") e.target.hidden = true; else house(e.target); } }, { rootMargin: "250px" });
  for (const k of Object.keys(AD)) io.observe(box(k));
  addEventListener("resize", fitAds);
}
async function account() {
  let me = {};
  if (localStorage.getItem("mz_in")) {              // 홈페이지에서 로그인한 적이 있을 때만 서버에 물어본다
    try { me = await (await fetch("/docs-me", { credentials: "same-origin" })).json(); } catch { /* 연결 안 됨 */ }
    if (!me.logged_in) localStorage.removeItem("mz_in");
  }
  const a = document.getElementById("acc");
  a.onclick = () => { if (!me.logged_in) a.href = "/login?next=" + encodeURIComponent(location.pathname); };
  if (me.logged_in) { a.textContent = `${me.name} 님`; a.href = "/mypage"; }
  if (me.premium) { document.querySelectorAll(".rail,#ad-text").forEach((x) => x.remove()); stage.classList.add("noad"); } else ads();
}
// 왼쪽 위 모찌: 홈페이지와 같은 그림 · 움직임. 기념일에는 의상을 입는다
{
  const occ = todayOccasion(new URLSearchParams(location.search).get("mochi") || ""), b = document.querySelector(".brand");
  if (occ) { b.querySelector(".mochi").outerHTML = mochiSvg(occ, "mh"); b.title = occasionLabel(occ); }
  document.body.append(el("script", { src: "/js/mochi.js" }));
}
show(now); account();
