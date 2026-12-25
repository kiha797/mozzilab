# 모찌LAB. 저장소 작업 규칙

## 대화
- 사용자는 개발자가 아닌 PM(동원약품 전략기획실)이다. **모든 설명은 한국어로**, 초보자도 따라 할 수 있게 하나하나 자세히 쓴다.
- 브랜드명은 **모찌LAB.** (영문 MozziLab). 화면 · 문서에 '모찌랩'이라고 쓰지 않는다.

## 업데이트는 무조건 자동 배포
- 프로그램 코드(`mochi_*/`, `shared/`, `artcraft_kit/`)를 고치면 **반드시 커밋하고 main 에 푸시**한다.
  푸시하면 `.github/workflows/release.yml` 이 버전 끝자리를 자동으로 +1 해서 **바뀐 프로그램의 설치파일만** 만들어 Releases 에 올린다
  (고르는 규칙: `.github/plan.py`. 전부 만들려면 Actions 에서 직접 실행).
  안 바뀐 프로그램은 직전 파일을 예전 이름(`Mochi…`)으로만 이어 넣는다(1.3.10 이하 PC 용). 홈페이지는 새 이름(`Mozzi…`)만 보고 새 버전을 판단한다 — 이 구분을 깨면 업데이트가 되풀이된다.
- 설치된 프로그램은 켤 때 · 로그인할 때 · 3시간마다 새 버전을 확인해서 **묻지 않고** 받아 설치한다
  (작업 중이거나 저장 안 된 문서가 있으면 끝날 때까지 기다림). 관련 코드: `shared/updater.py`, `artcraft_kit/mozzi.rs`.
- 배포가 끝나면 빌드 결과(성공/실패)를 확인해서 사용자에게 한국어로 알린다. 홈페이지 버전 표시는 `web/src/db.ts` 의 `syncVersions` 가 자동으로 맞춘다.
- 홈페이지(`web/`)만 바꾼 경우는 Cloudflare 가 자동 배포하고 설치파일은 새로 만들지 않는다.

## 구성
- `mochi_capture`, `mochi_pdf`, `mochi_zip`, `mochi_memo`: 파이썬(PySide6) 프로그램, 공통 코드는 `shared/`
- `mochi_photo`, `mochi_vector`: 오픈소스 PhotoCraft · VectorCraft(MIT/Apache-2.0)를 `artcraft_kit/apply.py` 로 바꿔서 Rust 로 빌드.
  화면에는 원본 이름 · 출처를 표시하지 않는다(사용자 요청). 단, 라이선스 파일은 설치 폴더 `licenses` 에 꼭 넣는다(라이선스 의무).
- `mochi_remote`: MozziRemote (원격 접속). 조작할 PC 에 설치하는 Tauri 앱(화면 캡처 · 입력은 Rust, 연결은 `ui/host.js` WebRTC).
  접속하는 쪽은 홈페이지 `web/public/remote/` (PC 브라우저 · 휴대폰), 소개(신호) 서버는 `web/src/remote.ts` (Durable Object).
  빌드 전 `python mochi_remote/prepare.py <버전>` 이 로그인 · 광고 · 업데이트 코드(`src/mozzi.rs`)를 만든다.
- MozziMemo(화면에 붙이는 메모, 2026-12-25)는 웹(`web/public/memo/`, 통합 웹 `/app/memo/`)과 PC(`mochi_memo/`)가 따로 있고 **자료 형식이 같다**.
  - `memo/model.js` 와 `mochi_memo/model.py` 는 같은 계산이다(잠금 · 백업 `.mozzimemo` · 배치 · 되풀이 알림). 한쪽을 고치면 다른 쪽도 고친다.
  - 메모 내용은 서버로 보내지 않는다. 웹은 브라우저 저장소, PC 는 `%APPDATA%\MochiMemo` 에 윈도우 자료 보호 기능으로 암호화해서 둔다. 잠근 메모는 비밀번호로 한 번 더 암호화하고 비밀번호는 저장하지 않는다.
  - PC 쪽 화면 점검: `python mochi_memo/main.py --selftest <폴더>` 가 기능을 확인하고 화면 그림을 남긴다. 「포스트잇」은 다른 회사 상표라 쓰지 않는다.
- `web/`: 홈페이지 (Cloudflare Workers + D1 `mozzilab-db`)
- 커밋 작성자: Claude <noreply@anthropic.com>

## 제품 이름 (2026-12-25 대표님 결정: 해외에서도 쓰기 좋게 영문)
- 화면에 보이는 이름: MozziCapture, MozziPDF, MozziZip, MozziPhoto, MozziVector, MozziDocs, MozziRemote, MozziMemo. 회사 이름은 모찌LAB. 그대로.
- 웹에만 있는 프로그램(설치파일 · DB 제품 없음): MozziCell(표 계산), MozziSlide(발표 자료), MozziCAD(도면). 홈페이지 소개는 `web/src/views/pages.tsx` 의 `WEB_ONLY`.
- **속 이름은 바꾸지 않는다**: 폴더 `mochi_*`, 실행 파일 · APP_ID `Mochi…`, 설정 폴더, 레지스트리, 제품 코드(DB slug) `hwp`.
  바꾸면 설치된 PC 의 자동 업데이트와 설정이 끊긴다.
- 릴리스에는 같은 설치파일을 두 이름으로 올린다: `Mozzi…_Setup.exe`(받는 사람용), `Mochi…_Setup.exe`(예전 버전의 자동 업데이트용). 둘 다 필요하다.
- MozziDocs 웹 주소는 `/docs/`, 소개는 `/products/docs`. 옛 주소(`/hwp/`, `/products/hwp`)는 새 주소로 넘어간다.
- 예전 이름으로 저장된 것(`사진\모찌캡처`, 벡터의 색상 설정 · 템플릿 폴더)은 계속 읽는다. 이 처리를 지우지 않는다.

## 통합 웹 `/app/` (2026-12-25)
- 한 화면에서 위쪽 메뉴로 Docs · Cell · Slide · Memo · PDF · Zip · Photo · Vector · CAD · Remote 10개를 바꿔 쓰는 웹. 모두 고정 파일(`web/public/app/`)이고 파일 처리는 이용자 브라우저 안에서만 한다.
- **로그인하지 않은 방문자는 서버(Worker · D1)를 한 번도 부르지 않게 유지한다**(무료 한도 보호). 로그인 여부는 홈페이지가 남기는 localStorage `mz_in` 표시가 있을 때만 `/docs-me` 로 묻는다.
- 화면 글 · 메뉴는 `web/scripts/make-app.mjs` 에서 고치고 `node web/scripts/make-app.mjs` 로 다시 만든다(`index.html` 을 직접 고치지 않는다). 동작은 `app/js/`(shell 틀, pdf-*, zip-*, ui 공통).
- MozziCell(`web/public/cell/`) · MozziSlide(`slide/`) · MozziCAD(`cad/`)는 `/app/` 안에 iframe 으로 들어간다. 같이 쓰는 부품은 `app/office.css`, `app/js/office.js`(열기 · 저장 · 인쇄 · 임시 저장), `chart.js`, `pkg.js`.
  - 셀의 표 엔진 `cell/engine.js` · `engine.css` 는 `web/cell-src/package.json` 대로 다른 폴더에 `npm install` 한 뒤 `node web/cell-src/build.mjs <그 폴더>` 로 만든다(직접 고치지 않는다). 쓰인 공개 소프트웨어는 `cell/LICENSES.txt`.
  - 슬라이드 · CAD 는 직접 만든 코드다. CAD 는 도형 자료를 고치지 않고 항상 새로 만든다(되돌리기가 상태 묶음이라서). 치수는 밀리미터.
  - CAD 는 도면 교환 파일만 열고 저장한다. 전용 형식은 못 열고 안내 글을 보여 준다.
- MozziPhoto · MozziVector 웹은 `web/craft/`(바꾸는 규칙)를 고치면 `web-craft.yml` 이 10~20분 동안 만들어 릴리스 `web-craft-N` 에 올리고, 홈페이지를 배포할 때 받아 온다(`web/public/photo` · `vector` 는 저장소에 없음). 설치파일 빌드와는 따로 돈다.
- 내 PC 글꼴: 공용 부품은 `app/js/fonts.js` 하나(화면마다 따로 만들지 않는다). 널리 쓰는 글꼴은 허락 없이 저절로 찾아 메뉴에 넣는다(`font-names.js` 의 이름을 그려 보고 알아냄, `mz_fonts_seen`). 전체 목록은 PC 크롬 · 엣지에서 이용자가 한 번 허락하면 이름 목록을 localStorage `mz_fonts` 에 적어 두고, 글꼴 파일은 서버로 보내지 않는다. 물음은 글꼴 메뉴를 처음 열 때 한 번만 뜬다(`wake()`). 글꼴 메뉴를 새로 만들면 여는 동작에서 `wake()` 를 부른다. 다른 브라우저는 글꼴 파일을 직접 더한다.
  - 저장 형식을 바꾸면 형식 번호(`v`)를 올린다. MozziDocs 는 `mozzi-web.js` 가, 포토 · 벡터는 `web/craft/mozzi_fonts.rs` 와 `fonts.js` 의 `bridge()` 가 이어 준다.
  - 글꼴 파일을 새로 넣을 때는 재배포가 되는 라이선스인지 먼저 확인하고 원문을 같이 넣는다(`/docs/licenses/`, `fonts/licenses/`, PC 는 설치 폴더 `licenses`). 조건이 분명하지 않은 글꼴은 넣지 않는다.
- 앱 설치: `app/js/extras.js` · `app/manifest.webmanifest`(서비스 워커 없음). 홈페이지 안내는 `/app/#install` 로 연결한다. **설치한 앱 창에서는 구글 광고를 부르지 않는다**(라벨포스 광고만. 소프트웨어 안 광고 금지 정책 때문에 계정 보호).
- 구글 광고(2026-12-25 켬, 애드센스 단위 이름 `MOZZI_…` 5개): 번호는 `app/js/shell.js` 의 `AD`(page 첫 화면 · PDF · Zip 옆 / app 편집기 옆 / text 사용법 글 중간), 크기는 `make-app.mjs` 의 `AD_CSS`.
  - 광고가 안 채워지면 옆자리는 라벨포스 광고, 글 중간은 자리째 사라진다. 자리마다 한 번만 부르고 메뉴를 바꿔도 새로 부르지 않는다(자동 새로고침 금지 규정).
  - 지킬 것: 이름표는 「광고」만, 다운로드 · 저장 단추 가까이에 두지 않기, 원격 조작 화면 옆에는 넣지 않기(`bare`), 사전 동의가 필요한 나라(`CONSENT`)에서는 구글 광고를 부르지 않기.
  - 구글의 접속 확인 부품이 늦게 뜨면서 글 쓰던 자리(초점)를 가져간다. `shell.js` 의 `keep()` 이 되돌리므로 지우지 않는다. 그 부품을 막는 것은 규정 위반이라 하지 않는다.
  - 애드센스의 「자동 광고」는 켜지 않는다(labelpos.com 아래 모든 사이트에 한꺼번에 적용됨).
- `app/vendor/` 는 외부 오픈소스 원본. 판을 바꾸면 `vendor/index.html`(라이선스 안내)도 고친다. 파일 하나가 25MB 를 넘으면 Cloudflare 에 올라가지 않는다.
- MozziDocs 위쪽 막대(`mochi_hwp/web/mozzi-web.js`)만 바꾸면 홈페이지 배포만 돌고 프로그램은 새로 만들지 않는다. 통합 웹 안에서는 막대를 숨긴다.

## 광고 · 요금 (2026-12-25 대표님 결정)
- 당분간 **전부 무료**. 설정 `paid_on`(관리자 → 설정 → 운영 방식)이 "0"이면 홈페이지 · 프로그램에서 구독 안내가 사라지고 결제도 막힌다. 되살릴 때는 "1".
- 구글 애드센스는 **홈페이지에만**(`web/src/views/layout.tsx` 의 `ads` · `GoogleAd` · `AD_SLOTS`, 홈 · 제품 소개 화면의 본문 중간). **PC 프로그램 안에는 절대 넣지 않는다**(구글 정책 위반, 다른 사이트와 같은 계정이라 함께 정지될 수 있음).
- 프로그램 안 광고는 관리자 → 광고 관리에 등록한 것만. 외부 광고가 들어오기 전까지는 라벨포스(labelpos.com) 라벨 주문 광고.
- 프로그램의 업데이트 확인은 홈페이지 `/api/update?app=제품코드` (제품별 최신 설치파일).

## 디자인 (2026 리뉴얼)
- 기본 색은 인디고 블루 `#4F5BFF`, 글자는 남색 `#0F172A`. 핑크(#ff6f91) 계열은 더 쓰지 않는다.
- 로고 · 제품 아이콘 · 색의 원본은 `brand/make_brand.py`. 고친 뒤 `python brand/make_brand.py` 로 홈페이지 · 프로그램 아이콘을 한 번에 다시 만든다.
- 왼쪽 위 로고는 움직이는 모찌. 홈페이지와 통합 웹 `/app/` 이 **같은 파일**을 쓴다: 그림 · 기념일 의상 `web/public/js/mochi-art.js`, 움직임 `web/public/css/mochi.css`, 눈동자 · 장난 `web/public/js/mochi.js`. 의상은 한국 날짜로 저절로 바뀐다.
  - 흰 화면에서는 **바탕 사각형 없이 남색 테두리**로 그린다(2026-12-25 대표님: 어두운 사각형 때문에 잘 안 보임). 남색 사각형은 브라우저 탭 아이콘에만 쓴다.
  - 편집기를 쓰는 동안(`<html class="calm">`)에는 가만히 있다가 가끔 눈만 깜박인다. 일하는 데 방해되지 않게 유지한다.
  - 미리 보기는 `?mochi=christmas`(홈 · `/app/` 모두). 음력 기념일(설 · 추석 · 부처님오신날) 날짜표는 2040년까지. 모찌 모양을 바꾸면 `make_brand.py` 의 `LOGO_SVG` 와 함께 고친다.
- **홈페이지 · 설명 글 · 화면 그림에 다른 회사 제품 이름이나 그 제품의 파일 형식 이름을 쓰지 않는다**(2026-12-25 대표님 결정).
  「○○ 대체」「○○처럼」 대신 무엇을 할 수 있는지로 쓴다. 화면 그림에는 직접 만든 문서만 쓴다(남의 시험지 · 기관 문서 금지).
- 말투는 깔끔하고 믿음 가게 ('말랑', '쏙' 같은 귀여운 표현은 쓰지 않는다).
