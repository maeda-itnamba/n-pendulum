// Canvas に振り子を描く。位置の計算は geometry.ts に任せ、ここでは「どう描くか」だけを書く

import { bobPositions, toCanvas, type Viewport } from "./geometry";

export interface Colors {
  rod: string;
  bob: string;
  pivot: string;
}

// おもりの半径（px）。質量に比例させると重いおもりが大きくなりすぎるので、
// 体積が質量に比例すると考えて 3 乗根にする（m=1 で基準の大きさ、m=10 で約2.2倍）
function bobRadius(mass: number, vp: Viewport, totalLength: number): number {
  const base = Math.max(4, Math.min(14, vp.scale * totalLength * 0.04));
  return base * Math.cbrt(mass);
}

export function drawPendulum(
  ctx: CanvasRenderingContext2D,
  theta: number[],
  length: number[],
  mass: number[],
  vp: Viewport,
  colors: Colors,
): void {
  const totalLength = length.reduce((a, b) => a + b, 0);
  const pivot = toCanvas({ x: 0, y: 0 }, vp);
  const bobs = bobPositions(theta, length).map((p) => toCanvas(p, vp));

  // 棒：支点から順に、おもりどうしを線でつなぐ
  ctx.strokeStyle = colors.rod;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  for (const b of bobs) ctx.lineTo(b.x, b.y);
  ctx.stroke();

  // 支点
  ctx.fillStyle = colors.pivot;
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // おもり：棒の上に重ねて描く（棒より後に描くと手前に見える）
  ctx.fillStyle = colors.bob;
  bobs.forEach((b, j) => {
    ctx.beginPath();
    ctx.arc(b.x, b.y, bobRadius(mass[j], vp, totalLength), 0, Math.PI * 2);
    ctx.fill();
  });
}
