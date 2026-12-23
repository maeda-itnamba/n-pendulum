// geometry.ts のテスト。向きは docs/design.md 2.1・2.2 の約束（真下が θ=0、反時計回りが正、y は上が正）
import { describe, expect, it } from "vitest";
import { bobPositions, fitViewport, toCanvas, viewportForNodes } from "./geometry";

describe("bobPositions", () => {
  it("θ=0 なら真下にぶら下がる", () => {
    const [p] = bobPositions([0], [1.5]);
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(-1.5);
  });

  it("θ=π/2 なら右を向く（反時計回りが正）", () => {
    const [p] = bobPositions([Math.PI / 2], [1]);
    expect(p.x).toBeCloseTo(1);
    expect(p.y).toBeCloseTo(0);
  });

  it("2節目は1節目のおもりの先につながる", () => {
    // 1節目は右向き、2節目は真下 → 先端は (1, -2)。バックエンドの test_tip_position と同じ条件
    const [p1, p2] = bobPositions([Math.PI / 2, 0], [1, 2]);
    expect(p1.x).toBeCloseTo(1);
    expect(p1.y).toBeCloseTo(0);
    expect(p2.x).toBeCloseTo(1);
    expect(p2.y).toBeCloseTo(-2);
  });

  it("n 個の位置を返す", () => {
    expect(bobPositions([0.1, 0.2, 0.3], [1, 1, 1])).toHaveLength(3);
  });
});

describe("fitViewport と toCanvas", () => {
  it("支点を Canvas の真ん中に置く", () => {
    const vp = fitViewport(2, 400, 300);
    const c = toCanvas({ x: 0, y: 0 }, vp);
    expect(c.x).toBeCloseTo(200);
    expect(c.y).toBeCloseTo(150);
  });

  it("物理の y（上が正）を Canvas の y（下が正）に反転する", () => {
    const vp = fitViewport(1, 400, 400);
    const below = toCanvas({ x: 0, y: -1 }, vp);
    const right = toCanvas({ x: 1, y: 0 }, vp);
    expect(below.y).toBeGreaterThan(200); // 下にある点は、Canvas では y が大きい
    expect(right.x).toBeGreaterThan(200);
  });

  it("棒をまっすぐ伸ばしても、どの向きでも Canvas からはみ出さない", () => {
    // 振り子は支点の周りを一周できるので、棒の長さの合計を半径とする円が収まればよい
    const total = 3;
    const vp = fitViewport(total, 600, 300);
    for (const [x, y] of [[total, 0], [-total, 0], [0, total], [0, -total]]) {
      const c = toCanvas({ x, y }, vp);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThanOrEqual(600);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeLessThanOrEqual(300);
    }
  });

  it("短い辺の 90% を使い切る（小さくなりすぎない）", () => {
    const vp = fitViewport(2, 600, 300);
    expect(vp.scale * 2).toBeCloseTo(150 * 0.9);
  });
});

// plan.md 5-2：拡大率を「今の長さの合計」ではなく「その n でいちばん長くしたとき」で決める。
// 今の長さで決めると、n=1 で 0.5 m と 2 m が同じ大きさに見えてしまうため
describe("viewportForNodes", () => {
  const MAX_LENGTH = 2; // 入力欄の長さの上限（params.ts の FIELDS.length.max）
  const tipDistance = (length: number[], n: number) => {
    const vp = viewportForNodes(n, MAX_LENGTH, 400, 400);
    const tip = toCanvas(bobPositions(Array(n).fill(0), length)[n - 1], vp);
    const pivot = toCanvas({ x: 0, y: 0 }, vp);
    return Math.hypot(tip.x - pivot.x, tip.y - pivot.y);
  };

  it("n=1 で長さを 0.5 m から 2 m にすると、画面の上でも 4 倍の長さに描かれる", () => {
    expect(tipDistance([2], 1) / tipDistance([0.5], 1)).toBeCloseTo(4);
  });

  it("n が同じなら、拡大率は長さによらない", () => {
    expect(tipDistance([1, 1], 2)).toBeCloseTo(2 * tipDistance([0.5, 0.5], 2));
  });

  it("どの n でも、すべての節をいちばん長くしてまっすぐ伸ばしたとき、ちょうど画面に収まる", () => {
    for (let n = 1; n <= 8; n++) {
      const total = n * MAX_LENGTH;
      const vp = viewportForNodes(n, MAX_LENGTH, 600, 300);
      for (const [x, y] of [[total, 0], [-total, 0], [0, total], [0, -total]]) {
        const c = toCanvas({ x, y }, vp);
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.x).toBeLessThanOrEqual(600);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.y).toBeLessThanOrEqual(300);
      }
      // 小さくなりすぎない：短い辺の半分の 90% を使い切る
      expect(vp.scale * total).toBeCloseTo(150 * 0.9);
    }
  });
});
