// playback.ts のテスト。API が返す約1/60秒ごとのコマから、好きな時刻の状態を作れるかを確かめる
import { describe, expect, it } from "vitest";
import { findFrame, stateAt } from "./playback";

// API の返す t と同じく、間隔が少しばらつく時刻（dt の区切りに合わせるため）
const t = [0, 0.017, 0.033, 0.05];
const theta = [
  [0, 1],
  [0.2, 1.2],
  [0.4, 1.6],
  [0.6, 2.0],
];

describe("findFrame", () => {
  it("ちょうどコマの時刻なら、そのコマで frac=0", () => {
    expect(findFrame(t, 0.033)).toEqual({ index: 2, frac: 0 });
  });

  it("コマとコマの間なら、前のコマと、どれだけ進んだかの割合を返す", () => {
    const f = findFrame(t, 0.025);
    expect(f.index).toBe(1);
    expect(f.frac).toBeCloseTo(0.5);
  });

  it("最初より前なら最初のコマ", () => {
    expect(findFrame(t, -1)).toEqual({ index: 0, frac: 0 });
  });

  it("最後より後なら最後のコマ（再生が終わったら最後の状態で止まる）", () => {
    expect(findFrame(t, 99)).toEqual({ index: 3, frac: 0 });
  });

  it("コマが1つでも動く", () => {
    expect(findFrame([0], 0.5)).toEqual({ index: 0, frac: 0 });
  });

  it("長い配列でも正しいコマを見つける（3600コマ＝60秒）", () => {
    const long = Array.from({ length: 3601 }, (_, i) => i / 60);
    const f = findFrame(long, 30.001);
    expect(f.index).toBe(1800);
    expect(f.frac).toBeCloseTo(0.06);
  });
});

describe("stateAt", () => {
  it("コマとコマのちょうど真ん中では、角度が平均になる", () => {
    const s = stateAt(t, theta, 0.025);
    expect(s[0]).toBeCloseTo(0.3);
    expect(s[1]).toBeCloseTo(1.4);
  });

  it("コマの時刻では、そのコマの角度そのもの", () => {
    expect(stateAt(t, theta, 0.017)).toEqual([0.2, 1.2]);
  });

  it("最後より後なら最後の角度", () => {
    expect(stateAt(t, theta, 10)).toEqual([0.6, 2.0]);
  });
});
