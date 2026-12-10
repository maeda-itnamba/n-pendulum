// trail.ts のテスト。先端の通った跡を、今の時刻から決まった秒数前までの点で作り、古い点ほど薄くする
import { describe, expect, it } from "vitest";
import { bobPositions } from "./geometry";
import { TRAIL_SECONDS, buildTrail } from "./trail";

// 分かりやすいように、1秒ごとのコマにする（本物は約1/60秒ごと）
const t = Array.from({ length: 11 }, (_, i) => i); // 0, 1, …, 10 秒
const theta = t.map((s) => [0.1 * s, -0.2 * s]); // n=2
const length = [1, 0.5];
const tipAt = (th: number[]) => bobPositions(th, length).at(-1)!;

describe("buildTrail", () => {
  it("軌跡の長さは2秒（計画で決めた値）", () => {
    expect(TRAIL_SECONDS).toBe(2);
  });

  it("0秒のときは、まだ跡がない", () => {
    expect(buildTrail(t, theta, length, 0, 3)).toEqual([]);
  });

  it("今の時刻から span 秒前までのコマだけを、古い順に並べる", () => {
    // 5秒のとき、span=3 なら 2秒より後の 3, 4, 5 秒のコマ
    const trail = buildTrail(t, theta, length, 5, 3);
    expect(trail).toHaveLength(3);
    trail.forEach((p, i) => {
      const tip = tipAt(theta[3 + i]);
      expect(p.x).toBeCloseTo(tip.x);
      expect(p.y).toBeCloseTo(tip.y);
    });
  });

  it("古い点ほど薄く、今の点がいちばん濃い（alpha = 1）", () => {
    const trail = buildTrail(t, theta, length, 5, 3);
    const alphas = trail.map((p) => p.alpha);
    expect(alphas.at(-1)).toBe(1);
    for (let i = 1; i < alphas.length; i++) expect(alphas[i]).toBeGreaterThan(alphas[i - 1]);
    // 3秒のコマは、今（5秒）から2秒前。span=3 なので、残りは 1 − 2/3
    expect(alphas[0]).toBeCloseTo(1 / 3);
  });

  it("コマとコマの間の時刻では、最後に今の位置（補間した点）を足す", () => {
    const trail = buildTrail(t, theta, length, 4.5, 3);
    // 1.5秒より後の 2, 3, 4 秒のコマ ＋ 今（4.5秒）の点
    expect(trail).toHaveLength(4);
    const now = trail.at(-1)!;
    const tip = tipAt([0.45, -0.9]); // 4秒と5秒のコマのちょうど真ん中の角度
    expect(now.x).toBeCloseTo(tip.x);
    expect(now.y).toBeCloseTo(tip.y);
    expect(now.alpha).toBe(1);
  });

  it("どの点も、薄さは 0 より大きく 1 以下", () => {
    for (const p of buildTrail(t, theta, length, 7.3, 2)) {
      expect(p.alpha).toBeGreaterThan(0);
      expect(p.alpha).toBeLessThanOrEqual(1);
    }
  });
});
