// 도형 모양. 이름은 발표 파일(.pptx)에 적히는 표준 이름 그대로 쓴다 → 저장하고 다시 열어도 같은 모양
const n2 = (n) => +n.toFixed(2), poly = (...p) => "M" + p.map(([x, y]) => n2(x) + " " + n2(y)).join("L") + "Z";
const oval = (cx, cy, rx, ry) => `M${n2(cx - rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 1 1 ${n2(cx + rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 1 1 ${n2(cx - rx)} ${n2(cy)}Z`;
const ovalIn = (cx, cy, rx, ry) => `M${n2(cx - rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 1 0 ${n2(cx + rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 1 0 ${n2(cx - rx)} ${n2(cy)}Z`;
// 네 귀퉁이를 r 만큼 둥글리기 (왼위, 오른위, 오른아래, 왼아래)
const round = (w, h, a, b, c, d) => `M${n2(a)} 0H${n2(w - b)}A${n2(b)} ${n2(b)} 0 0 1 ${n2(w)} ${n2(b)}V${n2(h - c)}A${n2(c)} ${n2(c)} 0 0 1 ${n2(w - c)} ${n2(h)}H${n2(d)}A${n2(d)} ${n2(d)} 0 0 1 0 ${n2(h - d)}V${n2(a)}A${n2(a)} ${n2(a)} 0 0 1 ${n2(a)} 0Z`;
const star = (w, h, n, r, sx = 1, sy = 1) => poly(...Array.from({ length: n * 2 }, (_, i) => { const t = -Math.PI / 2 + (i * Math.PI) / n, k = i % 2 ? r : 0.5; return [w / 2 + Math.cos(t) * k * w * sx, h / 2 * (sy > 1 ? sy : 1) + Math.sin(t) * k * h * sy]; }));
const mn = Math.min, clamp = (v, a, b) => Math.max(a, mn(b, v));
const callout = (w, h, a, body) => {                  // 말풍선 꼬리가 달린 상자: 꼬리 끝 = 가운데에서 a[0],a[1] 만큼
  const tx = w / 2 + w * (a[0] ?? -0.20833), ty = h / 2 + h * (a[1] ?? 0.625), dx = tx - w / 2, dy = ty - h / 2, side = Math.abs(dx) * h > Math.abs(dy) * w; let q;
  if (side) { const x = dx > 0 ? w : 0, y1 = dy > 0 ? h * 7 / 12 : h / 6, y2 = y1 + h / 4; q = [[x, y1], [tx, ty], [x, y2]]; } else { const y = dy > 0 ? h : 0, x1 = dx > 0 ? w * 7 / 12 : w / 6, x2 = x1 + w / 4; q = [[x1, y], [tx, ty], [x2, y]]; }
  return { q, side, body };
};
const rectCall = (w, h, a) => { const { q, side } = callout(w, h, a), hit = q[0], P = []; const edge = (p, on) => { P.push(p); if (on) P.push(...(side === (hit[0] === 0 || hit[0] === w) ? (on > 0 ? q : [...q].reverse()) : q)); }; edge([0, 0], !side && hit[1] === 0 ? 1 : 0); edge([w, 0], side && hit[0] === w ? 1 : 0); edge([w, h], !side && hit[1] === h ? -1 : 0); edge([0, h], side && hit[0] === 0 ? -1 : 0); return poly(...P); };
const arrow = (w, h, a) => { const s = mn(w, h), y = h * (1 - clamp(a[0] ?? 0.5, 0, 1)) / 2, x = w - mn(w, s * (a[1] ?? 0.5)); return [[0, y], [x, y], [x, 0], [w, h / 2], [x, h], [x, h - y], [0, h - y]]; };
const swap = (p) => p.map(([x, y]) => [y, x]);

// 이름: [한글, 모양(w,h,조절값), 글이 들어가는 안쪽 여백 비율(왼, 위, 오른, 아래)]
export const SHAPES = {
  rect: ["사각형", (w, h) => poly([0, 0], [w, 0], [w, h], [0, h])],
  roundRect: ["둥근 사각형", (w, h, a) => { const r = mn(w, h) * clamp(a[0] ?? 0.16667, 0, 0.5); return round(w, h, r, r, r, r); }],
  ellipse: ["원 · 타원", (w, h) => oval(w / 2, h / 2, w / 2, h / 2), [0.146, 0.146, 0.146, 0.146]],
  triangle: ["삼각형", (w, h, a) => poly([w * (a[0] ?? 0.5), 0], [w, h], [0, h]), [0.25, 0.5, 0.25, 0]],
  rtTriangle: ["직각 삼각형", (w, h) => poly([0, 0], [w, h], [0, h]), [0.083, 0.583, 0.416, 0.083]],
  diamond: ["마름모", (w, h) => poly([w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]), [0.25, 0.25, 0.25, 0.25]],
  parallelogram: ["평행사변형", (w, h, a) => { const x = mn(w, h) * (a[0] ?? 0.25); return poly([x, 0], [w, 0], [w - x, h], [0, h]); }, [0.12, 0.08, 0.12, 0.08]],
  trapezoid: ["사다리꼴", (w, h, a) => { const x = mn(w, h) * (a[0] ?? 0.25); return poly([x, 0], [w - x, 0], [w, h], [0, h]); }, [0.12, 0.12, 0.12, 0]],
  pentagon: ["오각형", (w, h) => poly([w / 2, 0], [w, h * 0.382], [w * 0.809, h], [w * 0.191, h], [0, h * 0.382]), [0.2, 0.2, 0.2, 0]],
  hexagon: ["육각형", (w, h, a) => { const x = mn(w, h) * (a[0] ?? 0.25); return poly([x, 0], [w - x, 0], [w, h / 2], [w - x, h], [x, h], [0, h / 2]); }, [0.12, 0.12, 0.12, 0.12]],
  octagon: ["팔각형", (w, h, a) => { const x = mn(w, h) * (a[0] ?? 0.29289); return poly([x, 0], [w - x, 0], [w, x], [w, h - x], [w - x, h], [x, h], [0, h - x], [0, x]); }],
  plus: ["십자", (w, h, a) => { const x = mn(w, h) * (a[0] ?? 0.25); return poly([x, 0], [w - x, 0], [w - x, x], [w, x], [w, h - x], [w - x, h - x], [w - x, h], [x, h], [x, h - x], [0, h - x], [0, x], [x, x]); }],
  star4: ["별 (4)", (w, h, a) => star(w, h, 4, a[0] ?? 0.125), [0.3, 0.3, 0.3, 0.3]],
  star5: ["별", (w, h, a) => star(w, h, 5, a[0] ?? 0.19098, 1.05146, 1.10557), [0.31, 0.38, 0.31, 0.24]],
  star6: ["별 (6)", (w, h, a) => star(w, h, 6, a[0] ?? 0.28868), [0.2, 0.25, 0.2, 0.25]],
  star12: ["별 (12)", (w, h, a) => star(w, h, 12, a[0] ?? 0.375), [0.18, 0.18, 0.18, 0.18]],
  rightArrow: ["오른쪽 화살표", (w, h, a) => poly(...arrow(w, h, a)), [0, 0.25, 0.1, 0.25]],
  leftArrow: ["왼쪽 화살표", (w, h, a) => poly(...arrow(w, h, a).map(([x, y]) => [w - x, y])), [0.1, 0.25, 0, 0.25]],
  downArrow: ["아래쪽 화살표", (w, h, a) => poly(...swap(arrow(h, w, a))), [0.25, 0, 0.25, 0.1]],
  upArrow: ["위쪽 화살표", (w, h, a) => poly(...swap(arrow(h, w, a)).map(([x, y]) => [x, h - y])), [0.25, 0.1, 0.25, 0]],
  leftRightArrow: ["양쪽 화살표", (w, h, a) => { const y = h * (1 - (a[0] ?? 0.5)) / 2, x = mn(w / 2, mn(w, h) * (a[1] ?? 0.5)); return poly([0, h / 2], [x, 0], [x, y], [w - x, y], [w - x, 0], [w, h / 2], [w - x, h], [w - x, h - y], [x, h - y], [x, h]); }, [0.1, 0.25, 0.1, 0.25]],
  homePlate: ["오각 화살표", (w, h, a) => { const x = w - mn(w, mn(w, h) * (a[0] ?? 0.5)); return poly([0, 0], [x, 0], [w, h / 2], [x, h], [0, h]); }, [0, 0, 0.1, 0]],
  chevron: ["갈매기 화살표", (w, h, a) => { const d = mn(w, mn(w, h) * (a[0] ?? 0.5)); return poly([0, 0], [w - d, 0], [w, h / 2], [w - d, h], [0, h], [d, h / 2]); }, [0.15, 0, 0.15, 0]],
  wedgeRectCallout: ["말풍선", rectCall],
  wedgeRoundRectCallout: ["둥근 말풍선", (w, h, a) => { const { q, side } = callout(w, h, a), r = mn(w, h) * (a[2] ?? 0.16667), P = (p) => `${n2(p[0])} ${n2(p[1])}`, on = (s) => (s === "t" && !side && q[0][1] === 0) || (s === "b" && !side && q[0][1] === h) || (s === "r" && side && q[0][0] === w) || (s === "l" && side && q[0][0] === 0), z = (rev) => (rev ? [...q].reverse() : q).map((p) => "L" + P(p)).join(""); return `M${n2(r)} 0${on("t") ? z() : ""}H${n2(w - r)}A${n2(r)} ${n2(r)} 0 0 1 ${n2(w)} ${n2(r)}${on("r") ? z() : ""}V${n2(h - r)}A${n2(r)} ${n2(r)} 0 0 1 ${n2(w - r)} ${n2(h)}${on("b") ? z(1) : ""}H${n2(r)}A${n2(r)} ${n2(r)} 0 0 1 0 ${n2(h - r)}${on("l") ? z(1) : ""}V${n2(r)}A${n2(r)} ${n2(r)} 0 0 1 ${n2(r)} 0Z`; }],
  wedgeEllipseCallout: ["타원 말풍선", (w, h, a) => { const tx = w * (a[0] ?? -0.20833), ty = h * (a[1] ?? 0.625), t = Math.atan2(ty * w, tx * h), p = (q) => `${n2(w / 2 + Math.cos(q) * w / 2)} ${n2(h / 2 + Math.sin(q) * h / 2)}`; return `M${n2(w / 2 + tx)} ${n2(h / 2 + ty)}L${p(t + 0.2)}A${n2(w / 2)} ${n2(h / 2)} 0 1 1 ${p(t - 0.2)}Z`; }, [0.146, 0.146, 0.146, 0.146]],
  cloud: ["구름", (w, h) => { const p = [[0.08, 0.62], [0.09, 0.33], [0.29, 0.15], [0.5, 0.13], [0.72, 0.1], [0.89, 0.29], [0.95, 0.55], [0.85, 0.8], [0.62, 0.89], [0.38, 0.91], [0.17, 0.84]]; return "M" + p.map(([x, y]) => `${n2(x * w)} ${n2(y * h)}`).reduce((s, q, i) => (i ? `${s}A${n2(w * 0.135)} ${n2(h * 0.17)} 0 0 1 ${q}` : q), "") + `A${n2(w * 0.135)} ${n2(h * 0.17)} 0 0 1 ${n2(0.08 * w)} ${n2(0.62 * h)}Z`; }, [0.15, 0.2, 0.15, 0.2]],
  heart: ["하트", (w, h) => `M${n2(w / 2)} ${n2(h / 4)}C${n2(w * 0.708)} ${n2(-h * 0.333)} ${n2(w * 1.521)} ${n2(h / 4)} ${n2(w / 2)} ${n2(h)}C${n2(-w * 0.521)} ${n2(h / 4)} ${n2(w * 0.292)} ${n2(-h * 0.333)} ${n2(w / 2)} ${n2(h / 4)}Z`, [0.17, 0.25, 0.17, 0.33]],
  donut: ["도넛", (w, h, a) => { const d = mn(w, h) * (a[0] ?? 0.25); return oval(w / 2, h / 2, w / 2, h / 2) + ovalIn(w / 2, h / 2, Math.max(0.1, w / 2 - d), Math.max(0.1, h / 2 - d)); }, [0.146, 0.146, 0.146, 0.146]],
  frame: ["액자", (w, h, a) => { const d = mn(w, h) * (a[0] ?? 0.125); return poly([0, 0], [w, 0], [w, h], [0, h]) + poly([d, d], [d, h - d], [w - d, h - d], [w - d, d]); }, [0.13, 0.13, 0.13, 0.13]],
  can: ["원통", (w, h, a) => { const r = mn(w, h) * (a[0] ?? 0.25) / 2; return `M0 ${n2(r)}A${n2(w / 2)} ${n2(r)} 0 0 1 ${n2(w)} ${n2(r)}V${n2(h - r)}A${n2(w / 2)} ${n2(r)} 0 0 1 0 ${n2(h - r)}ZM${n2(w)} ${n2(r)}A${n2(w / 2)} ${n2(r)} 0 0 1 0 ${n2(r)}`; }, [0, 0.25, 0, 0.1]],
  round2SameRect: ["위쪽 둥근 사각형", (w, h, a) => { const s = mn(w, h), r = s * (a[0] ?? 0.16667), q = s * (a[1] ?? 0); return round(w, h, r, r, q, q); }],
  snip1Rect: ["귀 잘린 사각형", (w, h, a) => { const d = mn(w, h) * (a[0] ?? 0.16667); return poly([0, 0], [w - d, 0], [w, d], [w, h], [0, h]); }],
  flowChartDocument: ["문서", (w, h) => `M0 0H${n2(w)}V${n2(h * 0.802)}C${n2(w / 2)} ${n2(h * 0.802)} ${n2(w / 2)} ${n2(h * 1.108)} 0 ${n2(h * 0.934)}Z`, [0, 0, 0, 0.2]],
  flowChartTerminator: ["시작 · 끝", (w, h) => { const r = mn(w, h) / 2; return round(w, h, r, r, r, r); }],
  lightningBolt: ["번개", (w, h) => poly(...[[8472, 0], [12860, 6080], [11050, 6797], [16577, 12007], [14767, 12877], [21600, 21600], [10012, 14915], [12222, 13987], [5022, 9705], [7602, 8382], [0, 3890]].map(([x, y]) => [x / 21600 * w, y / 21600 * h])), [0.3, 0.3, 0.3, 0.3]],
  leftBracket: ["왼쪽 대괄호", (w, h) => { const r = mn(w, h / 2); return `M${n2(w)} 0A${n2(w)} ${n2(r)} 0 0 0 0 ${n2(r)}V${n2(h - r)}A${n2(w)} ${n2(r)} 0 0 0 ${n2(w)} ${n2(h)}`; }],
  rightBracket: ["오른쪽 대괄호", (w, h) => { const r = mn(w, h / 2); return `M0 0A${n2(w)} ${n2(r)} 0 0 1 ${n2(w)} ${n2(r)}V${n2(h - r)}A${n2(w)} ${n2(r)} 0 0 1 0 ${n2(h)}`; }],
};
const ALIAS = { flowChartProcess: "rect", flowChartAlternateProcess: "roundRect", flowChartDecision: "diamond", flowChartInputOutput: "parallelogram", flowChartConnector: "ellipse", flowChartPreparation: "hexagon", flowChartMagneticDisk: "can", flowChartMerge: "triangle", round2DiagRect: "roundRect", round1Rect: "roundRect", snip2SameRect: "octagon", snip2DiagRect: "octagon", snipRoundRect: "roundRect", star8: "star12", star10: "star12", star16: "star12", star24: "star12", star32: "star12", notchedRightArrow: "rightArrow", stripedRightArrow: "rightArrow", cloudCallout: "cloud", mathPlus: "plus", heptagon: "octagon", decagon: "octagon", dodecagon: "octagon", bevel: "rect", foldedCorner: "rect", plaque: "roundRect", teardrop: "ellipse", rightArrowCallout: "homePlate", bracePair: "roundRect", cube: "rect" };
export const HOLLOW = new Set(["leftBracket", "rightBracket"]);
export const shapeOf = (k) => SHAPES[k] || SHAPES[ALIAS[k]] || SHAPES.rect;
export const shapePath = (it) => (it.path ? scalePath(it.path, it.w, it.h) : shapeOf(it.shape)[1](Math.max(0.1, it.w), Math.max(0.1, it.h), it.adj || []));
// 자유 도형: path = { w, h, c:[["M",x,y],["L",x,y],["C",x1,y1,x2,y2,x,y],["Q",…],["Z"]] } 를 지금 크기에 맞춘다
export function scalePath(p, w, h) { const sx = w / (p.w || 1), sy = h / (p.h || 1); return p.c.map(([k, ...v]) => k + v.map((n, i) => n2(n * (i % 2 ? sy : sx))).join(" ")).join(""); }
export const LINES = { line: "선", bent: "꺾인 선", curve: "굽은 선" };
export function linePath(it) { const w = it.w, h = it.h, k = it.bend ?? 0.5; return it.line === "bent" ? `M0 0H${n2(w * k)}V${n2(h)}H${n2(w)}` : it.line === "curve" ? `M0 0C${n2(w * k)} 0 ${n2(w * k)} ${n2(h)} ${n2(w)} ${n2(h)}` : `M0 0L${n2(w)} ${n2(h)}`; }
