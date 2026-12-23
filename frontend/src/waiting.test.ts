// waiting.ts のテスト。計算を待っている間に、何を表示するか（plan.md 5-1）
import { describe, expect, it } from "vitest";
import { STARTUP_HINT_SECONDS, computingLabel } from "./waiting";

describe("computingLabel", () => {
  it("待ち始めは「計算中…」と、待っている秒数を出す", () => {
    expect(computingLabel(0)).toBe("計算中…（0秒）");
  });

  it("秒数は切り捨てて、1秒ごとに増える", () => {
    expect(computingLabel(999)).toBe("計算中…（0秒）");
    expect(computingLabel(1000)).toBe("計算中…（1秒）");
    expect(computingLabel(2999)).toBe("計算中…（2秒）");
  });

  it("3秒までは、起動の説明を出さない（いつもの計算はこの間に終わるので、余計な説明で驚かせない）", () => {
    expect(STARTUP_HINT_SECONDS).toBe(3);
    expect(computingLabel(2999)).not.toContain("起動");
  });

  it("3秒を過ぎたら、計算サーバーの起動に10秒ほどかかることを伝える", () => {
    const label = computingLabel(3000);
    expect(label).toContain("計算中…（3秒）");
    expect(label).toContain("計算サーバーが止まっていたときは、起動に10秒ほどかかります");
  });

  it("長く待っても、秒数を出し続ける", () => {
    expect(computingLabel(15_400)).toContain("（15秒）");
  });
});
