// 計算サーバーの API（POST /api/simulate）の型と、呼び出す関数。形は docs/design.md 7章と同じ

export interface SimulateRequest {
  n: number;
  theta0: number[]; // rad。真下が 0、反時計回りが正
  omega0: number[]; // rad/s
  mass: number[]; // kg
  length: number[]; // m
  g: number; // m/s²
  dt: number; // s
  duration: number; // s
}

export interface SimulateResponse {
  t: number[]; // 約1/60秒ごとの時刻
  theta: number[][]; // 時刻ごとに n 個
  omega: number[][];
  energy: number[];
  tip_accel: number[];
  max_tip_accel: { value: number; t: number; x: number; y: number };
  energy_drift: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

// fetchFn を引数にしているのは、テストで本物のサーバーの代わりに偽物を渡せるようにするため
export async function simulate(
  req: SimulateRequest,
  fetchFn: FetchFn = (url, init) => fetch(url, init),
): Promise<SimulateResponse> {
  // ポート番号を書かず、画面と同じ場所の /api に送る。
  // 開発では Vite が、本番では Firebase Hosting が計算サーバーに渡す（vite.config.ts）
  let res: Response;
  try {
    res = await fetchFn("/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
    });
  } catch {
    // proxy 経由なので、計算サーバーが止まっていても fetch は失敗せず、502〜504 が返る（下の errorMessage）。
    // fetch そのものが失敗するのは、画面のサーバーにも届かないとき（ネットワークが切れているなど）だけ。
    // 呼ぶ側が場合分けしなくて済むように、これも ApiError にそろえる（ステータスコードがないので 0）
    throw new ApiError("通信できませんでした。ネットワークにつながっているか確かめてください", 0);
  }
  if (!res.ok) {
    throw new ApiError(await errorMessage(res), res.status);
  }
  return (await res.json()) as SimulateResponse;
}

// 422 のときは、計算サーバーが「どこが（loc）・なぜ（msg）」を返すので（design.md 7.3）、読める文にする。
// サーバーが落ちたときなどは JSON が返らないので、ステータスコードだけを出す
async function errorMessage(res: Response): Promise<string> {
  // 画面は /api を proxy 経由で呼ぶので、計算サーバーが止まっていても fetch 自体は失敗しない。
  // つなげなかった proxy が 502〜504 を返すので、それを「つながらない」と言いかえる
  if ([502, 503, 504].includes(res.status)) {
    return `計算サーバーにつながりません。起動しているか確かめてください（${res.status}）`;
  }
  try {
    const body = await res.json();
    if (Array.isArray(body.detail)) {
      return body.detail
        .map((d: { loc: (string | number)[]; msg: string }) => `${d.loc.slice(1).join(".")}: ${d.msg}`)
        .join("\n");
    }
  } catch {
    // JSON でなかったときは、下のメッセージにする
  }
  return `計算サーバーでエラーが起きました（${res.status}）`;
}
