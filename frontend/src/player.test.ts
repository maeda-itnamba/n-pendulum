// player.ts のテスト。時計（今の時刻 ms）は引数で渡すので、本当に待たなくても時間の進みを試せる
import { describe, expect, it } from "vitest";
import { Player } from "./player";

describe("Player", () => {
  it("最初は止まっていて、時刻は0", () => {
    const p = new Player(10);
    expect(p.state).toBe("paused");
    expect(p.time(5000)).toBe(0);
  });

  it("再生すると、経過した時間だけ進む", () => {
    const p = new Player(10);
    p.play(1000);
    expect(p.state).toBe("playing");
    expect(p.time(3500)).toBeCloseTo(2.5);
  });

  it("停止すると、その時刻で止まり、時間がたっても進まない", () => {
    const p = new Player(10);
    p.play(0);
    p.pause(2000);
    expect(p.state).toBe("paused");
    expect(p.time(2000)).toBeCloseTo(2);
    expect(p.time(9000)).toBeCloseTo(2);
  });

  it("もう一度再生すると、止めたところから続ける", () => {
    const p = new Player(10);
    p.play(0);
    p.pause(2000);
    p.play(5000);
    expect(p.time(6000)).toBeCloseTo(3);
  });

  it("最後まで来たら、最後の時刻で止まる", () => {
    const p = new Player(10);
    p.play(0);
    expect(p.time(15000)).toBe(10);
    expect(p.state).toBe("ended");
    expect(p.time(20000)).toBe(10);
  });

  it("終わったあとに再生すると、最初から再生する", () => {
    const p = new Player(10);
    p.play(0);
    p.time(15000);
    p.play(16000);
    expect(p.state).toBe("playing");
    expect(p.time(17000)).toBeCloseTo(1);
  });

  it("リセットすると、0秒に戻って止まる", () => {
    const p = new Player(10);
    p.play(0);
    p.reset();
    expect(p.state).toBe("paused");
    expect(p.time(9000)).toBe(0);
  });

  it("再生中に再生を押しても、時刻は飛ばない", () => {
    const p = new Player(10);
    p.play(0);
    p.play(3000);
    expect(p.time(4000)).toBeCloseTo(4);
  });
});
