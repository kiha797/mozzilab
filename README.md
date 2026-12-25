<p align="center">
  <img src="web/public/img/mochi.svg" width="140" alt="모찌">
</p>

<h1 align="center">🍡 모찌랩 (MozziLab)</h1>
<p align="center"><b>말랑말랑, 누구나 쉬운 PC 도구</b><br>
<a href="https://mozzilab.labelpos.com">mozzilab.labelpos.com</a></p>

---

## 제품

| 제품 | 설명 | 상태 |
|---|---|---|
| **MozziCapture** | 직접지정 · 창 · 단위영역 · 전체화면 · 스크롤 · 크기지정 캡처, 도형·펜·모자이크 편집 | ✅ v1.0.0 |
| **MozziPDF** | 합치기 · 나누기 · 페이지 편집 · 이미지↔PDF · 용량 줄이기 · 암호 | ✅ v1.0.0 |
| **MozziZip** | ZIP · 7Z 압축/풀기, TAR 풀기, 암호, 한글 이름 복구, 오른쪽 클릭 메뉴 | ✅ v1.0.0 |
| **MozziMemo** | 화면에 붙이는 메모 — 체크 상자 · 사진 · 알림 · 비밀번호 잠금 · 자석 · 백업 · 여러 PC 맞추기 (웹 메모와 백업 파일 공용) | 🆕 |
| **MozziPhoto** | 레이어 기반 이미지 편집 — 마스크 · 조정 레이어 · 레이어 스타일 · 문자 · 펜 · 브러시 · 필터 | ✅ v1.2.0 |
| **MozziVector** | 벡터 디자인 — 펜 · 도형 · 문자 · 도형 합치기 · 대지 · 심볼 · SVG/PDF | ✅ v1.2.0 |
| **MozziDocs** | 보고서 · 공문서 열기 · 편집 · 저장, 표 · 수식 · 그림, PDF 저장 | 🆕 v1.3.0 |
| **MozziRemote** | 휴대폰 · 다른 PC 브라우저에서 내 PC 화면을 보고 조작 (조작할 PC 에만 설치, 기기끼리 직접 암호화 연결) | 🆕 |

모든 제품은 **무료**(광고 포함)입니다. 유료 구독(모찌 플러스)은 지금 판매하지 않습니다(관리자 → 설정 → 운영 방식).

## 다운로드
👉 아래 이름을 누르거나 [홈페이지](https://mozzilab.labelpos.com)에서 받으세요. (Windows 10 / 11)

| 📸 [MozziCapture](https://mozzilab.labelpos.com/download/capture) | 📄 [MozziPDF](https://mozzilab.labelpos.com/download/pdf) | 🗜️ [MozziZip](https://mozzilab.labelpos.com/download/zip) | 🎨 [MozziPhoto](https://mozzilab.labelpos.com/download/photo) | ✒️ [MozziVector](https://mozzilab.labelpos.com/download/vector) |
|---|---|---|---|---|

## 폴더 구성
| 폴더 | 내용 |
|---|---|
| [`web/`](web) | 웹사이트 — Cloudflare Workers + D1 (회원·구독·결제·관리자·PC 프로그램용 API) |
| [`mochi_capture/`](mochi_capture) | MozziCapture PC 프로그램 (Python · PySide6) |
| [`mochi_pdf/`](mochi_pdf) | MozziPDF PC 프로그램 |
| [`mochi_zip/`](mochi_zip) | MozziZip PC 프로그램 |
| [`mochi_memo/`](mochi_memo) | MozziMemo PC 프로그램 |
| [`mochi_photo/`](mochi_photo) · [`mochi_vector/`](mochi_vector) | MozziPhoto · MozziVector 설치 설정 |
| [`artcraft_kit/`](artcraft_kit) | MozziPhoto · MozziVector 빌드 도구 (Rust 모찌LAB. 연동 포함) |
| [`shared/`](shared) | 모든 프로그램이 함께 쓰는 코드 (로그인 · 광고 · 디자인 · 창 틀) |

자세한 설치·배포 방법은 **[README_먼저읽어주세요.md](README_먼저읽어주세요.md)** 를 보세요.

## 보안 안내
결제 키·관리자 비밀번호 등 비밀 값은 이 저장소에 넣지 않고 **Cloudflare 대시보드의 Secret** 에만 저장합니다.
`web/.dev.vars.example` 의 비밀번호는 내 PC 테스트 전용 예시입니다.

