// 통합 웹(/app/) 화면 파일을 만든다. 글을 고친 뒤 `node web/scripts/make-app.mjs` 를 실행하면 web/public/app 아래 index.html 들이 다시 만들어진다.
// (고정 파일이라 방문자가 많아도 Cloudflare 무료 한도를 쓰지 않는다)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { mochiSvg } from "../public/js/mochi-art.js";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "../public/app"), SITE = "https://mozzilab.labelpos.com";

// [주소, 이름(앞의 Mozzi 는 좁은 화면에서 숨김), 아이콘]
const TABS = [["docs", "Docs", "hwp"], ["cell", "Cell", "cell"], ["slide", "Slide", "slide"], ["memo", "Memo", "memo"], ["pdf", "PDF", "pdf"], ["zip", "Zip", "zip"], ["photo", "Photo", "photo"], ["vector", "Vector", "vector"], ["cad", "CAD", "cad"], ["remote", "Remote", "remote"]];
const SAFE = "<h3>파일은 어디로 가나요?</h3><p>어디로도 보내지 않습니다. 모든 작업이 지금 쓰는 브라우저 안에서 이루어지고, 창을 닫으면 남지 않습니다. 결과는 [저장]한 파일로만 남으니 창을 닫기 전에 꼭 받아 두세요.</p>";
const PAGES = {
  "": { title: "설치 없이 쓰는 웹 프로그램 - 모찌LAB.", desc: "문서 · 표 계산 · 발표 자료 · 메모 · PDF · 압축 · 이미지 편집 · 벡터 디자인 · 도면을 설치 없이 브라우저에서 무료로. 파일은 서버로 올라가지 않아요.", guide: `<h2>한 화면에서 바꿔 쓰는 무료 프로그램</h2>
<p>위쪽 메뉴에서 프로그램 이름을 누르면 바로 바뀝니다. 바꿔도 하던 작업은 그대로 남아 있어서, 문서를 쓰다가 PDF를 합치고 다시 문서로 돌아올 수 있습니다.</p>
<h3>웹과 PC 프로그램은 무엇이 다른가요?</h3><p>웹은 설치할 수 없는 PC나 휴대폰에서 바로 쓰기 좋습니다. PC 프로그램은 아주 큰 파일, 마우스 오른쪽 메뉴, 단축키가 필요할 때 알맞습니다. 둘 다 무료입니다.</p>${SAFE}
<h3>바탕화면에 아이콘을 만들고 싶어요</h3><p>위쪽 [앱 설치]를 누르면 바탕화면이나 시작 메뉴에 모찌LAB. 아이콘이 생기고, 다음부터는 아이콘으로 바로 열 수 있습니다. 설치 파일을 내려받지 않고, 지울 때는 앱 창 오른쪽 위 메뉴에서 제거하면 됩니다. 휴대폰은 홈 화면에 추가됩니다.</p>
<h3>내 PC에 설치된 글꼴을 쓸 수 있나요?</h3><p>PC의 크롬과 엣지에서 [내 글꼴]을 누르고 한 번 허락하면, 설치된 글꼴이 문서 · 표 · 발표 자료 · 이미지 · 벡터 · 도면의 글꼴 메뉴에 나타납니다. 글꼴은 브라우저 안에서만 쓰고 서버로 보내지 않습니다. 다른 브라우저에서는 글꼴 파일을 직접 더할 수 있습니다.</p>
<h3>어떤 브라우저에서 되나요?</h3><p>최신 크롬 · 엣지 · 사파리 · 파이어폭스에서 됩니다. 압축을 폴더에 바로 푸는 기능은 PC의 크롬과 엣지에서 쓸 수 있습니다. MozziPhoto · MozziVector · MozziCAD처럼 세밀한 작업은 화면이 넓은 PC를 권합니다.</p>
<h3>작업하다 창이 닫혔어요</h3><p>MozziMemo는 적는 대로 저장됩니다. MozziCell · MozziSlide · MozziCAD는 작업 내용을 이 브라우저에 잠깐 보관해 두었다가, 다시 열면 이어서 할지 물어봅니다. 그래도 중요한 작업은 자주 저장해 주세요.</p>` },
  docs: { title: "MozziDocs 웹 - 설치 없이 문서 열고 편집", desc: "보고서 · 공문서를 브라우저에서 무료로 열고 고치고 PDF로 저장.", guide: `<h2>MozziDocs 웹 사용법</h2>
<ol><li>[파일 → 열기]를 누르거나 문서를 화면에 끌어다 놓습니다.</li><li>글자 · 표 · 그림을 고칩니다. 글꼴과 크기는 위쪽 서식 막대에서 바꿉니다.</li><li>[파일 → 저장]으로 내 기기에 저장합니다. 인쇄에서 PDF로 저장할 수도 있습니다.</li></ol>
<h3>이럴 때 좋아요</h3><ul><li>받은 공문이나 보고서를 급하게 확인하고 몇 글자만 고칠 때</li><li>프로그램을 설치할 수 없는 PC나 휴대폰에서 문서를 열 때</li></ul>${SAFE}
<h3>모양이 조금 달라 보여요</h3><p>문서에 쓰인 글꼴이 기기에 없으면 비슷한 글꼴로 보여 줍니다. 내 PC에 설치된 글꼴은 위쪽 [내 글꼴]에서 한 번 불러오면 글꼴 목록에 나타납니다. 제출용 문서는 저장한 뒤 한 번 더 확인해 주세요.</p>` },
  cell: { title: "MozziCell 웹 - 설치 없이 쓰는 무료 표 계산", desc: "수식 · 차트 · 필터가 되는 표 계산을 설치 없이 무료로. 가계부 · 견적서 서식도 바로 쓸 수 있고, 파일은 서버로 올라가지 않아요.", guide: `<h2>MozziCell 웹 사용법</h2>
<ol><li>[새 문서]에서 빈 표나 서식을 고르거나, [열기]로 가지고 있는 표 파일을 엽니다.</li><li>칸을 눌러 숫자와 글자를 적습니다. 수식은 <b>=</b> 로 시작합니다.</li><li>[저장]을 누르면 표 파일로 내 기기에 저장됩니다.</li></ol>
<h3>자주 쓰는 수식</h3><ul><li><b>=SUM(B2:B10)</b> — B2부터 B10까지 더하기</li><li><b>=AVERAGE(B2:B10)</b> — 평균 구하기</li><li><b>=IF(C2>=60,"합격","불합격")</b> — 조건에 따라 다른 글자 보여 주기</li><li><b>=SUMIF(A2:A50,"식비",B2:B50)</b> — 「식비」인 줄만 골라 더하기</li></ul>
<h3>다른 프로그램에서 만든 표도 열리나요?</h3><p>널리 쓰이는 표 파일은 대부분 열립니다. 여기서 보이지 않는 내용이 있으면 위쪽에 무엇이 빠지는지 알려 드리니, 중요한 파일은 새 이름으로 저장하고 원본은 그대로 두세요.</p>${SAFE}` },
  slide: { title: "MozziSlide 웹 - 설치 없이 만드는 무료 발표 자료", desc: "글 · 도형 · 표 · 차트로 발표 자료를 만들고 바로 발표. 설치 없이 무료이고 파일은 서버로 올라가지 않아요.", guide: `<h2>MozziSlide 웹 사용법</h2>
<ol><li>[새 문서]에서 빈 발표나 서식을 고릅니다. 가지고 있는 발표 파일은 [열기]로 엽니다.</li><li>글상자 · 도형 · 그림 · 표 · 차트를 넣고 끌어서 자리를 잡습니다. 오른쪽 칸에서 색과 크기를 바꿉니다.</li><li>[발표]를 누르면 전체 화면으로 시작합니다. 방향키나 마우스로 넘기고 Esc로 끝냅니다.</li></ol>
<h3>보기 좋은 발표 자료를 만들려면</h3><ul><li>한 장에는 하나의 이야기만 담습니다.</li><li>색은 두세 가지로 줄이고, 강조할 곳에만 진한 색을 씁니다.</li><li>숫자가 많으면 표보다 차트가 이해하기 쉽습니다.</li></ul>
<h3>발표자 메모</h3><p>화면 아래 칸에 적은 메모는 듣는 사람에게 보이지 않습니다. [발표 → 발표자 화면과 함께]를 고르면 메모와 다음 장을 따로 보면서 발표할 수 있습니다.</p>${SAFE}` },
  memo: { title: "MozziMemo 웹 - 설치 없이 쓰는 무료 메모", desc: "화면에 붙이는 메모를 설치 없이 무료로. 체크 상자 · 사진 · 알림 · 비밀번호 잠금까지 되고, 메모는 서버로 올라가지 않아요.", guide: `<h2>MozziMemo 웹 사용법</h2>
<ol><li>[새 메모]를 누르거나 빈 곳을 두 번 누르면 메모가 생깁니다. 적는 대로 저절로 저장됩니다.</li><li>머리줄을 잡고 끌어 자리를 옮기고, 모서리를 끌어 크기를 바꿉니다. 자석을 켜 두면 화면 끝과 다른 메모에 반듯하게 붙습니다.</li><li>점 세 개를 누르면 색 · 알림 · 잠금 · 크기 맞춤을 고를 수 있습니다. 왼쪽 목록에서는 제목과 내용으로 메모를 찾습니다.</li></ol>
<h3>메모는 어디에 저장되나요?</h3><p>지금 쓰는 기기의 브라우저 안에만 저장하고 서버로 보내지 않습니다. 창을 닫았다 열어도 그대로 있지만, 브라우저의 방문 기록과 사이트 데이터를 지우면 함께 사라집니다. [백업]에서 가끔 파일로 받아 두세요. 하루에 한 번 자동 백업도 남습니다.</p>
<h3>할 일을 정리할 때</h3><ul><li><b>[]</b> 를 적고 한 칸 띄우면 체크 상자가 됩니다. 다 한 일은 눌러서 줄을 긋습니다.</li><li><b>-</b> 를 적고 한 칸 띄우면 글머리표, <b>1.</b> 을 적고 띄우면 번호가 됩니다.</li><li>목록에 「3/5」처럼 끝낸 일의 수가 보여서 남은 일을 바로 알 수 있습니다.</li></ul>
<h3>다른 화면을 보면서 메모를 띄워 두고 싶어요</h3><p>점 세 개에서 [작은 창으로 띄우기]를 누르세요. PC의 크롬과 엣지에서는 다른 프로그램 위에 계속 떠 있는 창으로 열립니다. 다른 브라우저에서는 보통의 작은 창으로 열립니다. PC를 켤 때마다 바탕화면에 메모가 붙어 있게 하려면 <a href="/products/memo"><b>PC 프로그램</b></a>을 설치하세요.</p>
<h3>비밀번호를 잊었어요</h3><p>잠근 메모는 비밀번호로 암호화(AES-256)해서 보관하기 때문에 저희도 열 수 없습니다. 비밀번호를 꼭 따로 적어 두세요.</p>
<h3>알림이 울리지 않아요</h3><p>알림은 이 화면이 열려 있을 때 울립니다. 창을 닫은 동안 지나간 알림은 다시 열 때 보여 드립니다. <a href="/products/memo"><b>PC 프로그램</b></a>은 창을 띄워 두지 않아도 알려 드립니다.</p>
<h3>PC 프로그램의 메모를 여기서도 볼 수 있나요?</h3><p>[백업]에서 받은 파일은 웹과 PC 프로그램이 함께 씁니다. 한쪽에서 받아 다른 쪽에서 가져오면 메모가 그대로 옮겨집니다.</p>` },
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
  photo: { title: "MozziPhoto 웹 - 설치 없이 쓰는 무료 이미지 편집", desc: "레이어 · 보정 · 글자 넣기가 되는 이미지 편집을 설치 없이 무료로. 사진은 서버로 올라가지 않아요.", guide: `<h2>MozziPhoto 웹 사용법</h2>
<ol><li>처음 한 번은 프로그램을 받느라 시간이 조금 걸립니다. 다음부터는 빨리 열립니다.</li><li>[파일] 메뉴에서 사진을 열거나 새 그림을 만듭니다.</li><li>왼쪽 도구로 고치고, 오른쪽 레이어 칸에서 겹친 순서와 투명도를 바꿉니다.</li><li>[파일] 메뉴에서 이미지로 내보내면 내 기기에 저장됩니다.</li></ol>
<h3>레이어가 무엇인가요?</h3><p>투명한 종이를 여러 장 겹친 것과 같습니다. 사진 · 글자 · 장식을 따로 두면 하나를 고쳐도 다른 것은 바뀌지 않습니다.</p>
<h3>큰 사진을 다룬다면</h3><p>웹은 브라우저가 쓸 수 있는 메모리만큼만 다룰 수 있습니다. 아주 큰 사진이나 레이어가 많은 작업은 <a href="/products/photo"><b>PC 프로그램</b></a>이 더 빠르고 안정적입니다.</p>${SAFE}` },
  vector: { title: "MozziVector 웹 - 설치 없이 쓰는 무료 벡터 디자인", desc: "로고 · 아이콘 · 인쇄물을 설치 없이 무료로 디자인. 키워도 흐려지지 않는 벡터 그림이고 파일은 서버로 올라가지 않아요.", guide: `<h2>MozziVector 웹 사용법</h2>
<ol><li>처음 한 번은 프로그램을 받느라 시간이 조금 걸립니다. 다음부터는 빨리 열립니다.</li><li>[파일] 메뉴에서 새 문서를 만들고 도형 · 펜 · 글자 도구로 그립니다.</li><li>고른 도형의 색과 선은 오른쪽 칸에서 바꿉니다.</li><li>[파일] 메뉴에서 저장하거나 이미지로 내보냅니다.</li></ol>
<h3>벡터 그림이 좋은 점</h3><p>점이 아니라 선과 면으로 기억하기 때문에 명함 크기로 그려도 현수막 크기까지 깨끗하게 커집니다. 로고와 라벨, 스티커에 알맞습니다.</p>
<h3>세밀한 작업이라면</h3><p>단축키를 많이 쓰거나 큰 인쇄물을 만든다면 <a href="/products/vector"><b>PC 프로그램</b></a>을 권합니다.</p>${SAFE}` },
  cad: { title: "MozziCAD 웹 - 설치 없이 그리는 무료 도면", desc: "평면도 · 부품 도면을 밀리미터 단위로 정확하게. 치수 · 레이어 · 축척 인쇄까지 설치 없이 무료. 파일은 서버로 올라가지 않아요.", guide: `<h2>MozziCAD 웹 사용법</h2>
<ol><li>[새 도면]에서 빈 도면을 고릅니다. 처음이라면 예제 도면을 열어 보면 이해가 빠릅니다.</li><li>[선]을 누르고 시작할 곳을 누른 다음, 마우스로 방향을 잡고 <b>3000</b> 처럼 길이를 적고 Enter를 누릅니다. 단위는 밀리미터입니다.</li><li>[치수]로 길이를 적어 넣고, [인쇄 · PDF]에서 종이와 축척(1:50 등)을 고릅니다.</li></ol>
<h3>자주 쓰는 명령</h3><p>아래 칸에 글자를 적고 Enter를 눌러도 됩니다. 한글 자판 상태여도 알아듣습니다.</p><ul><li><b>L</b> 선 · <b>C</b> 원 · <b>REC</b> 사각형 · <b>PL</b> 이어진 선</li><li><b>M</b> 이동 · <b>CO</b> 복사 · <b>RO</b> 회전 · <b>O</b> 간격 띄우기</li><li><b>TR</b> 자르기 · <b>EX</b> 연장 · <b>F</b> 모깎기 · <b>H</b> 해칭</li></ul>
<h3>다른 프로그램의 도면도 열리나요?</h3><p>도면 교환용 파일은 열고 저장할 수 있습니다. 특정 프로그램 전용 도면 파일은 바로 열지 못하니, 그 프로그램에서 도면 교환용 파일로 저장한 뒤 열어 주세요. 제출하거나 제작에 쓸 도면은 받는 쪽 프로그램에서 치수를 한 번 더 확인해 주세요.</p>${SAFE}` },
  remote: { title: "MozziRemote 웹 - 휴대폰 · 브라우저로 내 PC 접속", desc: "접속 번호와 비밀번호로 내 PC 화면을 보고 마우스 · 키보드로 조작.", guide: `<h2>MozziRemote 웹 사용법</h2>
<ol><li>조작할 PC에 <a href="/products/remote"><b>MozziRemote를 설치</b></a>하고 켭니다. 설치는 조작할 PC에만 하면 됩니다.</li><li>그 PC 화면에 보이는 접속 번호와 비밀번호를 위 칸에 적습니다.</li><li>연결되면 화면을 보면서 마우스와 키보드로 조작합니다.</li></ol>
<h3>안전하게 쓰려면</h3><ul><li>접속 번호와 비밀번호를 모르는 사람에게 알려 주지 마세요. 은행이나 기관을 사칭해 원격 접속을 요구하는 전화는 사기입니다.</li><li>「접속할 때 내 허락 받기」를 켜 두면 PC에서 허락해야만 연결됩니다.</li></ul>
<h3>화면은 어디를 거치나요?</h3><p>두 기기가 직접 암호화해 주고받습니다. 화면은 저희 서버를 거치지 않습니다.</p>` },
};
const card = (app, img, name, text, tag, href) => `<a href="${href || `/app/${app}/`}"${href ? "" : ` data-app="${app}"`}><img src="/img/apps/${img}.svg" alt=""><b>${name}</b><p>${text}</p><em${href ? ' class="pc"' : ""}>${tag}</em></a>`;
// 바탕화면 설치 · 내 PC 글꼴 단추 (동작은 app/js/extras.js)
const I_INST = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v9m0 0 3.5-3.5M12 13 8.5 9.5M21 11v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2M9 21h6"/></svg>`, I_FONT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18 8.5 5 14 18M5 13.5h7M21 11v7m0-3.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/></svg>`;
const QUICK = `<div class="quick"><button type="button" data-install><i>${I_INST}</i><span><b><span data-home>바탕화면</span>에 앱으로 설치</b><small>주소를 치지 않고 아이콘으로 바로 열어요. 무료예요.</small></span><em>설치하기</em></button><button type="button" data-fonts><i>${I_FONT}</i><span><b>내 PC 글꼴 그대로 쓰기</b><small>설치된 글꼴을 모든 프로그램의 글꼴 메뉴에 불러와요.</small></span><em>불러오기</em></button></div>`;
const HUB = `<h1>설치 없이 바로 쓰세요</h1><p class="lead">프로그램을 고르면 이 화면에서 바로 열려요. 파일은 서버로 올라가지 않아요.</p>${QUICK}<div class="hub">
${card("docs", "hwp", "MozziDocs", "보고서 · 공문서 열고 편집", "웹에서 열기")}
${card("cell", "cell", "MozziCell", "수식 · 차트가 되는 표 계산", "웹에서 열기")}
${card("slide", "slide", "MozziSlide", "발표 자료 만들고 바로 발표", "웹에서 열기")}
${card("memo", "memo", "MozziMemo", "화면에 붙이는 메모", "웹에서 열기")}
${card("pdf", "pdf", "MozziPDF", "합치기 · 나누기 · 변환 · 용량 줄이기", "웹에서 열기")}
${card("zip", "zip", "MozziZip", "압축하기 · 풀기 · 암호 압축", "웹에서 열기")}
${card("photo", "photo", "MozziPhoto", "레이어로 작업하는 이미지 편집", "웹에서 열기")}
${card("vector", "vector", "MozziVector", "로고 · 인쇄물을 위한 벡터 디자인", "웹에서 열기")}
${card("cad", "cad", "MozziCAD", "평면도 · 부품 도면 그리기", "웹에서 열기")}
${card("remote", "remote", "MozziRemote", "휴대폰 · 브라우저로 내 PC 접속", "웹에서 접속")}
${card("", "capture", "MozziCapture", "화면 캡처 · 스크롤 캡처 · 편집", "PC에 무료 설치", "/products/capture")}
<a class="morepc" href="/#products"><b>PC 프로그램 보기</b><p>큰 파일을 자주 다룬다면 PC에 설치해서 쓰는 쪽이 빨라요.</p><em class="pc">모두 무료</em></a></div>`;

// 옆 광고 크기 (구글 안내대로 화면 파일 안에 둔다). page: 첫 화면 · PDF · Zip 옆, app: 편집기 옆. 폭 기준은 app.css 의 .stage 와 같아야 한다
const AD_CSS = `.ad-page,.ad-app{display:inline-block;width:300px;height:250px}
@media(min-width:760px){.ad-page,.ad-app{width:728px;height:90px}}
@media(min-width:1180px){.ad-page{width:300px;height:250px}}
@media(min-width:1180px) and (min-height:720px){.ad-page{width:300px;height:600px}}
@media(min-width:1440px){.ad-app{width:160px;height:600px}}
@media(min-width:1640px){.ad-app{width:300px;height:600px}}`;
// 사용법 글을 둘로 나눠 두 번째 소제목 앞에 광고 자리를 둔다
const split = (g) => { const a = g.indexOf("<h3>"), b = g.indexOf("<h3>", a + 1); return [g.slice(0, b), g.slice(b)]; };

for (const [k, p] of Object.entries(PAGES)) {
  const [g1, g2] = split(p.guide);
  const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${p.title}</title>
<meta name="description" content="${p.desc}">
<link rel="canonical" href="${SITE}/app/${k ? k + "/" : ""}">
<link rel="icon" type="image/svg+xml" href="/img/favicon.svg">
<link rel="manifest" href="/app/manifest.webmanifest">
<meta name="theme-color" content="#ffffff">
<link rel="apple-touch-icon" href="/app/icons/app-192.png">
<meta name="apple-mobile-web-app-title" content="모찌LAB.">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css">
<link rel="stylesheet" href="/app/app.css">
<link rel="stylesheet" href="/css/mochi.css">
<style>${AD_CSS}</style>
</head>
<body>
<header class="bar"><a class="brand" href="/app/" data-app="home" aria-label="모찌LAB. 첫 화면">${mochiSvg("", "mh")}<span>모찌LAB.</span></a>
<nav class="tabs" aria-label="프로그램">${TABS.map(([t, n, i]) => `<a href="/app/${t}/" data-app="${t}"${t === k ? ' aria-current="page"' : ""}><img src="/img/apps/${i}.svg" alt=""><span><i>Mozzi</i>${n}</span></a>`).join("")}</nav>
<button class="mini" type="button" data-fonts title="내 PC 글꼴 쓰기" aria-label="내 PC 글꼴 쓰기">${I_FONT}<span>내 글꼴</span></button><button class="mini main" type="button" data-install title="바탕화면에 앱으로 설치" aria-label="바탕화면에 앱으로 설치">${I_INST}<span>앱 설치</span></button>
<a class="acc" id="acc" href="/login">로그인</a></header>
<div class="stage"><main class="work" id="work"><section id="pane-home"${k ? " hidden" : ""}>${HUB}</section><noscript>이 화면을 쓰려면 브라우저의 자바스크립트를 켜 주세요.</noscript></main>
<aside class="rail" aria-label="광고"><div class="ad" id="ad-page"></div><div class="ad" id="ad-app"></div></aside></div>
<section class="guide"><div id="guide">${g1}</div><div class="ad" id="ad-text"></div><div id="guide2">${g2}</div></section>
<footer class="foot"><a href="/">모찌LAB. 홈</a><a href="/#products">PC 프로그램</a><a href="/terms">이용약관</a><a href="/privacy">개인정보처리방침</a><a href="/app/vendor/">오픈소스 라이선스</a></footer>
<script type="module" src="/app/js/shell.js"></script>
</body>
</html>
`;
  mkdirSync(join(OUT, k), { recursive: true });
  writeFileSync(join(OUT, k, "index.html"), html);
}
console.log("통합 웹 화면", Object.keys(PAGES).length, "개 만들기 완료");
