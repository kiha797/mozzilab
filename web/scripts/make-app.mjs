// 통합 웹(/app/) 화면 파일을 만든다. 글을 고친 뒤 `node web/scripts/make-app.mjs` 를 실행하면 web/public/app 아래 index.html 들이 다시 만들어진다.
// (고정 파일이라 방문자가 많아도 Cloudflare 무료 한도를 쓰지 않는다)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../public/app"), SITE = "https://mozzilab.labelpos.com";

const TABS = [["docs", "MozziDocs", "hwp"], ["pdf", "MozziPDF", "pdf"], ["zip", "MozziZip", "zip"], ["remote", "MozziRemote", "remote"]];
const SAFE = "<h3>파일은 어디로 가나요?</h3><p>어디로도 보내지 않습니다. 모든 작업이 지금 쓰는 브라우저 안에서 이루어지고, 창을 닫으면 남지 않습니다. 결과는 [저장]한 파일로만 남으니 창을 닫기 전에 꼭 받아 두세요.</p>";
const PAGES = {
  "": { title: "설치 없이 쓰는 웹 프로그램 - 모찌LAB.", desc: "문서 편집, PDF 합치기 · 나누기, 압축을 설치 없이 브라우저에서 무료로. 파일은 서버로 올라가지 않아요.", guide: `<h2>한 화면에서 바꿔 쓰는 무료 프로그램</h2>
<p>위쪽 메뉴에서 프로그램 이름을 누르면 바로 바뀝니다. 바꿔도 하던 작업은 그대로 남아 있어서, 문서를 쓰다가 PDF를 합치고 다시 문서로 돌아올 수 있습니다.</p>
<h3>웹과 PC 프로그램은 무엇이 다른가요?</h3><p>웹은 설치할 수 없는 PC나 휴대폰에서 바로 쓰기 좋습니다. PC 프로그램은 아주 큰 파일, 마우스 오른쪽 메뉴, 단축키가 필요할 때 알맞습니다. 둘 다 무료입니다.</p>${SAFE}
<h3>어떤 브라우저에서 되나요?</h3><p>최신 크롬 · 엣지 · 사파리 · 파이어폭스에서 됩니다. 압축을 폴더에 바로 푸는 기능은 PC의 크롬과 엣지에서 쓸 수 있습니다.</p>` },
  docs: { title: "MozziDocs 웹 - 설치 없이 문서 열고 편집", desc: "보고서 · 공문서를 브라우저에서 무료로 열고 고치고 PDF로 저장.", guide: `<h2>MozziDocs 웹 사용법</h2>
<ol><li>[파일 → 열기]를 누르거나 문서를 화면에 끌어다 놓습니다.</li><li>글자 · 표 · 그림을 고칩니다. 글꼴과 크기는 위쪽 서식 막대에서 바꿉니다.</li><li>[파일 → 저장]으로 내 기기에 저장합니다. 인쇄에서 PDF로 저장할 수도 있습니다.</li></ol>
<h3>이럴 때 좋아요</h3><ul><li>받은 공문이나 보고서를 급하게 확인하고 몇 글자만 고칠 때</li><li>프로그램을 설치할 수 없는 PC나 휴대폰에서 문서를 열 때</li></ul>${SAFE}
<h3>모양이 조금 달라 보여요</h3><p>문서에 쓰인 글꼴이 기기에 없으면 비슷한 글꼴로 보여 줍니다. 제출용 문서는 저장한 뒤 한 번 더 확인해 주세요.</p>` },
  pdf: { title: "MozziPDF 웹 - PDF 합치기 · 나누기 · 용량 줄이기", desc: "PDF 합치기, 나누기, 쪽 돌리기 · 지우기, 이미지 변환, 용량 줄이기, 암호를 설치 없이 무료로. 파일은 서버로 올라가지 않아요.", guide: `<h2>MozziPDF 웹 사용법</h2>
<ol><li>위쪽에서 하려는 일(합치기 · 나누기 등)을 고릅니다.</li><li>PDF를 끌어다 놓거나 상자를 눌러 고릅니다.</li><li>파란 단추를 누르면 결과 파일이 저장됩니다. 원본 파일은 바뀌지 않습니다.</li></ol>
<h3>합치기와 나누기</h3><p>합칠 파일은 끌어서 순서를 바꿀 수 있습니다. 나눌 때는 <b>1-3, 5, 8-</b> 처럼 적습니다. 1~3쪽, 5쪽, 8쪽부터 끝까지라는 뜻입니다.</p>
<h3>용량은 얼마나 줄어드나요?</h3><p>스캔한 문서처럼 그림이 큰 PDF는 많이 줄고, 글자만 있는 PDF는 거의 줄지 않습니다. 글자는 그대로 두고 그림의 크기와 화질만 낮춥니다. 인쇄할 문서라면 「조금 줄이기」를 고르세요.</p>
<h3>암호는 안전한가요?</h3><p>AES-256 방식으로 잠급니다. 암호를 잊으면 저희도 풀 수 없으니 따로 적어 두세요.</p>${SAFE}` },
  zip: { title: "MozziZip 웹 - 압축하기 · 압축 풀기 · 암호 압축", desc: "ZIP · 7Z 압축과 풀기, 암호 압축, 깨진 한글 이름 복구를 설치 없이 무료로. 파일은 서버로 올라가지 않아요.", guide: `<h2>MozziZip 웹 사용법</h2>
<ol><li>[압축하기]에서 파일이나 폴더를 끌어다 놓습니다.</li><li>이름과 형식을 고르고, 필요하면 암호를 적습니다.</li><li>[압축하기]를 누르면 압축 파일이 저장됩니다.</li></ol>
<h3>압축 풀기</h3><p>받은 압축 파일을 [압축 풀기]에 놓으면 안에 든 파일 목록이 보입니다. 필요한 파일만 [받기]로 받거나, [모두 풀기]로 고른 폴더에 한꺼번에 풀 수 있습니다. 같은 이름의 폴더가 있으면 새 폴더를 만들어 풀기 때문에 원래 파일을 덮어쓰지 않습니다.</p>
<h3>한글 파일 이름이 깨져요</h3><p>예전 방식으로 만든 ZIP은 한글 이름이 깨져 보일 수 있습니다. MozziZip은 이런 이름을 자동으로 바르게 읽습니다.</p>
<h3>ZIP과 7Z 중 무엇을 고를까요?</h3><p>다른 사람에게 보낼 때는 어디서나 열리는 ZIP, 용량을 더 줄여 보관할 때는 7Z가 좋습니다. 아주 큰 파일(약 1GB 이상)은 PC 프로그램을 권합니다.</p>${SAFE}` },
  remote: { title: "MozziRemote 웹 - 휴대폰 · 브라우저로 내 PC 접속", desc: "접속 번호와 비밀번호로 내 PC 화면을 보고 마우스 · 키보드로 조작.", guide: `<h2>MozziRemote 웹 사용법</h2>
<ol><li>조작할 PC에 <a href="/products/remote"><b>MozziRemote를 설치</b></a>하고 켭니다. 설치는 조작할 PC에만 하면 됩니다.</li><li>그 PC 화면에 보이는 접속 번호와 비밀번호를 위 칸에 적습니다.</li><li>연결되면 화면을 보면서 마우스와 키보드로 조작합니다.</li></ol>
<h3>안전하게 쓰려면</h3><ul><li>접속 번호와 비밀번호를 모르는 사람에게 알려 주지 마세요. 은행이나 기관을 사칭해 원격 접속을 요구하는 전화는 사기입니다.</li><li>「접속할 때 내 허락 받기」를 켜 두면 PC에서 허락해야만 연결됩니다.</li></ul>
<h3>화면은 어디를 거치나요?</h3><p>두 기기가 직접 암호화해 주고받습니다. 화면은 저희 서버를 거치지 않습니다.</p>` },
};
const card = (app, img, name, text, tag, href) => `<a href="${href || `/app/${app}/`}"${href ? "" : ` data-app="${app}"`}><img src="/img/apps/${img}.svg" alt=""><b>${name}</b><p>${text}</p><em${href ? ' class="pc"' : ""}>${tag}</em></a>`;
const HUB = `<h1>설치 없이 바로 쓰세요</h1><p class="lead">프로그램을 고르면 이 화면에서 바로 열려요. 파일은 서버로 올라가지 않아요.</p><div class="hub">
${card("docs", "hwp", "MozziDocs", "보고서 · 공문서 열고 편집", "웹에서 열기")}
${card("pdf", "pdf", "MozziPDF", "합치기 · 나누기 · 변환 · 용량 줄이기", "웹에서 열기")}
${card("zip", "zip", "MozziZip", "압축하기 · 풀기 · 암호 압축", "웹에서 열기")}
${card("remote", "remote", "MozziRemote", "휴대폰 · 브라우저로 내 PC 접속", "웹에서 접속")}</div>
<h2 class="sec">PC에 설치해서 쓰는 프로그램</h2><div class="hub">
${card("", "capture", "MozziCapture", "화면 캡처 · 스크롤 캡처 · 편집", "무료 설치", "/products/capture")}
${card("", "photo", "MozziPhoto", "레이어로 작업하는 이미지 편집", "무료 설치", "/products/photo")}
${card("", "vector", "MozziVector", "로고 · 인쇄물을 위한 벡터 디자인", "무료 설치", "/products/vector")}</div>`;

for (const [k, p] of Object.entries(PAGES)) {
  const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.title}</title>
<meta name="description" content="${p.desc}">
<link rel="canonical" href="${SITE}/app/${k ? k + "/" : ""}">
<link rel="icon" type="image/svg+xml" href="/img/favicon.svg">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<link rel="stylesheet" href="/app/app.css">
</head>
<body>
<header class="bar"><a class="brand" href="/app/" data-app="home"><img src="/img/mochi.svg" alt="모찌LAB."><span>모찌LAB.</span></a>
<nav class="tabs" aria-label="프로그램">${TABS.map(([t, n, i]) => `<a href="/app/${t}/" data-app="${t}"${t === k ? ' aria-current="page"' : ""}><img src="/img/apps/${i}.svg" alt="">${n}</a>`).join("")}</nav>
<a class="acc" id="acc" href="/login">로그인</a></header>
<div class="stage"><main class="work" id="work"><section id="pane-home"${k ? " hidden" : ""}>${HUB}</section><noscript>이 화면을 쓰려면 브라우저의 자바스크립트를 켜 주세요.</noscript></main>
<aside class="rail" aria-label="광고"><div class="ad" id="ad"></div></aside></div>
<section class="guide"><div id="guide">${p.guide}</div></section>
<footer class="foot"><a href="/">모찌LAB. 홈</a><a href="/#products">PC 프로그램</a><a href="/terms">이용약관</a><a href="/privacy">개인정보처리방침</a><a href="/app/vendor/">오픈소스 라이선스</a></footer>
<script type="module" src="/app/js/shell.js"></script>
</body>
</html>
`;
  mkdirSync(join(OUT, k), { recursive: true });
  writeFileSync(join(OUT, k, "index.html"), html);
}
console.log("통합 웹 화면", Object.keys(PAGES).length, "개 만들기 완료");
