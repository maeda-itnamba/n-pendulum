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
