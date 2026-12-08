// api.ts のテスト。本物のサーバーは呼ばず、fetch の代わりの関数で「何を送ったか」「返事をどう扱うか」を確かめる
import { describe, expect, it } from "vitest";
import { ApiError, simulate, type SimulateRequest } from "./api";

const request: SimulateRequest = {
  n: 1,
  theta0: [0.5],
  omega0: [0],
  mass: [1],
  length: [1],
  g: 9.81,
  dt: 0.001,
  duration: 1,
};

function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status });
  };
  return { fn, calls };
}

describe("simulate", () => {
  it("/api/simulate に POST で JSON を送る", async () => {
    const { fn, calls } = fakeFetch(200, { t: [0] });
    await simulate(request, fn);
    expect(calls).toHaveLength(1);
    // ポート番号を書かずに /api に送る。Vite（開発）や Firebase Hosting（本番）が計算サーバーに渡すため
    expect(calls[0].url).toBe("/api/simulate");
    expect(calls[0].init.method).toBe("POST");
    expect(new Headers(calls[0].init.headers).get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0].init.body as string)).toEqual(request);
  });

  it("200 のときは結果を返す", async () => {
    const { fn } = fakeFetch(200, { t: [0, 0.017] });
    const result = await simulate(request, fn);
    expect(result.t).toEqual([0, 0.017]);
  });

  it("422 のときは、どこがまちがっているかをメッセージに入れてエラーにする", async () => {
    const { fn } = fakeFetch(422, {
      detail: [{ loc: ["body", "length", 0], msg: "Input should be greater than or equal to 0.1" }],
    });
    const error = await simulate(request, fn).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.message).toContain("length");
    expect(error.message).toContain("greater than or equal to 0.1");
  });

  it("計算サーバーが起動していないとき（proxy が 502 を返す）は、そう分かるメッセージにする", async () => {
    // 画面は /api に送り、Vite（本番は Firebase Hosting）が計算サーバーに渡す。
    // 計算サーバーが止まっていると、つなげなかった proxy が 502 などを返す
    for (const status of [502, 503, 504]) {
      const fn = async () => new Response("", { status });
      const error = await simulate(request, fn).catch((e) => e);
      expect(error.message).toContain("つながりません");
    }
  });

  it("通信そのものができないとき（オフラインなど）も ApiError にする", async () => {
    // proxy 経由なので、計算サーバーが止まっていても fetch は失敗しない（502 が返る）。
    // fetch が失敗するのは、画面のサーバーにも届かないとき（ネットワークが切れているなど）だけ
    const fn = async () => {
      throw new TypeError("Failed to fetch");
    };
    const error = await simulate(request, fn).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(0);
    expect(error.message).toContain("ネットワーク");
  });

  it("サーバーが落ちているなど JSON でない返事でもエラーにする", async () => {
    const fn = async () => new Response("Internal Server Error", { status: 500 });
    const error = await simulate(request, fn).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(500);
  });
});
