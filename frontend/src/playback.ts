// 再生：経過時間から、表示する状態を作る
// API は約1/60秒ごとのコマを返すが、画面の書きかえは1秒に60回とは限らない（120 Hz のモニターや、重くて遅れるとき）。
// そこで「何コマ目を出すか」ではなく「今が何秒か」から状態を求める。こうすると、
// 書きかえの回数が変わっても、振り子が速くなったり遅くなったりしない

export interface FramePosition {
  index: number; // time の直前にあるコマの番号
  frac: number; // 次のコマまでのうち、どれだけ進んだか（0〜1）
}

// t は小さい順に並んでいるので、二分探索で探す。60秒で3600コマあり、毎回前から探すと無駄が大きいため
export function findFrame(t: number[], time: number): FramePosition {
  const last = t.length - 1;
  if (time <= t[0]) return { index: 0, frac: 0 };
  if (time >= t[last]) return { index: last, frac: 0 };

  // t[lo] <= time < t[hi] を保ちながら、範囲を半分ずつ狭める
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t[mid] <= time) lo = mid;
    else hi = mid;
  }
  return { index: lo, frac: (time - t[lo]) / (t[hi] - t[lo]) };
}

// time 秒の角度。コマとコマの間は、直線で補間する
// 計算サーバーは角度を −π〜π に折り返さずに返すので（design.md 2.1）、
// π をまたいでも値が飛ばず、そのまま補間してよい
export function stateAt(t: number[], theta: number[][], time: number): number[] {
  const { index, frac } = findFrame(t, time);
  if (frac === 0) return theta[index];
  const a = theta[index];
  const b = theta[index + 1];
  return a.map((v, j) => v + (b[j] - v) * frac);
}
