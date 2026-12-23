// Canvas に振り子を描く。位置の計算は geometry.ts に任せ、ここでは「どう描くか」だけを書く

import { bobPositions, toCanvas, type Viewport } from "./geometry";
import { labelPosition } from "./marker";
import type { TrailPoint } from "./trail";

export interface Colors {
  rod: string;
  bob: string;
  pivot: string;
  trail: string;
  mark: string;
  text: string;
  background: string;
}

// おもりの半径（px）。質量に比例させると重いおもりが大きくなりすぎるので、
// 体積が質量に比例すると考えて 3 乗根にする（m=1 で基準の大きさ、m=10 で約2.2倍）。
// 基準の大きさは、振り子を描く円（短い辺の半分の 90%）の 4% にする。
// 棒の長さで決めると、長さを変えただけでおもりの大きさまで変わり、質量が変わったように見えてしまうため（plan.md 5-2）
function bobRadius(mass: number, vp: Viewport): number {
  const base = Math.max(4, Math.min(14, Math.min(vp.originX, vp.originY) * 0.9 * 0.04));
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
    ctx.arc(b.x, b.y, bobRadius(mass[j], vp), 0, Math.PI * 2);
    ctx.fill();
  });
}

// 先端の軌跡。点と点を結ぶ短い線を、それぞれの濃さ（alpha）で描く。
// 線全体を1本で描くと濃さを途中で変えられないので、区切って描いている
export function drawTrail(ctx: CanvasRenderingContext2D, points: TrailPoint[], vp: Viewport, color: string): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  // 端を丸くすると、短い線のつなぎ目で丸が重なって濃くなり、薄い部分が点線のように見える。そのため平らにする
  ctx.lineCap = "butt";
  for (let i = 1; i < points.length; i++) {
    const a = toCanvas(points[i - 1], vp);
    const b = toCanvas(points[i], vp);
    ctx.globalAlpha = points[i].alpha;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}

// マークの文字の大きさ（px）と、1行の高さ（px）。
// 高さは文字の大きさより少し大きくして、縁取り（線の幅 4px の半分）や「g」のような下に出る部分も端で切れないようにする
const FONT_SIZE = 13;
const LABEL_HEIGHT = 17;

// 先端の加速度がいちばん大きかった地点の ✕ マークと、その横の文字
export function drawMarker(
  ctx: CanvasRenderingContext2D,
  at: { x: number; y: number },
  label: string,
  vp: Viewport,
  canvasSize: { width: number; height: number },
  colors: Colors,
): void {
  const p = toCanvas(at, vp);
  const r = 7;
  ctx.save();
  ctx.strokeStyle = colors.mark;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(p.x - r, p.y - r);
  ctx.lineTo(p.x + r, p.y + r);
  ctx.moveTo(p.x + r, p.y - r);
  ctx.lineTo(p.x - r, p.y + r);
  ctx.stroke();

  // 文字の位置は labelPosition が決める（右に書けなければ左、それでも端からはみ出すなら Canvas の中に収める）。
  // 位置の決め方をテストできるように、描く処理と分けている
  ctx.font = `${FONT_SIZE}px system-ui, -apple-system, 'Hiragino Sans', 'Noto Sans JP', sans-serif`;
  ctx.textBaseline = "top";
  const width = ctx.measureText(label).width;
  const { x, y } = labelPosition(p, { width, height: LABEL_HEIGHT }, canvasSize);
  // 軌跡や棒と重なっても読めるように、文字の後ろに背景と同じ色の縁取りを付ける
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = colors.background;
  ctx.strokeText(label, x, y);
  ctx.fillStyle = colors.text;
  ctx.fillText(label, x, y);
  ctx.restore();
}
