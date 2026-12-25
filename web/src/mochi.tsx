// 움직이는 모찌 로고 (홈페이지용). 그림 · 기념일 의상은 통합 웹과 같이 쓰는 web/public/js/mochi-art.js 에 있다
import { raw } from "hono/html";
import { mochiSvg, occasionLabel, todayOccasion } from "../public/js/mochi-art.js";

export { occasionLabel, todayOccasion };
export const MochiLogo = ({ occ, id }: { occ: string; id: string }) => <>{raw(mochiSvg(occ, id))}</>;
/** 브라우저 탭 아이콘: 기념일에는 의상을 입은 모찌 (작아도 보이게 남색 바탕) */
export const faviconHref = (occ: string) => (occ ? `data:image/svg+xml,${encodeURIComponent(mochiSvg(occ, "f", true))}` : "/img/favicon.svg");
