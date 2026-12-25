// 제품 상세 페이지(자세히)에 보이는 화면 캡처 · 설명
// 화면 캡처 파일은 web/public/img/shots/ 에 있다 (제품 화면을 실제로 띄워서 찍은 것)

export type Shot = { src: string; title: string; desc: string };
export type Feature = { icon: string; title: string; desc: string };
export type ProductInfo = {
  headline: string;
  intro: string;
  shots: Shot[];
  features: Feature[];
  steps: { title: string; desc: string }[];
  formats: string[];
  tag?: string;      // 제목 위 작은 표시. 다른 회사 제품 이름 · 파일 형식 이름은 쓰지 않는다 (CLAUDE.md)
};

export const PRODUCT_INFO: Record<string, ProductInfo> = {
  capture: {
    headline: "클릭 한 번으로 끝내는 화면 캡처 · 편집",
    intro: "원하는 부분을 찍고, 결과창에서 바로 표시·글자·모자이크까지. 보고서나 업무 메신저에 붙이기 좋은 캡처를 가장 빠르게 만들어요.",
    tag: "보고서 · 업무 메신저용 캡처",
    shots: [
      { src: "/img/shots/capture-editor.png", title: "결과창에서 바로 편집", desc: "캡처하자마자 도형 · 화살표 · 글자 · 형광펜 · 모자이크로 표시하고, 오른쪽 '최근 캡처 목록'에서 다시 열 수 있어요." },
      { src: "/img/shots/capture-launcher.png", title: "작은 실행창", desc: "직접지정 · 창 · 단위영역 · 전체화면 · 스크롤 · 크기지정, 6가지 캡처를 한 줄에서 골라요. 숫자키 1~6 으로도 돼요." },
      { src: "/img/shots/capture-settings.png", title: "꼼꼼한 환경설정", desc: "자동 저장 · 자동 복사 · 단축키 · 저장 폴더 · 파일 이름 규칙까지 내 방식대로 맞출 수 있어요." },
    ],
    features: [
      { icon: "🖱️", title: "6가지 캡처", desc: "직접지정, 창, 단위영역, 전체화면, 스크롤(긴 웹페이지), 크기지정(같은 위치 반복)" },
      { icon: "✏️", title: "바로 편집", desc: "사각형 · 원 · 화살표 · 펜 · 형광펜 · 글자 · 모자이크 · 자르기" },
      { icon: "⌨️", title: "단축키", desc: "캡처 방식마다 원하는 단축키를 지정 (Print Screen 등)" },
      { icon: "📋", title: "자동 복사 · 저장", desc: "찍자마자 클립보드에 복사되고, 정한 폴더에 자동 저장" },
      { icon: "🗂️", title: "최근 캡처 100장", desc: "지난 캡처를 목록에서 다시 열어 편집 · 저장 · 인쇄" },
      { icon: "🔔", title: "트레이에서 대기", desc: "작업 표시줄 아이콘을 누르면 언제든 바로 캡처" },
    ],
    steps: [
      { title: "설치하고 실행", desc: "설치가 끝나면 화면 위쪽에 작은 '실행창'이 떠요. 작업 표시줄 오른쪽에 모찌 아이콘도 생겨요." },
      { title: "캡처 방식 고르기", desc: "실행창에서 '직접지정'을 누르고 원하는 부분을 드래그하세요. 단축키로도 바로 찍을 수 있어요." },
      { title: "표시하고 저장", desc: "결과창에서 화살표 · 글자를 넣고 [저장] 또는 [복사]. 메신저에 Ctrl+V 로 붙여 넣으면 끝!" },
    ],
    formats: ["PNG", "JPG", "BMP", "GIF", "인쇄"],
  },
  pdf: {
    headline: "PDF 합치기 · 나누기 · 변환을 한 곳에서",
    intro: "여러 PDF를 하나로 합치거나 필요한 쪽만 뽑고, 사진을 PDF로 바꾸고, 메일로 보내기 좋게 용량까지 줄여요. 인터넷에 올리지 않고 내 PC에서 처리해서 안전해요.",
    tag: "내 PC에서 안전하게 처리",
    shots: [
      { src: "/img/shots/pdf-home.png", title: "한눈에 보이는 도구", desc: "합치기 · 나누기 · 페이지 편집 · 이미지↔PDF · 용량 줄이기 · 암호를 카드로 골라요." },
      { src: "/img/shots/pdf-merge.png", title: "끌어다 놓고 합치기", desc: "PDF 파일을 끌어다 놓고 순서만 정하면 한 파일로 합쳐져요." },
      { src: "/img/shots/pdf-pages.png", title: "쪽 단위 편집", desc: "미리보기를 보면서 쪽을 회전 · 삭제하고 끌어서 순서를 바꿔요." },
    ],
    features: [
      { icon: "📚", title: "합치기", desc: "여러 PDF를 원하는 순서로 하나의 파일로" },
      { icon: "✂️", title: "나누기", desc: "한 쪽씩, N쪽마다, 원하는 범위(1-3, 5)만 골라서" },
      { icon: "🔄", title: "페이지 편집", desc: "회전 · 삭제 · 순서 바꾸기를 미리보기로" },
      { icon: "🖼️", title: "이미지 ↔ PDF", desc: "사진 · 스캔 이미지를 PDF로, PDF를 PNG · JPG로" },
      { icon: "🪶", title: "용량 줄이기", desc: "스캔 PDF 22MB → 1MB 처럼 메일 첨부하기 좋게" },
      { icon: "🔒", title: "암호", desc: "AES-256 암호 걸기 · 풀기" },
    ],
    steps: [
      { title: "도구 고르기", desc: "첫 화면에서 하고 싶은 일(예: 합치기)을 누르세요." },
      { title: "파일 넣기", desc: "PDF 파일을 창에 끌어다 놓거나 [파일 추가]를 누르세요. PDF 파일에서 오른쪽 클릭 → 'MozziPDF로 열기'도 돼요." },
      { title: "실행", desc: "아래 분홍 버튼을 누르면 끝. 다 되면 오른쪽 아래에 알림이 떠요." },
    ],
    formats: ["PDF", "PNG", "JPG", "BMP", "GIF", "WEBP", "TIFF"],
  },
  zip: {
    headline: "암호 압축까지 되는 무료 압축 프로그램",
    intro: "파일에서 오른쪽 클릭 한 번으로 압축하고 풀어요. 다른 PC에서 만든 ZIP의 한글 이름이 깨져 있으면 자동으로 고쳐 줘요.",
    tag: "오른쪽 클릭으로 바로 압축 · 풀기",
    shots: [
      { src: "/img/shots/zip-home.png", title: "간단한 첫 화면", desc: "압축하기 · 압축 파일 열기 · 바로 풀기, 세 가지만 기억하면 돼요." },
      { src: "/img/shots/zip-view.png", title: "압축 파일 안 미리 보기", desc: "풀기 전에 안에 든 파일과 폴더를 보고, 필요한 것만 골라 풀 수 있어요." },
      { src: "/img/shots/zip-compress.png", title: "압축하기", desc: "파일 · 폴더를 끌어다 놓고 형식(ZIP · 7Z) · 압축 정도 · 암호를 정해요." },
    ],
    features: [
      { icon: "🗜️", title: "압축", desc: "ZIP · 7Z, 압축 정도 선택" },
      { icon: "📂", title: "풀기", desc: "ZIP · 7Z · TAR(.tar.gz 등)" },
      { icon: "🔐", title: "암호", desc: "AES-256 암호, 7Z 는 파일 이름까지 숨김" },
      { icon: "🇰🇷", title: "한글 깨짐 복구", desc: "윈도우 ZIP 의 깨진 한글 파일 이름을 자동으로 바로잡아요" },
      { icon: "🖱️", title: "오른쪽 클릭 메뉴", desc: "'여기에 풀기' · '압축하기'를 탐색기에서 바로" },
      { icon: "🛡️", title: "안전하게", desc: "압축 파일 밖으로 파일을 쓰는 위험한 경로를 막아요" },
    ],
    steps: [
      { title: "압축하려면", desc: "파일이나 폴더에서 오른쪽 클릭 → 'MozziZip으로 압축하기'." },
      { title: "풀려면", desc: "ZIP · 7Z 파일에서 오른쪽 클릭 → 'MozziZip으로 여기에 풀기'." },
      { title: "골라서 풀려면", desc: "압축 파일을 두 번 눌러 열고, 필요한 파일만 골라 [고른 것만 풀기]." },
    ],
    formats: ["ZIP", "7Z", "TAR", "TAR.GZ", "TAR.BZ2", "TAR.XZ"],
  },
  memo: {
    headline: "바탕화면에 붙여 두는 메모, MozziMemo",
    intro: "할 일과 전화 온 곳, 회의 내용을 화면에 붙여 두고 일하세요. PC를 켜면 메모가 그 자리에 다시 나타나고, 체크 상자 · 사진 · 알림 · 비밀번호 잠금까지 모두 무료예요.",
    tag: "할 일 · 전화 메모 · 회의 정리",
    shots: [
      { src: "/img/shots/memo-desktop.png", title: "화면에 붙는 메모", desc: "메모마다 색과 크기를 다르게 해서 원하는 자리에 두세요. 옮기면 옆 메모와 화면 끝에 자석처럼 가지런히 붙어요." },
      { src: "/img/shots/memo-list.png", title: "한곳에서 찾는 메모 목록", desc: "제목과 내용으로 찾고, 눈 모양 단추로 보이거나 숨겨요. 버린 메모는 30일 동안 휴지통에 남아요." },
      { src: "/img/shots/memo-more.png", title: "점 세 개에 모아 둔 기능", desc: "16가지 색, 진하기, 접기, 알림, 비밀번호 잠금을 한 번에 골라요." },
    ],
    features: [
      { icon: "✅", title: "체크 상자 · 글머리표", desc: "[] 뒤에 띄어쓰기만 하면 할 일 목록이 돼요. 굵게 · 색 · 크기도 바꿔요" },
      { icon: "🖼️", title: "사진", desc: "끌어다 놓거나 붙여 넣고, 모서리를 끌어 크기를 맞춰요" },
      { icon: "🔔", title: "알림", desc: "한 번만, 매일, 매주, 매달. 숨겨 둔 메모도 시간이 되면 나와요" },
      { icon: "🔒", title: "비밀번호 잠금", desc: "잠근 메모는 비밀번호로 암호화해서 보관하고, 쓰지 않으면 저절로 다시 잠가요" },
      { icon: "⌨️", title: "어디서나 단축키", desc: "다른 프로그램을 쓰는 중에도 새 메모, 모두 앞으로, 모두 숨기기. 키는 바꿀 수 있어요" },
      { icon: "🗄️", title: "백업 · 여러 PC", desc: "하루 한 번 저절로 백업해요. 클라우드 폴더를 고르면 여러 PC의 메모가 같아져요" },
    ],
    steps: [
      { title: "설치하고 켜기", desc: "설치하면 안내 메모가 화면에 나타나고, 작업 표시줄 오른쪽에 메모 아이콘이 생겨요." },
      { title: "새 메모", desc: "Ctrl+Alt+N을 누르거나 메모의 + 단추를 누르고 바로 적으세요. 저장은 저절로 돼요." },
      { title: "정리하기", desc: "머리줄을 두 번 누르면 접히고, 목록의 [정리]를 누르면 바둑판처럼 가지런해져요." },
    ],
    formats: ["웹 메모와 백업 파일 공용", "글 파일로 저장", "사진 PNG · JPG · GIF · WEBP"],
  },
  photo: {
    headline: "레이어로 다루는 전문가급 이미지 편집, MozziPhoto",
    intro: "상품 사진 · 배너 · 썸네일을 레이어로 나눠 작업해요. 마스크 · 색 보정 · 문자 · 필터까지 갖춘 이미지 편집기를 무료로 쓸 수 있고, 레이어를 살린 채 저장해 언제든 다시 고쳐요.",
    tag: "상품 사진 · 배너 · 썸네일",
    shots: [
      { src: "/img/shots/photo-editor.png", title: "한눈에 보이는 작업 화면", desc: "왼쪽에 도구, 위쪽에 옵션, 오른쪽에 색상 · 속성 · 레이어. 필요한 기능이 늘 같은 자리에 있어요." },
      { src: "/img/shots/photo-menu.png", title: "필터 · 조정 메뉴", desc: "흐림 · 선명하게 · 왜곡 · 노이즈 같은 필터와 레벨 · 곡선 · 색조/채도 같은 보정을 메뉴에서 바로 골라요." },
      { src: "/img/shots/photo-start.png", title: "시작 화면", desc: "새 문서 · 열기 · 최근 파일. 사진 파일을 끌어다 놓아도 열려요." },
    ],
    features: [
      { icon: "🧱", title: "레이어 · 마스크", desc: "레이어 그룹, 레이어 마스크, 조정 레이어, 혼합 모드" },
      { icon: "✨", title: "레이어 스타일", desc: "그림자 · 획 · 외부 광선 · 경사와 엠보스 등" },
      { icon: "🪄", title: "선택 도구", desc: "사각형 · 올가미 · 빠른 선택 · 마술봉 · 색상 범위" },
      { icon: "🖌️", title: "브러시 · 복구", desc: "브러시 사전 설정, 복제 도장, 복구 브러시, 지우개" },
      { icon: "🔤", title: "문자 · 펜", desc: "나중에 다시 고칠 수 있는 문자 레이어, 펜 도구로 패스" },
      { icon: "📁", title: "레이어 그대로 저장", desc: "레이어가 살아 있는 작업 파일을 열고 저장해 나중에 다시 편집" },
      { icon: "⌨️", title: "빠른 단축키", desc: "이동 V · 선택 M · 브러시 B · 레이어 복제 Ctrl+J · 변형 Ctrl+T" },
      { icon: "💻", title: "내 PC 에서", desc: "인터넷 없이도 동작, 파일이 밖으로 나가지 않아요" },
    ],
    steps: [
      { title: "파일 열기", desc: "사진 파일(JPG · PNG 등)에서 오른쪽 클릭 → 'MozziPhoto로 편집', 또는 [파일 → 열기]." },
      { title: "편집", desc: "레이어를 만들고 도구로 편집하세요. 원본은 그대로 두고 위에 덧입히는 방식이라 언제든 되돌릴 수 있어요." },
      { title: "저장 · 내보내기", desc: "작업 파일로 저장하면 레이어가 그대로 남고, [파일 → 내보내기]로 PNG · JPG 를 만들어요." },
    ],
    formats: ["PNG", "JPG", "WEBP", "TIFF", "GIF", "BMP", "TGA", "ICO", "레이어 작업 파일"],
  },
  hwp: {
    headline: "보고서 · 공문서를 무료로 편집, MozziDocs",
    intro: "유료 프로그램이 없어도 받은 문서를 열고, 고치고, 저장해요. 표 · 그림 · 수식 · 머리말/꼬리말까지 원본에 가깝게 보여 주고, PDF 로도 저장할 수 있어요.",
    tag: "보고서 · 공문서 · 시험지",
    shots: [
      { src: "/img/shots/hwp-editor.png", title: "바로 익숙해지는 편집 화면", desc: "메뉴 · 도구 막대 · 서식 막대 · 눈금자를 갖춘 화면에서 글자와 문단을 바로 고쳐요." },
      { src: "/img/shots/hwp-table.png", title: "공문서 · 보고서도 그대로", desc: "보고서 · 공문 같은 문서를 표 · 글꼴 · 그림 · 테두리까지 원본에 가깝게 보여 주고 고칠 수 있어요." },
      { src: "/img/shots/hwp-menu.png", title: "찾기 쉬운 메뉴", desc: "파일 · 편집 · 보기 · 입력 · 서식 · 쪽 · 표로 나뉜 메뉴와 단축키(Alt+Enter 줄 추가 등)로 빠르게 작업해요." },
    ],
    features: [
      { icon: "📄", title: "받은 문서 바로 열기", desc: "관공서 · 학교 · 회사에서 주고받는 국내 문서 파일을 변환 없이" },
      { icon: "✍️", title: "편집 · 저장", desc: "글자 · 문단 서식을 고치고 받은 형식 그대로 저장" },
      { icon: "📊", title: "표 · 그림 · 차트", desc: "표 나누기 · 셀 편집, 그림 · 차트 · 수식 표시" },
      { icon: "📑", title: "쪽 설정", desc: "다단 · 머리말/꼬리말 · 바탕쪽 · 각주 · 쪽 번호" },
      { icon: "🔍", title: "찾기 · 바꾸기", desc: "찾기, 찾아 바꾸기, 찾아가기(쪽 이동)" },
      { icon: "🖨️", title: "PDF · 인쇄", desc: "PDF 로 저장 · 인쇄, 웹 문서(HTML)로 내보내기" },
      { icon: "🆚", title: "문서 비교", desc: "두 문서의 다른 부분을 한눈에" },
      { icon: "🖱️", title: "두 번 눌러 열기", desc: "다른 문서 프로그램이 없는 PC 에서는 문서를 두 번 누르면 바로 열려요" },
    ],
    steps: [
      { title: "문서 열기", desc: "문서 파일에서 오른쪽 클릭 → 'MozziDocs로 열기', 또는 [파일 → 열기]." },
      { title: "고치기", desc: "글자를 눌러 고치고, 위쪽 서식 막대에서 글꼴 · 크기 · 정렬을 바꿔요." },
      { title: "저장", desc: "[파일 → 저장] 또는 Ctrl+S. 받은 형식 그대로, 또는 PDF 로 저장할 수 있어요." },
    ],
    formats: ["국내 문서 파일", "PDF 저장", "HTML 내보내기"],
  },
  remote: {
    headline: "휴대폰으로 내 PC를 원격 조작, MozziRemote",
    intro: "회사 · 집 PC에 MozziRemote를 켜 두면, 휴대폰이나 다른 PC 의 브라우저에서 접속 번호와 비밀번호만으로 그 PC 화면을 보고 마우스 · 키보드로 조작해요. 접속하는 쪽은 설치가 필요 없어요.",
    tag: "접속하는 쪽은 설치 없이",
    shots: [
      { src: "/img/shots/remote-host.png", title: "번호와 비밀번호만 알려 주면 끝", desc: "PC에 MozziRemote를 켜면 9자리 접속 번호와 6자리 비밀번호가 보여요. 비밀번호는 연결이 끝나면 자동으로 바뀌어요." },
      { src: "/img/shots/remote-phone.png", title: "휴대폰에서 PC 조작", desc: "탭하면 클릭, 길게 누르면 오른쪽 클릭, 두 손가락으로 확대 · 스크롤. 키보드 버튼으로 한글도 바로 입력해요." },
      { src: "/img/shots/remote-ask.png", title: "내가 허락해야 연결", desc: "비밀번호가 맞아도 PC에서 [허락]을 눌러야 연결돼요. 연결 중에는 화면 위에 '원격 연결 중 · 끊기' 표시가 항상 보여요." },
    ],
    features: [
      { icon: "📱", title: "휴대폰 · PC 어디서나", desc: "아이폰 · 안드로이드 · 맥 · 윈도우 브라우저에서 바로 접속 (설치 필요 없음)" },
      { icon: "🔐", title: "직접 암호화 연결", desc: "화면과 입력은 기기끼리 직접 암호화(WebRTC)해서 주고받아요" },
      { icon: "✋", title: "허락 받고 연결", desc: "PC 앞 사람이 [허락]해야 연결, 언제든 [끊기]" },
      { icon: "🔑", title: "1회용 비밀번호", desc: "연결이 끝나면 비밀번호가 자동으로 바뀌어요" },
      { icon: "🖱️", title: "마우스 · 키보드", desc: "클릭 · 드래그 · 휠 · 단축키, 한/영 전환까지" },
      { icon: "👆", title: "휴대폰 터치", desc: "직접 터치 / 터치패드 두 가지 방식, 확대해서 정밀하게" },
      { icon: "⚡", title: "선명 · 빠름 화질", desc: "글자가 잘 보이게, 또는 움직임이 부드럽게" },
      { icon: "💻", title: "PC → PC", desc: "MozziRemote 창의 [다른 PC에 접속하기]로 PC끼리도" },
    ],
    steps: [
      { title: "PC에 설치하고 켜기", desc: "조작할 PC에 MozziRemote를 설치해 켜면 접속 번호와 비밀번호가 보여요." },
      { title: "휴대폰에서 접속", desc: "휴대폰 브라우저로 mozzilab.labelpos.com/remote 에 들어가 번호와 비밀번호를 넣어요." },
      { title: "PC에서 허락", desc: "PC에 뜬 창에서 [허락]을 누르면 휴대폰에 PC 화면이 나와요." },
    ],
    formats: ["Windows 10 · 11 (조작할 PC)", "아이폰 · 안드로이드", "Windows · Mac 브라우저"],
  },
  vector: {
    headline: "확대해도 선명한 벡터 디자인, MozziVector",
    intro: "로고 · 아이콘 · 포스터 · 명함을 아무리 키워도 깨지지 않는 선으로 그려요. 펜 · 도형 · 문자 도구를 무료로 쓰고, 인쇄용 PDF 와 웹용 SVG 로 저장해요.",
    tag: "로고 · 명함 · 인쇄물",
    shots: [
      { src: "/img/shots/vector-editor.png", title: "정돈된 작업 화면", desc: "왼쪽에 그리기 도구, 오른쪽에 속성 · 레이어 · 라이브러리. 고른 개체의 색과 크기를 바로 바꿔요." },
      { src: "/img/shots/vector-menu.png", title: "개체 · 효과 메뉴", desc: "도형 합치기 · 빼기, 정렬, 변형, 패턴, 효과를 메뉴에서 골라 써요." },
      { src: "/img/shots/vector-start.png", title: "시작 화면", desc: "레터 · A4 · 웹 · 휴대폰 · 엽서 · SNS 크기로 바로 새 문서를 만들어요." },
    ],
    features: [
      { icon: "🖋️", title: "펜 · 곡선", desc: "펜 · 곡률 · 연필 · 브러시 도구, 기준점 편집" },
      { icon: "🔷", title: "도형", desc: "사각형 · 원 · 다각형 · 별 · 선, 모서리 둥글리기" },
      { icon: "🧩", title: "도형 합치기", desc: "합치기 · 빼기 · 교차 · 나누기" },
      { icon: "🔤", title: "문자", desc: "글상자 · 패스 위의 문자 · 윤곽선 만들기" },
      { icon: "🎨", title: "색 · 그레이디언트", desc: "견본 · 그레이디언트 · 패턴 · 투명도" },
      { icon: "📐", title: "대지 · 정렬", desc: "여러 대지, 안내선, 격자, 정렬 · 분포" },
      { icon: "📁", title: "파일 호환", desc: "SVG · PDF · EPS 열기, SVG · PDF 저장" },
      { icon: "⌨️", title: "빠른 단축키", desc: "선택 V · 펜 P · 사각형 M · 원 L · 묶기 Ctrl+G" },
    ],
    steps: [
      { title: "새 문서", desc: "시작 화면에서 크기(A4 · 웹 · 명함 등)를 고르세요. SVG 파일에서 오른쪽 클릭 → 'MozziVector로 열기'도 돼요." },
      { title: "그리기", desc: "도형 · 펜 · 문자 도구로 그리고, 오른쪽 속성 패널에서 색과 선을 바꿔요." },
      { title: "저장 · 내보내기", desc: "작업 파일로 저장하고, SVG · PDF · PNG 로 내보내 인쇄소 · 웹에 써요." },
    ],
    formats: ["SVG", "PDF", "EPS", "PNG", "JPG"],
  },
};
