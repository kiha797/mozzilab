// 통합 웹 틀: 위쪽 메뉴로 프로그램을 바꾼다. 바꿔도 하던 작업은 화면 뒤에 그대로 남는다.
// 로그인하지 않은 방문자는 서버(Worker)를 한 번도 부르지 않는다 → 방문자가 늘어도 무료 한도를 쓰지 않음.
import { el } from "./ui.js";

// 구글 애드센스 「디스플레이 광고」 단위 번호. 비어 있으면 라벨포스 광고를 보여 준다. (웹에만! PC 프로그램에는 넣지 않는다)
const AD_CLIENT = "ca-pub-2520258098503069", AD_SLOT = "";

const main = document.getElementById("work"), stage = document.querySelector(".stage"), guide = document.getElementById("guide");
const tabs = [...document.querySelectorAll(".tabs a[data-app]")];
const frame = (src, title) => async (h) => { h.append(el("iframe", { class: "frame", src, title, allow: "fullscreen; clipboard-read; clipboard-write" })); };
const APPS = {
  home: { full: false },
  docs: { full: true, mount: frame("/docs/", "MozziDocs 문서 편집기") },
  pdf: { full: false, mount: async (h) => (await import("./pdf-ui.js")).mount(h) },
  zip: { full: false, mount: async (h) => (await import("./zip-ui.js")).mount(h) },
  cell: { full: true, mount: frame("/cell/", "MozziCell 표 계산") },
  slide: { full: true, mount: frame("/slide/", "MozziSlide 발표 자료") },
  photo: { full: true, mount: frame("/photo/", "MozziPhoto 이미지 편집") },
  vector: { full: true, mount: frame("/vector/", "MozziVector 벡터 디자인") },
  cad: { full: true, mount: frame("/cad/", "MozziCAD 도면") },
  remote: { full: true, mount: frame("/remote/", "MozziRemote 원격 접속") },
};
const panes = { home: document.getElementById("pane-home") }, pages = {};
const nameOf = (path) => { const k = path.replace(/^\/app\/?/, "").replace(/\/.*$/, ""); return APPS[k] ? k : "home"; };
let now = nameOf(location.pathname);
pages[now] = { title: document.title, guide: guide.innerHTML };

async function show(k) {
  now = k;
  if (!panes[k]) {
    const h = panes[k] = el("section", { "aria-label": k });
    main.append(h);
    APPS[k].mount(h).catch((e) => { console.error(e); delete panes[k]; h.replaceChildren(el("div", { class: "msg bad" }, "프로그램을 불러오지 못했어요. 새로고침해 주세요.")); });
  }
  for (const [x, p] of Object.entries(panes)) if (p) p.hidden = x !== k;
  stage.classList.toggle("full", APPS[k].full);
  for (const t of tabs) t.dataset.app === k ? t.setAttribute("aria-current", "page") : t.removeAttribute("aria-current");
  tabs.find((t) => t.dataset.app === k)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  if (!pages[k]) {                                  // 설명 글은 그 프로그램의 화면 파일에서 가져온다 (고정 파일이라 한도와 무관)
    try { const d = new DOMParser().parseFromString(await (await fetch(k === "home" ? "/app/" : `/app/${k}/`)).text(), "text/html"); pages[k] = { title: d.title, guide: d.getElementById("guide").innerHTML }; } catch { return; }
  }
  if (now === k) { document.title = pages[k].title; guide.innerHTML = pages[k].guide; }
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-app]");
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  if (a.dataset.app !== now) { history.pushState(null, "", a.getAttribute("href")); show(a.dataset.app); scrollTo(0, 0); }
});
addEventListener("popstate", () => show(nameOf(location.pathname)));
// 파일을 빈 곳에 떨어뜨려도 브라우저가 화면을 떠나지 않게
for (const t of ["dragover", "drop"]) addEventListener(t, (e) => { if (!e.defaultPrevented) e.preventDefault(); });

function ad() {
  const box = document.getElementById("ad");
  const house = () => box.replaceChildren(el("small", {}, "광고"), el("a", { class: "house", href: "https://labelpos.com/", target: "_blank", rel: "sponsored noopener" }, el("b", {}, "택배 · 배달 · 소비기한 스티커"), el("span", {}, "라벨 주문은 라벨포스"), el("i", {}, "라벨포스 보기")));
  house();
  if (!AD_SLOT) return;
  const ins = el("ins", { class: "adsbygoogle", style: "display:block", "data-ad-client": AD_CLIENT, "data-ad-slot": AD_SLOT, "data-ad-format": "auto", "data-full-width-responsive": "false" });
  const s = el("script", { async: true, src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`, crossorigin: "anonymous" });
  s.onload = () => { box.replaceChildren(el("small", {}, "광고"), ins); (window.adsbygoogle ||= []).push({}); };
  new MutationObserver(() => { if (ins.dataset.adStatus === "unfilled") house(); }).observe(ins, { attributes: true });
  document.head.append(s);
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
  if (me.premium) document.querySelector(".rail").remove(); else ad();
}
show(now); account();
