// 움직이는 모찌 그림 + 기념일 의상 (한국 날짜 기준으로 저절로 바뀜)
// - 홈페이지(web/src/mochi.tsx, 서버에서 그림)와 통합 웹(app/js/shell.js, 브라우저에서 그림)이 이 파일 하나를 같이 쓴다
// - 모양의 원본은 brand/make_brand.py 의 LOGO_SVG. 움직임은 /css/mochi.css, 눈동자 · 장난은 /js/mochi.js
// - 미리 보기: 주소 뒤에 ?mochi=christmas 처럼 붙인다 (이름은 아래 OCCASIONS, 평소 모습은 ?mochi=none)
//
// OCCASIONS 항목: label 인사말 · on(월일 1225, "2026-12-25") 그날인지 · hat 머리 위나 손에 든 것(몸과 함께 움직임)
//   · tall 머리 위로 높이 솟는 의상(위쪽 자리를 더 둔다) · eyes 눈 대신 · dot 오른쪽 위 파란 점 대신 · fall 떨어지는 눈 · 꽃잎 · 색종이의 색
const SNOW = "snow";                              // 흰 눈: 흰 화면에서는 옅은 인디고, 남색 바탕(탭 아이콘)에서는 흰색

// 음력 기념일 (한국 음력 기준, 2040년까지)
const SEOLLAL = "2026-02-17 2027-02-07 2028-01-27 2029-02-13 2030-02-03 2031-01-23 2032-02-11 2033-01-31 2034-02-19 2035-02-08 2036-01-28 2037-02-15 2038-02-04 2039-01-24 2040-02-12".split(" ");
const BUDDHA = "2026-05-24 2027-05-13 2028-05-02 2029-05-20 2030-05-09 2031-05-28 2032-05-16 2033-05-06 2034-05-25 2035-05-15 2036-05-03 2037-05-22 2038-05-11 2039-04-30 2040-05-18".split(" ");
const CHUSEOK = "2026-09-25 2027-09-15 2028-10-03 2029-09-22 2030-09-12 2031-10-01 2032-09-19 2033-09-08 2034-09-27 2035-09-16 2036-10-04 2037-09-24 2038-09-13 2039-10-02 2040-09-21".split(" ");
/** 그날과 앞뒤 며칠 */
const near = (days, ymd, before, after) =>
  days.some((d) => { const gap = (Date.parse(ymd) - Date.parse(d)) / 86400_000; return gap >= -before && gap <= after; });

// 태극기 (36×24, 공식 비율): 건(왼쪽 위) · 감(오른쪽 위) · 리(왼쪽 아래) · 곤(오른쪽 아래)
const bars = (x, kinds) => [...kinds].map((k, i) => {
  const at = (x - 2 + i * 1.5).toFixed(1);
  return k === "1" ? `<path d="M${at}-3h1v6h-1z"/>` : `<path d="M${at}-3h1v2.75h-1zM${at} .25h1V3h-1z"/>`;
}).join("");
const FLAG = '<path d="M0 0h36v24H0z" fill="#fff" stroke="#64748B" stroke-width="1"/><g transform="translate(18 12)">'
  + '<g transform="rotate(33.69)"><circle r="6" fill="#0047A0"/><path d="M-6 0A6 6 0 0 1 6 0A3 3 0 0 0 0 0A3 3 0 0 1-6 0Z" fill="#CD2E3A"/>'
  + `<g fill="#0F172A">${bars(-11, "111")}${bars(11, "000")}</g></g>`
  + `<g transform="rotate(-33.69)" fill="#0F172A">${bars(-11, "101")}${bars(11, "010")}</g></g>`;

const flower = (petal, center) =>
  [0, 72, 144, 216, 288].map((a) => `<ellipse cy="-3.6" rx="2.7" ry="3.6" fill="${petal}" transform="rotate(${a})"/>`).join("")
  + `<circle r="1.9" fill="${center}"/>`;
const HEART = "M0 4.2C-6.5-.2-4.2-4.6-1.6-4.1-.7-3.9-.2-3.3 0-2.6.2-3.3.7-3.9 1.6-4.1 4.2-4.6 6.5-.2 0 4.2Z";

// 위에 있을수록 먼저 고른다 (추석과 개천절이 겹치면 추석)
const OCCASIONS = {
  seollal: {
    label: "새해 복 많이 받으세요", on: (_, d) => near(SEOLLAL, d, 1, 1),
    hat: '<g transform="translate(47 45)"><path d="M-5-6C-12 0-11 9 0 9S12 0 5-6Z" fill="#E11D48"/><path d="M-6.5-9.5 0-7l6.5-2.5L5-5H-5Z" fill="#FB7185"/>'
      + '<path d="M-6-5.5H6" stroke="#FBBF24" stroke-width="2.2" stroke-linecap="round"/><circle cy="2.2" r="3" fill="#FBBF24"/></g>',
    fall: ["#FBBF24", "#FB7185", SNOW],
  },
  chuseok: {
    tall: 1, label: "풍성한 한가위 보내세요", on: (_, d) => near(CHUSEOK, d, 1, 1),
    hat: '<g class="m-ears"><path d="M19 23C13 10 15-1 20-1s8 10 7 21Z" fill="#fff" stroke="#0F172A" stroke-width="2.2"/><path d="M20.5 18C17 10 18 3 20.2 3s4 7 3.3 14Z" fill="#FDA4AF"/>'
      + '<path d="M33 20C32 9 35-1 40-1s6 12 1 23Z" fill="#fff" stroke="#0F172A" stroke-width="2.2"/><path d="M36.5 17C36 10 37.8 3 39.8 3s2.7 8 .2 15Z" fill="#FDA4AF"/></g>',
    dot: '<circle cx="53" cy="12" r="7.5" fill="#FCD34D"/><circle cx="50.5" cy="10" r="1.3" fill="#F5B93A"/><circle cx="55" cy="14" r="1.7" fill="#F5B93A"/>',
  },
  newyear: {
    tall: 1, label: "새해 복 많이 받으세요", on: (md) => md === 1231 || md <= 102,
    hat: '<g transform="rotate(-8 32 19)"><path d="M32-3 42 18.5Q32 22.5 22 18.5Z" fill="#4F5BFF"/><path d="M28.3 5 37.6 9l2.2 4.7L25.7 10.7Z" fill="#FBBF24"/><circle cx="32" cy="-3" r="3.3" fill="#FB7185"/></g>',
    fall: ["#FBBF24", "#FB7185", "#2DD4BF"],
  },
  valentine: {
    label: "해피 밸런타인데이", on: (md) => md === 214,
    eyes: `<path d="${HEART}" fill="#F43F5E" transform="translate(25.3 36.5)"/><path d="${HEART}" fill="#F43F5E" transform="translate(38.7 36.5)"/>`,
    dot: `<path d="${HEART}" fill="#FB7185" transform="translate(52 13) scale(1.35)"/>`,
  },
  korea: {
    tall: 1, label: "대한민국 만세", on: (md) => [301, 717, 815, 1003].includes(md),
    hat: `<path d="M47 47V1" stroke="#64748B" stroke-width="1.8" stroke-linecap="round"/><g class="m-flag" transform="translate(47.9 1.5) scale(.54)">${FLAG}</g>`,
    dot: "",
  },
  spring: {
    label: "벚꽃 피는 봄이에요", on: (md) => md >= 401 && md <= 410,
    hat: `<g transform="translate(19 21) rotate(-14) scale(1.15)">${flower("#FBCFE8", "#F472B6")}</g>`,
    fall: ["#FBCFE8", "#F9A8D4", "#FCE7F3"],
  },
  children: {
    tall: 1, label: "신나는 어린이날", on: (md) => md === 505,
    hat: '<path d="M46 43C50 34 48 27 51 19" fill="none" stroke="#64748B" stroke-width="1.3"/>',
    dot: '<path d="m51 18-2 3.2h4Z" fill="#E11D48"/><ellipse cx="51" cy="9.5" rx="7.5" ry="9" fill="#F43F5E"/><ellipse cx="48.3" cy="6" rx="1.7" ry="2.6" fill="#fff" opacity=".55"/>',
  },
  thanks: {
    label: "늘 고맙습니다", on: (md) => md === 508 || md === 515,
    hat: `<g transform="translate(46 44)"><path d="M0 2C1 6 0 9-1 11M0 5c3-1 5 0 6 2" fill="none" stroke="#22C55E" stroke-width="2" stroke-linecap="round"/>`
      + `<g transform="scale(1.35)">${flower("#DC2626", "#DC2626")}</g><g transform="rotate(36) scale(.95)">${flower("#F87171", "#EF4444")}</g><g transform="scale(.5)">${flower("#FCA5A5", "#EF4444")}</g></g>`,
  },
  buddha: {
    tall: 1, label: "부처님 오신 날", on: (_, d) => near(BUDDHA, d, 1, 0),
    dot: '<path d="M51-1v6" stroke="#FCD34D" stroke-width="1.5"/><path d="M51 4c7 0 9 5 8 9-1 5-4 6-8 6s-7-1-8-6c-1-4 1-9 8-9Z" fill="#F472B6"/>'
      + '<path d="M51 5c4 4 4 10 0 14-4-4-4-10 0-14Z" fill="#FBCFE8"/><path d="M51 19v5" stroke="#FCD34D" stroke-width="1.8" stroke-linecap="round"/>',
  },
  summer: {
    label: "시원한 여름 보내세요", on: (md) => md >= 720 && md <= 814,
    eyes: '<path d="M17 32.5h30" stroke="#0F172A" stroke-width="2.2" stroke-linecap="round"/><path d="M18.5 32.5h12.3c0 6-2 9-6.1 9s-6.2-3-6.2-9ZM33.2 32.5h12.3c0 6-2.1 9-6.2 9s-6.1-3-6.1-9Z" fill="#0F172A"/>'
      + '<path d="m22 35 3.5 3.5M36.7 35l3.5 3.5" stroke="#7DD3FC" stroke-width="1.5" stroke-linecap="round"/>',
    dot: '<circle cx="52" cy="13" r="5" fill="#FBBF24"/><path d="M52 4.5V3M52 23v-1.5M60.5 13H62M42 13h1.5M58 7l1-1M45 20l1-1M58 19l1 1M45 6l1 1" stroke="#FBBF24" stroke-width="1.6" stroke-linecap="round"/>',
  },
  hangul: {
    tall: 1, label: "10월 9일은 한글날", on: (md) => md === 1009,
    hat: '<g fill="none" stroke="#818CF8" stroke-width="3.6" stroke-linecap="round" transform="translate(5 4) rotate(-6 32 18) scale(.84)"><path d="M29-3h6M22.5 3.5h19"/><circle cx="32" cy="13" r="5"/></g>',
  },
  halloween: {
    tall: 1, label: "해피 핼러윈", on: (md) => md >= 1025 && md <= 1031,
    hat: '<g transform="rotate(-8 32 19)"><path d="M23 18 30-3c4 0 8 1 10 4l-4 2 6 15Z" fill="#7C3AED"/><path d="m24.2 14.5 16.4 0 1.4 4H23Z" fill="#FB923C"/><ellipse cx="32" cy="19.5" rx="18" ry="3.4" fill="#8B5CF6"/></g>',
    dot: '<circle cx="53" cy="13" r="5" fill="#FB923C"/><path d="M53 8V5.5" stroke="#22C55E" stroke-width="2" stroke-linecap="round"/>',
  },
  christmas: {
    tall: 1, label: "메리 크리스마스", on: (md) => md >= 1218 && md <= 1226,
    hat: '<g transform="rotate(-5 32 19)"><path d="M47 19C46 5 37-4 26-2 16 0 10 6 8.5 14c4.5-3.5 8.5-3 9.5 1l-1 4Z" fill="#E5232E"/>'
      + '<path d="M20 9C25 3 32 2 38 6" fill="none" stroke="#B91C1C" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>'
      + '<rect x="13.5" y="16" width="37" height="7.5" rx="3.75" fill="#fff" stroke="#0F172A" stroke-width="2"/><circle class="m-pom" cx="8.5" cy="15.5" r="4.2" fill="#fff" stroke="#0F172A" stroke-width="2"/></g>',
    dot: '<path d="m56 4 1.7 3.6 3.9.5-2.9 2.7.8 3.9L56 12.8l-3.5 1.9.8-3.9-2.9-2.7 3.9-.5Z" fill="#FBBF24"/>',
    fall: [SNOW, "#A5B4FC", SNOW],
  },
};

/** 오늘(한국 날짜)의 기념일 이름. 없으면 "" */
export function todayOccasion(preview = "", now = Date.now()) {
  if (preview === "none") return "";
  if (preview && Object.hasOwn(OCCASIONS, preview)) return preview;
  const ymd = new Date(now + 9 * 3600_000).toISOString().slice(0, 10);
  const md = Number(ymd.slice(5, 7)) * 100 + Number(ymd.slice(8, 10));
  return Object.keys(OCCASIONS).find((k) => OCCASIONS[k].on(md, ymd)) || "";
}
/** 로고에 마우스를 올리면 보이는 인사말 */
export const occasionLabel = (occ = "") => OCCASIONS[occ]?.label || "";

const EYES = '<rect class="m-eye" x="23" y="33" width="4.6" height="7" rx="2.3" fill="#0F172A"/><rect class="m-eye" x="36.4" y="33" width="4.6" height="7" rx="2.3" fill="#0F172A"/>';
const DOT = '<circle cx="52" cy="13" r="4.5" fill="#4F5BFF"/>';
const BODY = "M10 40.5C10 27 19.5 18 32 18s22 9 22 22.5c0 8-9 10.5-22 10.5S10 48.5 10 40.5Z";

/**
 * 모찌 그림. id: 한 화면에 여러 번 그릴 때 색(그라데이션) 이름이 겹치지 않게
 * tile: 남색 사각형 바탕 위에 그린다(브라우저 탭 아이콘용). 화면의 로고는 바탕 없이 남색 테두리로 그린다
 */
export function mochiSvg(occ = "", id = "m", tile = false) {
  const o = OCCASIONS[occ], snow = tile ? "#fff" : "#818CF8", xs = tile ? [7, 47, 27, 58, 16, 38] : [7, 57, 20];
  // 같은 간격으로 이어서 떨어진다 (흰 화면에서는 어수선하지 않게 세 개만)
  const fall = o?.fall ? xs.map((x, i) =>
    `<circle class="m-fall" style="animation-delay:-${(i * 7.8 / xs.length).toFixed(1)}s" cx="${x}" r="${i % 2 ? 1.5 : 2.1}" fill="${o.fall[i % 3] === SNOW ? snow : o.fall[i % 3]}"/>`).join("") : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" class="mochi${o?.tall && !tile ? " tall" : ""}" viewBox="${tile ? "0 0 64 64" : o?.tall ? "6 -3 52 59" : "6 6 52 50"}" aria-hidden="true">`
    + (tile ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1E293B"/><stop offset="1" stop-color="#0B1220"/></linearGradient>`
      + `<clipPath id="${id}c"><rect width="64" height="64" rx="15"/></clipPath></defs><rect width="64" height="64" rx="15" fill="url(#${id})"/>` + (fall && `<g clip-path="url(#${id}c)">${fall}</g>`)
      : `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#fff"/><stop offset="1" stop-color="#DDE2FF"/></linearGradient></defs>${fall}<ellipse class="m-shadow" cx="32" cy="53.6" rx="17" ry="1.4" fill="#0F172A" opacity=".11"/>`)
    + `<g class="m-dot">${o?.dot ?? DOT}</g>`
    + `<g class="m-act"><g class="m-body"><path d="${BODY}" ${tile ? 'fill="#fff"' : `fill="url(#${id})" stroke="#0F172A" stroke-width="2.6"`}/>`
    + `<g class="m-look">${o?.eyes ?? EYES}</g>${o?.hat ? `<g class="m-hat">${o.hat}</g>` : ""}</g></g></svg>`;
}
