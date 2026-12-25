// 표 안의 자리 ↔ 화면의 자리. 차트 · 윤곽선 · 연결선 · 쪽 나누기 선이 함께 쓴다 (머리글 크기를 포함한 표 좌표)
import { H, book, sheet, svc } from "./hub.js";
export const rend = () => svc("IRenderManagerService").getRenderUnitById(book().getId());
export const skel = () => { const m = rend()?.with(H.IN.SheetSkeletonManagerService); return m?.getCurrentSkeleton?.() || m?.getCurrentParam?.()?.skeleton || null; };
export const canvasBox = () => document.querySelector("#sheet canvas[id^=univer-sheet-main]").getBoundingClientRect();
export const colX = (c, k = skel()) => k.rowHeaderWidthAndMarginLeft + (c > 0 ? k.columnWidthAccumulation[Math.min(c, k.columnWidthAccumulation.length) - 1] || 0 : 0);
export const rowY = (r, k = skel()) => k.columnHeaderHeightAndMarginTop + (r > 0 ? k.rowHeightAccumulation[Math.min(r, k.rowHeightAccumulation.length) - 1] || 0 : 0);
const find = (acc, v) => { let a = 0, b = acc.length - 1; while (a < b) { const m = (a + b) >> 1; if (acc[m] > v) b = m; else a = m + 1; } return a; };
export const colAt = (x, k = skel()) => find(k.columnWidthAccumulation, x - k.rowHeaderWidthAndMarginLeft), rowAt = (y, k = skel()) => find(k.rowHeightAccumulation, y - k.columnHeaderHeightAndMarginTop);
// 표 좌표 → 화면(canvas) px. 틀 고정이면 그 자리가 들어 있는 창을 고른다
export function toPx(x, y, k = skel()) {
  const sc = rend().scene, z = sheet().getSheet().getFreeze(), fx = z.xSplit > 0 ? colX(z.startColumn, k) : 0, fy = z.ySplit > 0 ? rowY(z.startRow, k) : 0, inX = fx && x < fx, inY = fy && y < fy;
  const v = sc.getViewport(inX && inY ? "viewMainLeftTop" : inY ? "viewMainTop" : inX ? "viewMainLeft" : "viewMain") || sc.getViewport("viewMain"), s = v.getViewportScrollByScrollXY(), m = sc.transform.getMatrix(); return { x: (x - s.x) * m[0] + m[4], y: (y - s.y) * m[3] + m[5], z: m[0], v };
}
// 화면에 보이는 표 영역 (표 좌표)
export function seen(k = skel()) { const sc = rend().scene, v = sc.getViewport("viewMain"), s = v.getViewportScrollByScrollXY(), z = sc.transform.getMatrix()[0] || 1; return { left: s.x + (v.left || 0) / z, top: s.y + (v.top || 0) / z, width: (v.width || 600) / z, height: (v.height || 400) / z }; }
const cell = (x, y, k) => { const c = colAt(x, k), r = rowAt(y, k); return { column: c, columnOffset: Math.max(0, Math.round(x - colX(c, k))), row: r, rowOffset: Math.max(0, Math.round(y - rowY(r, k))) }; };
// 그림 하나의 자리 자료: { left, top, width, height } → 엔진이 쓰는 모양
export function placed({ left, top, width, height, angle = 0, rotateEnabled }, k = skel()) { const t = { from: cell(left, top, k), to: cell(left + width, top + height, k) }; return { transform: { left, top, width, height, angle, ...(rotateEnabled === false ? { rotateEnabled } : {}) }, sheetTransform: t, axisAlignSheetTransform: structuredClone(t) }; }
