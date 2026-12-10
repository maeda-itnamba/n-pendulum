// 先端の通った跡（軌跡）の点を作る。
// 描いた跡をためておくのではなく、API が返したコマから毎回作り直す。
// こうすると、停止・リセット・再生し直しのどれでも、軌跡がずれたり古い跡が残ったりしない

import { bobPositions } from "./geometry";
import { findFrame, stateAt } from "./playback";

// 何秒前までの跡を残すか。長すぎると n=8 のとき線がからまって見にくく、短すぎると形が分かりにくいため 2 秒にした
export const TRAIL_SECONDS = 2;

export interface TrailPoint {
  x: number; // 物理の座標（m）
  y: number;
  alpha: number; // 濃さ。今の点が 1 で、span 秒前に近づくほど 0 に近づく
}

export function buildTrail(
  t: number[],
  theta: number[][],
  length: number[],
  time: number,
  span: number = TRAIL_SECONDS,
): TrailPoint[] {
  if (time <= t[0]) return []; // まだ動いていないので跡はない

  const tip = (th: number[]) => bobPositions(th, length).at(-1)!;
  const point = (th: number[], at: number): TrailPoint => ({
    ...tip(th),
    alpha: 1 - (time - at) / span,
  });

  const from = time - span;
  const points: TrailPoint[] = [];
  // span 秒前の位置から探し始める。60秒で3600コマあるので、毎回最初から見ると無駄が大きいため
  for (let i = findFrame(t, from).index; i < t.length && t[i] <= time; i++) {
    if (t[i] > from) points.push(point(theta[i], t[i]));
  }
  // 今の時刻がコマとコマの間なら、最後に今の位置（補間した点）を足す。足さないと、おもりと跡の先が離れて見える
  if (points.length === 0 || t[findFrame(t, time).index] !== time) {
    points.push(point(stateAt(t, theta, time), time));
  }
  return points;
}
