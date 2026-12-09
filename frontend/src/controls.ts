// 入力欄の部品：1つの項目を、スライダーと数値入力の組で変えられるようにする。
// スライダーはおおまかに素早く、数値入力は細かく正確に決めるのに向いているので、両方を用意する

import { parseInput, type FieldSpec } from "./params";

export interface Field {
  element: HTMLElement;
  // 外から値を入れ直す（リセットや n の変更のとき）。onChange は呼ばない
  set(value: number): void;
}

export function createField(
  id: string,
  spec: FieldSpec,
  initial: number,
  onChange: (value: number) => void,
): Field {
  let current = initial;

  const element = document.createElement("div");
  element.className = "field";

  const label = document.createElement("label");
  label.htmlFor = `${id}-number`;
  label.textContent = `${spec.label}（${spec.unit}）`;

  const slider = document.createElement("input");
  slider.type = "range";
  slider.setAttribute("aria-label", spec.label);

  const number = document.createElement("input");
  number.type = "number";
  number.id = `${id}-number`;
  // スマホで数字のキーボードを出す。小数点と − が打てるように decimal にする
  number.inputMode = "decimal";

  for (const input of [slider, number]) {
    input.min = String(spec.min);
    input.max = String(spec.max);
  }
  slider.step = String(spec.step);
  // 数値入力は目盛りに縛らず、好きな値を打てるようにする（スライダーより細かく決めたいとき用）
  number.step = "any";

  const show = (value: number) => {
    slider.value = String(value);
    number.value = String(value);
  };
  show(initial);

  const commit = (value: number) => {
    current = value;
    onChange(value);
  };

  // スライダーは範囲の外に出られないので、そのまま使う
  slider.addEventListener("input", () => {
    const value = Number(slider.value);
    number.value = slider.value;
    commit(value);
  });

  // 数値を打っている途中（input）は、範囲の中のときだけ使う。
  // 「1.5」を打つ途中の「1.」や、範囲外の数で振り子が変な形になるのを避けるため
  number.addEventListener("input", () => {
    const value = Number(number.value);
    if (number.value.trim() === "" || !Number.isFinite(value)) return;
    if (value < spec.min || value > spec.max) return;
    slider.value = number.value;
    commit(value);
  });

  // 入力欄を離れたとき（change）に、範囲外なら端の値に、読めなければ元の値に直す。
  // これで「範囲外の値は入力できない」を守る
  number.addEventListener("change", () => {
    const value = parseInput(number.value, spec, current);
    show(value);
    if (value !== current) commit(value);
  });

  const inputs = document.createElement("div");
  inputs.className = "field-inputs";
  inputs.append(slider, number);
  element.append(label, inputs);

  return {
    element,
    set(value: number) {
      current = value;
      show(value);
    },
  };
}
