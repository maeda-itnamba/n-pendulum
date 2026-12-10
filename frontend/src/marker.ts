// 先端の加速度がいちばん大きかった地点（いちばん強く振り回された地点）のマーク。
// 値・時刻・位置は計算サーバーが間引く前の全ステップから探して返すので（design.md 3.4）、画面では表示だけをする

import type { SimulateResponse } from "./api";

export type MaxTipAccel = SimulateResponse["max_tip_accel"];

// 小数2桁にそろえる。桁がそろわないと、値が変わるたびに文字の幅が変わって読みにくいため
export function markerLabel(m: MaxTipAccel): string {
  return `最大 ${m.value.toFixed(2)} m/s²（t = ${m.t.toFixed(2)} 秒）`;
}

// 再生の時刻がその瞬間を過ぎてから出す。その瞬間にマークが現れるので、どこで強く振り回されたかが分かりやすい
export function isMarkerVisible(m: MaxTipAccel, time: number): boolean {
  return time >= m.t;
}

// 文字の端と Canvas の端のすき間（px）
const EDGE = 4;
// ✕ の中心から文字までの距離（px）。✕ の半径 7px に、すき間 6px を足したもの
const GAP = 13;

// マークの文字を書く位置（文字の左上の角）。p はマークの位置、text は文字の幅と高さ（どれも CSS の px）。
// ふだんは ✕ の右に書き、右端からはみ出すときは左に書く。
// それでも左端からはみ出すことがある（スマホの幅で、マークが真ん中あたりにあるとき）ので、
// 最後に x を「EDGE 〜 幅 − 文字の幅 − EDGE」に収める。下や上の端に近いときのために y も同じように収める
export function labelPosition(
  p: { x: number; y: number },
  text: { width: number; height: number },
  canvas: { width: number; height: number },
): { x: number; y: number } {
  const toLeft = p.x + GAP + text.width > canvas.width - EDGE;
  const x = toLeft ? p.x - GAP - text.width : p.x + GAP;
  const y = p.y - text.height / 2;
  return {
    x: clamp(x, EDGE, canvas.width - text.width - EDGE),
    y: clamp(y, EDGE, canvas.height - text.height - EDGE),
  };
}

// lo〜hi に収める。文字が Canvas より広くて hi < lo になるときは、文字の頭が見えるように lo（左端・上端）を優先する
function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(v, hi));
}
