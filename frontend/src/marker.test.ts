// marker.ts のテスト。先端の加速度がいちばん大きかった地点のマークに、何をいつ表示するか
import { describe, expect, it } from "vitest";
import { isMarkerVisible, markerLabel } from "./marker";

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
