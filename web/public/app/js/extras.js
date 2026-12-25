// 통합 웹의 「앱 설치」 창
import { el, pop } from "./ui.js";
import * as F from "./fonts.js";

// 휴대폰에서는 「바탕화면」 대신 「홈 화면」
const HOME = /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "홈 화면" : "바탕화면"; if (HOME !== "바탕화면") for (const e of document.querySelectorAll("[data-home]")) e.textContent = HOME;
export const inApp = () => matchMedia("(display-mode: standalone),(display-mode: minimal-ui),(display-mode: window-controls-overlay)").matches || navigator.standalone === true;

/* ───────── 앱 설치 ─────────
   크롬 · 엣지는 beforeinstallprompt 로 바로 설치 창을 띄우고, 그 밖의 브라우저는 그 브라우저의 방법을 알려 준다. */
let ask = null; const btns = () => document.querySelectorAll("[data-install]");
const show = () => { for (const b of btns()) b.hidden = inApp(); };
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); ask = e; });
addEventListener("appinstalled", () => { ask = null; document.querySelector("dialog.pop")?.close(); pop("설치했어요", el("p", {}, "바탕화면이나 시작 메뉴(휴대폰은 홈 화면)의 「모찌LAB.」 아이콘을 누르면 바로 열려요."), el("p", {}, "아이콘을 마우스 오른쪽 단추로 누르면 표 계산 · PDF 같은 프로그램을 골라 바로 열 수 있어요.")); });
const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua), edge = /Edg\//.test(ua), chromium = "BeforeInstallPromptEvent" in window;
function steps() {
  if (ios) return ["아래쪽(아이패드는 위쪽) 공유 단추 ⬆ 를 누릅니다.", "「홈 화면에 추가」를 누릅니다.", "오른쪽 위 「추가」를 누르면 홈 화면에 아이콘이 생깁니다."];
  if (android) return ["브라우저 메뉴(⋮)를 누릅니다.", "「홈 화면에 추가」 또는 「앱 설치」를 누릅니다.", "「설치」를 누르면 홈 화면에 아이콘이 생깁니다."];
  if (edge) return ["오른쪽 위 메뉴(…)를 누릅니다.", "「기타 도구 → 앱 → 이 사이트를 앱으로 설치」를 누릅니다.", "이어서 나오는 창에서 「바탕 화면 바로 가기 만들기」를 골라 주세요."];
  if (chromium) return ["주소창 오른쪽 끝의 설치 그림(화면에 화살표)을 누릅니다. 안 보이면 오른쪽 위 메뉴(⋮)에서 「전송, 저장, 공유 → 페이지를 앱으로 설치」를 누릅니다.", "「설치」를 누르면 바탕화면에 아이콘이 생깁니다."];
  if (/Safari/.test(ua) && !/Firefox/.test(ua)) return ["위쪽 메뉴에서 「파일 → Dock 에 추가」를 누릅니다.", "「추가」를 누르면 Dock 에 아이콘이 생깁니다."];
  return ["이 브라우저는 앱 설치를 지원하지 않을 수 있어요. 크롬이나 엣지에서 이 주소를 열면 바로 설치할 수 있습니다.", "지금 브라우저에서는 Ctrl+D 로 즐겨찾기에 넣어 두고 쓰세요."];
}
export async function install() {
  if (ask) { const e = ask; ask = null; return void e.prompt(); }   // 설치가 끝나면 appinstalled 가 알려 준다
  if (inApp()) return pop("이미 앱으로 쓰고 있어요", el("p", {}, "지금 보는 창이 설치한 앱이에요."));
  pop(HOME + "에 앱으로 설치하기", el("p", {}, "무료이고, 설치 파일을 내려받지 않아요. 아이콘을 누르면 주소를 치지 않아도 바로 열려요."), el("ol", {}, steps().map((s) => el("li", {}, s))),
    !ios && !android && el("p", { class: "sm" }, "바로가기만 있으면 된다면: 이 창을 조금 줄이고, 주소창 맨 왼쪽 그림을 바탕화면으로 끌어다 놓으세요."), el("p", { class: "sm" }, "이미 설치했다면 바탕화면이나 시작 메뉴에서 「모찌LAB.」을 찾아보세요. 인터넷 연결은 필요해요."));
}

document.addEventListener("click", (e) => { if (e.target.closest("[data-install]")) install(); });
show(); if (location.hash === "#install") { history.replaceState(null, "", location.pathname); if (!inApp()) pop(HOME + "에 앱으로 설치하기", el("p", {}, "무료이고, 설치 파일을 내려받지 않아요. 아이콘을 누르면 모든 웹 프로그램이 앱처럼 열려요."), el("div", { class: "row" }, el("button", { type: "button", class: "fbtn main", onclick: (ev) => { ev.target.closest("dialog").close(); install(); } }, "설치하기"))); }
F.refresh();
