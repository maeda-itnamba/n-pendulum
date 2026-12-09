// @vitest-environment jsdom
// controls.ts のテスト。jsdom（テスト用の仮のブラウザ）の上で入力欄を作り、人が操作したのと同じイベントを起こす
import { describe, expect, it } from "vitest";
import { createField } from "./controls";
import { FIELDS } from "./params";

function setup(initial = 1) {
  const changes: number[] = [];
  const field = createField("len", FIELDS.length, initial, (v) => changes.push(v)); // 0.1〜2
  document.body.replaceChildren(field.element);
  const slider = field.element.querySelector<HTMLInputElement>('input[type="range"]')!;
  const number = field.element.querySelector<HTMLInputElement>('input[type="number"]')!;
  return { field, slider, number, changes };
}

function type(input: HTMLInputElement, value: string, event: "input" | "change") {
  input.value = value;
  input.dispatchEvent(new Event(event, { bubbles: true }));
}

describe("createField", () => {
  it("スライダーと数値入力の両方に、範囲と初期値が入っている", () => {
    const { slider, number } = setup(1.5);
    for (const input of [slider, number]) {
      expect(input.min).toBe("0.1");
      expect(input.max).toBe("2");
      expect(Number(input.value)).toBe(1.5);
    }
  });

  it("項目名と単位が表示され、入力欄とラベルがつながっている", () => {
    const { field, number } = setup();
    expect(field.element.textContent).toContain("長さ");
    expect(field.element.textContent).toContain("m");
    // ラベルを押すと入力欄に移れる（スマホで押しやすくするため）
    const label = field.element.querySelector("label")!;
    expect(label.htmlFor).toBe(number.id);
  });

  it("スライダーを動かすと、数値入力も変わり、新しい値が知らされる", () => {
    const { slider, number, changes } = setup();
    type(slider, "1.25", "input");
    expect(Number(number.value)).toBe(1.25);
    expect(changes).toEqual([1.25]);
  });

  it("数値を打つと、スライダーも変わり、新しい値が知らされる", () => {
    const { slider, number, changes } = setup();
    type(number, "0.7", "input");
    expect(Number(slider.value)).toBe(0.7);
    expect(changes).toEqual([0.7]);
  });

  it("範囲外の数を打っている途中は、値として使わない", () => {
    const { number, changes } = setup();
    type(number, "5", "input");
    expect(changes).toEqual([]);
  });

  it("範囲外の数は、入力欄を離れたときに範囲の端に直る", () => {
    const { slider, number, changes } = setup();
    type(number, "5", "change");
    expect(number.value).toBe("2");
    expect(slider.value).toBe("2");
    expect(changes).toEqual([2]);
  });

  it("空欄のまま離れると、元の値に戻る", () => {
    const { number, changes } = setup(1.2);
    type(number, "", "change");
    expect(Number(number.value)).toBe(1.2);
    expect(changes).toEqual([]);
  });

  it("外から値を入れ直せる（リセットや n の変更のとき）", () => {
    const { field, slider, number, changes } = setup();
    field.set(0.4);
    expect(Number(slider.value)).toBe(0.4);
    expect(Number(number.value)).toBe(0.4);
    expect(changes).toEqual([]); // 外から入れたときは知らせない（知らせると、また外が反応して繰り返すため）
  });
});
