// 画面で変えられる条件（入力項目）の範囲・初期値と、API に送る形への変換。
// 範囲は docs/design.md 6章と同じ。計算サーバーも同じ範囲でチェックするが、
// 画面でも先に範囲に収めておけば、まちがった値を送って 422 エラーになることがない

import type { SimulateRequest } from "./api";

export interface FieldSpec {
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number; // スライダーの1目盛り
  initial: number;
}

export const FIELDS = {
  // 角度は画面では度で扱う。ラジアンの 2.0 より 115° のほうが姿勢を想像しやすいため。
  // API に送る直前にラジアンに変える（design.md 2.1：度は表示のときだけ）
  theta: { label: "角度", unit: "°", min: -180, max: 180, step: 1, initial: 120 },
  omega: { label: "角速度", unit: "rad/s", min: -20, max: 20, step: 0.1, initial: 0 },
  length: { label: "長さ", unit: "m", min: 0.1, max: 2, step: 0.05, initial: 1 },
  mass: { label: "質量", unit: "kg", min: 0.1, max: 10, step: 0.1, initial: 1 },
  g: { label: "重力", unit: "m/s²", min: 0, max: 30, step: 0.01, initial: 9.81 },
  duration: { label: "計算する秒数", unit: "秒", min: 1, max: 60, step: 1, initial: 20 },
} satisfies Record<string, FieldSpec>;

export const N_MIN = 1;
export const N_MAX = 8;

// 時間刻みは画面では変えさせず、標準の 0.001 秒に固定する（design.md 3.3）。
// 秒数の上限 60 秒と合わせて最大 6 万ステップになり、API の上限 10 万を超えない
export const DT = 0.001;

export interface NodeParams {
  theta: number; // 度
  omega: number;
  length: number;
  mass: number;
}

export interface Params {
  n: number;
  nodes: NodeParams[];
  g: number;
  duration: number;
}

export function defaultParams(): Params {
  return {
    n: 2,
    // 3-3 と同じ、真上に近い大きな角度（約 2.0 rad と 2.5 rad）。最初から二重振り子らしい激しい動きを見せるため
    nodes: [
      { theta: 115, omega: 0, length: 1, mass: 1 },
      { theta: 143, omega: 0, length: 1, mass: 1 },
    ],
    g: FIELDS.g.initial,
    duration: FIELDS.duration.initial,
  };
}

function newNode(): NodeParams {
  return {
    theta: FIELDS.theta.initial,
    omega: FIELDS.omega.initial,
    length: FIELDS.length.initial,
    mass: FIELDS.mass.initial,
  };
}

// n を変えたとき、今の値は残し、足りない節には初期値を入れる。
// 元の配列は変えずに新しい配列を返す（呼んだ側の値が、知らないうちに変わらないように）
export function resizeNodes(nodes: NodeParams[], n: number): NodeParams[] {
  return Array.from({ length: n }, (_, i) => (i < nodes.length ? { ...nodes[i] } : newNode()));
}

// 入力欄の文字を、範囲の中の数にする。
// 範囲外なら端の値にし、数として読めないとき（空欄など）は元の値に戻す
export function parseInput(raw: string, spec: FieldSpec, previous: number): number {
  const value = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(value)) return previous;
  return Math.min(spec.max, Math.max(spec.min, value));
}

const toRadians = (deg: number) => (deg * Math.PI) / 180;

export function toRequest(p: Params): SimulateRequest {
  const nodes = resizeNodes(p.nodes, p.n);
  return {
    n: p.n,
    // 小数の計算の誤差で ±π をわずかに超えると、API の範囲チェックで 422 になるので、念のため収める
    theta0: nodes.map((x) => Math.min(Math.PI, Math.max(-Math.PI, toRadians(x.theta)))),
    omega0: nodes.map((x) => x.omega),
    length: nodes.map((x) => x.length),
    mass: nodes.map((x) => x.mass),
    g: p.g,
    dt: DT,
    duration: p.duration,
  };
}
