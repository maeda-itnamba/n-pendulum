// redraw.ts のテスト。止まっているときは描かず、何かが変わったときだけ1回描く（plan.md 5-3）
import { describe, expect, it } from "vitest";
import { Redraw } from "./redraw";

describe("Redraw", () => {
  it("ページを開いた最初のコマは描く（まだ何も描いていないため）", () => {
    expect(new Redraw().shouldDraw(false)).toBe(true);
  });

  it("止まっているときは、一度描いたら、次のコマからは描かない", () => {
    const r = new Redraw();
    r.shouldDraw(false);
    expect(r.shouldDraw(false)).toBe(false);
    expect(r.shouldDraw(false)).toBe(false);
  });

  it("止まっていても、何かが変わったら（request）、次のコマで1回だけ描く", () => {
    const r = new Redraw();
    r.shouldDraw(false);
    r.request();
    expect(r.shouldDraw(false)).toBe(true);
    expect(r.shouldDraw(false)).toBe(false);
  });

  it("同じコマの間に何回 request しても、描くのは1回", () => {
    const r = new Redraw();
    r.shouldDraw(false);
    r.request();
    r.request();
    expect(r.shouldDraw(false)).toBe(true);
    expect(r.shouldDraw(false)).toBe(false);
  });

  it("再生中は、毎コマ描く", () => {
    const r = new Redraw();
    for (let i = 0; i < 5; i++) expect(r.shouldDraw(true)).toBe(true);
  });

  it("再生から止まったときは、request があれば最後の姿勢を1回描き、そのあとは描かない", () => {
    const r = new Redraw();
    r.shouldDraw(true);
    r.request(); // 停止ボタン、または再生が最後まで来た
    expect(r.shouldDraw(false)).toBe(true);
    expect(r.shouldDraw(false)).toBe(false);
  });
});
