// 向きは docs/design.md 2.1 の約束：支点が原点、x は右が正、y は上が正、θ は真下が 0 で反時計回りが正

export interface Point {
  x: number;
  y: number;
}

// 物理の座標（m）を Canvas の座標（px）に変えるための情報
export interface Viewport {
  originX: number; // 支点の Canvas 上の位置
  originY: number;
  scale: number; // 1 m が何 px か
}

// 各おもりの位置（m）。design.md 2.2 の xi = Σ lj sin θj、yi = −Σ lj cos θj を、前から順に足していく
export function bobPositions(theta: number[], length: number[]): Point[] {
  const points: Point[] = [];
  let x = 0;
  let y = 0;
  for (let j = 0; j < theta.length; j++) {
    x += length[j] * Math.sin(theta[j]);
    y -= length[j] * Math.cos(theta[j]);
    points.push({ x, y });
  }
  return points;
}

// 支点を真ん中に置き、棒の長さの合計 totalLength を半径とする円が Canvas に収まる拡大率を決める。
// 振り子は支点の周りを一周できるので、上にも下にも同じだけ余白が要る。
// 短い辺の半分の 90% を使うのは、おもりの丸が端で切れないように少し余白を残すため
export function fitViewport(totalLength: number, width: number, height: number): Viewport {
  return {
    originX: width / 2,
    originY: height / 2,
    scale: (Math.min(width, height) / 2) * 0.9 / totalLength,
  };
}

// n 個の節を、どれもいちばん長く（maxLength）したときがちょうど収まる拡大率にする（plan.md 5-2）。
// 今の長さの合計で拡大率を決めると、n=1 で 0.5 m も 2 m も同じ大きさに見え、長さを変えた手ごたえがない。
// 拡大率を n だけで決めれば、長さを変えると振り子の大きさが変わり、いちばん長くしても画面からはみ出さない
export function viewportForNodes(n: number, maxLength: number, width: number, height: number): Viewport {
  return fitViewport(n * maxLength, width, height);
}

// Canvas は y が下向きなので、物理の y（上が正）の符号を反対にする（design.md 2.1）
export function toCanvas(p: Point, vp: Viewport): Point {
  return { x: vp.originX + p.x * vp.scale, y: vp.originY - p.y * vp.scale };
}
