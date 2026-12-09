// params.ts のテスト。入力の範囲は docs/design.md 6章と同じ（角度だけ、画面では度で扱う）
import { describe, expect, it } from "vitest";
import {
  DT,
  FIELDS,
  defaultParams,
  parseInput,
  resizeNodes,
  toRequest,
  type NodeParams,
} from "./params";

describe("FIELDS（入力の範囲）", () => {
  it("design.md 6章の範囲と同じ", () => {
    expect([FIELDS.theta.min, FIELDS.theta.max]).toEqual([-180, 180]); // 度。ラジアンなら −π〜π
    expect([FIELDS.omega.min, FIELDS.omega.max]).toEqual([-20, 20]);
    expect([FIELDS.length.min, FIELDS.length.max]).toEqual([0.1, 2]);
    expect([FIELDS.mass.min, FIELDS.mass.max]).toEqual([0.1, 10]);
    expect([FIELDS.g.min, FIELDS.g.max]).toEqual([0, 30]);
    expect([FIELDS.duration.min, FIELDS.duration.max]).toEqual([1, 60]);
  });

  it("初期値がどれも範囲の中にある", () => {
    for (const f of Object.values(FIELDS)) {
      expect(f.initial).toBeGreaterThanOrEqual(f.min);
      expect(f.initial).toBeLessThanOrEqual(f.max);
    }
  });

  it("いちばん長い秒数でも、計算ステップ数が API の上限（10万）を超えない", () => {
    expect(Math.round(FIELDS.duration.max / DT)).toBeLessThanOrEqual(100_000);
  });
});

describe("parseInput（入力された文字を、範囲の中の数にする）", () => {
  const spec = FIELDS.length; // 0.1〜2

  it("範囲の中の数はそのまま", () => {
    expect(parseInput("1.5", spec, 1)).toBe(1.5);
  });

  it("大きすぎる数は上の端に、小さすぎる数は下の端にする", () => {
    expect(parseInput("5", spec, 1)).toBe(2);
    expect(parseInput("-3", spec, 1)).toBe(0.1);
  });

  it("空欄や数でない文字なら、元の値に戻す", () => {
    expect(parseInput("", spec, 1.2)).toBe(1.2);
    expect(parseInput("abc", spec, 1.2)).toBe(1.2);
    expect(parseInput("Infinity", spec, 1.2)).toBe(1.2);
  });
});

describe("resizeNodes（n を変えたときの節の増減）", () => {
  const nodes: NodeParams[] = [
    { theta: 10, omega: 1, length: 0.5, mass: 2 },
    { theta: 20, omega: 2, length: 0.6, mass: 3 },
  ];

  it("増やすと、今の値は残り、増えた節には初期値が入る", () => {
    const r = resizeNodes(nodes, 4);
    expect(r).toHaveLength(4);
    expect(r.slice(0, 2)).toEqual(nodes);
    expect(r[3]).toEqual({
      theta: FIELDS.theta.initial,
      omega: FIELDS.omega.initial,
      length: FIELDS.length.initial,
      mass: FIELDS.mass.initial,
    });
  });

  it("減らすと、先端側の節が消える", () => {
    expect(resizeNodes(nodes, 1)).toEqual([nodes[0]]);
  });

  it("元の配列は変えない（変えると、呼んだ側の値が知らないうちに変わってしまうため）", () => {
    resizeNodes(nodes, 4);
    expect(nodes).toHaveLength(2);
  });
});

describe("toRequest（API に送る形にする）", () => {
  it("度をラジアンにし、節ごとの値を配列にまとめる", () => {
    const p = { ...defaultParams(), n: 2, nodes: resizeNodes([], 2) };
    p.nodes[0] = { theta: 90, omega: 1, length: 0.5, mass: 2 };
    p.nodes[1] = { theta: -45, omega: 0, length: 1, mass: 1 };
    const req = toRequest(p);
    expect(req.n).toBe(2);
    expect(req.theta0[0]).toBeCloseTo(Math.PI / 2);
    expect(req.theta0[1]).toBeCloseTo(-Math.PI / 4);
    expect(req.omega0).toEqual([1, 0]);
    expect(req.length).toEqual([0.5, 1]);
    expect(req.mass).toEqual([2, 1]);
    expect(req.dt).toBe(DT);
  });

  it("±180° は、API の範囲（±π）からはみ出さない", () => {
    const p = { ...defaultParams(), n: 2, nodes: resizeNodes([], 2) };
    p.nodes[0].theta = 180;
    p.nodes[1].theta = -180;
    const req = toRequest(p);
    expect(req.theta0[0]).toBeLessThanOrEqual(Math.PI);
    expect(req.theta0[1]).toBeGreaterThanOrEqual(-Math.PI);
  });

  it("配列の長さは n にそろえる", () => {
    const req = toRequest({ ...defaultParams(), n: 3, nodes: resizeNodes([], 3) });
    for (const key of ["theta0", "omega0", "length", "mass"] as const) {
      expect(req[key]).toHaveLength(3);
    }
  });
});

describe("defaultParams", () => {
  it("最初は二重振り子（3-3 と同じ、真上に近い角度）", () => {
    const p = defaultParams();
    expect(p.n).toBe(2);
    expect(p.nodes).toHaveLength(2);
    expect(toRequest(p).theta0[0]).toBeCloseTo(2.0, 1);
  });
});
