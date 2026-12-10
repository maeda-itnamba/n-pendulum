// marker.ts のテスト。先端の加速度がいちばん大きかった地点のマークに、何をいつ表示するか
import { describe, expect, it } from "vitest";
import { isMarkerVisible, labelPosition, markerLabel } from "./marker";

// API が n=1・l=1.3 m を真横から放したときに返す値（backend の test_max_tip_accel_horizontal_release_n1 と同じ条件）
const fromApi = { value: 19.62, t: 0.675, x: -0.0003, y: -1.3 };

describe("markerLabel", () => {
  it("API が返した加速度の大きさと時刻を、そのまま表示する", () => {
    expect(markerLabel({ value: 85.2468, t: 4.731, x: 0, y: 0 })).toBe("最大 85.25 m/s²（t = 4.73 秒）");
  });

  it("答えが分かる条件（2g = 19.62 m/s²）の値も正しく表示する", () => {
    expect(markerLabel(fromApi)).toContain("19.62 m/s²");
  });

  it("小さい値や0秒でも、桁をそろえて表示する", () => {
    expect(markerLabel({ value: 3, t: 0, x: 0, y: 0 })).toBe("最大 3.00 m/s²（t = 0.00 秒）");
  });
});

describe("isMarkerVisible", () => {
  // 計画で決めたこと：再生の時刻がその瞬間を過ぎてから出す（その瞬間にパッと現れるので分かりやすい）
  it("その瞬間より前は出さない", () => {
    expect(isMarkerVisible(fromApi, 0.5)).toBe(false);
  });

  it("その瞬間からあとは出す", () => {
    expect(isMarkerVisible(fromApi, 0.675)).toBe(true);
    expect(isMarkerVisible(fromApi, 10)).toBe(true);
  });
});

// スマホの幅（375px）で、マークの近くに文字を書いたときに、Canvas の端で切れないこと。
// 実際に「: 232.33 m/s²（t = 18.83 秒）」のように左端の「最大」が切れたことがあった
describe("labelPosition", () => {
  const canvas = { width: 375, height: 300 };
  const text = { width: 200, height: 16 };

  it("ふだんは ✕ の右に書き、文字の上下の中央を ✕ にそろえる", () => {
    const pos = labelPosition({ x: 50, y: 100 }, text, canvas);
    expect(pos.x).toBe(50 + 13);
    expect(pos.y).toBe(100 - 8);
  });

  it("右端からはみ出すときは左に書く", () => {
    const pos = labelPosition({ x: 300, y: 100 }, text, canvas);
    expect(pos.x).toBe(300 - 13 - 200);
  });

  it("左に書いても左端からはみ出すときは、左端から4pxの位置に収める", () => {
    // 右にも左にも入らない位置（375px の幅で、真ん中あたり）。直す前は x が負になって左が切れていた
    const pos = labelPosition({ x: 180, y: 100 }, text, canvas);
    expect(pos.x).toBe(4);
    expect(pos.x + text.width).toBeLessThanOrEqual(canvas.width - 4);
  });

  it("下の端に近いときは、下から4pxの位置に収める", () => {
    const pos = labelPosition({ x: 50, y: 298 }, text, canvas);
    expect(pos.y).toBe(300 - 16 - 4);
  });

  it("上の端に近いときは、上から4pxの位置に収める", () => {
    const pos = labelPosition({ x: 50, y: 2 }, text, canvas);
    expect(pos.y).toBe(4);
  });

  it("どこにマークがあっても、文字は Canvas の中（端から4px）に収まる", () => {
    for (let x = 0; x <= canvas.width; x += 5) {
      for (let y = 0; y <= canvas.height; y += 5) {
        const pos = labelPosition({ x, y }, text, canvas);
        expect(pos.x).toBeGreaterThanOrEqual(4);
        expect(pos.x + text.width).toBeLessThanOrEqual(canvas.width - 4);
        expect(pos.y).toBeGreaterThanOrEqual(4);
        expect(pos.y + text.height).toBeLessThanOrEqual(canvas.height - 4);
      }
    }
  });
});
