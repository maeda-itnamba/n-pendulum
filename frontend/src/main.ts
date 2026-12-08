// 画面の入り口。3-3 では決まった条件で計算サーバーを呼び、結果を再生する。
// 条件を変える画面と、再生・停止・リセットのボタンは 3-4 で作る

import { ApiError, simulate, type SimulateRequest, type SimulateResponse } from "./api";
import { fitViewport } from "./geometry";
import { stateAt } from "./playback";
import { drawPendulum, type Colors } from "./renderer";
import "./style.css";

// 3-3 で使う決まった条件。真上に近い大きな角度にして、二重振り子らしい激しい動きにする
const REQUEST: SimulateRequest = {
  n: 2,
  theta0: [2.0, 2.5],
  omega0: [0, 0],
  mass: [1, 1],
  length: [1, 1],
  g: 9.81,
  dt: 0.001,
  duration: 20,
};

const canvas = document.querySelector<HTMLCanvasElement>("#stage")!;
const status = document.querySelector<HTMLElement>("#status")!;
const ctx = canvas.getContext("2d")!;

// 色は CSS の変数から読む。明るい画面と暗い画面の切りかえを CSS だけで済ませるため
function readColors(): Colors {
  const css = getComputedStyle(document.documentElement);
  return {
    rod: css.getPropertyValue("--rod").trim(),
    bob: css.getPropertyValue("--bob").trim(),
    pivot: css.getPropertyValue("--pivot").trim(),
  };
}

// Canvas の中の画素数を、表示の大きさ × 画面の解像度（devicePixelRatio）に合わせる。
// 合わせないと、スマホや高解像度の画面で線がぼやけるため。
// 描くときは CSS の px で考えられるように、拡大を ctx に設定しておく
function resizeCanvas(): { width: number; height: number } {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width: rect.width, height: rect.height };
}

function play(result: SimulateResponse): void {
  const totalLength = REQUEST.length.reduce((a, b) => a + b, 0);
  const lastTime = result.t[result.t.length - 1];
  let size = resizeCanvas();
  let colors = readColors();
  window.addEventListener("resize", () => (size = resizeCanvas()));
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => (colors = readColors()));

  let start: number | null = null;
  let drawn = 0;

  const frame = (now: number) => {
    // 最初に描いた瞬間を 0 秒とし、そこからの本当の経過時間で状態を決める（playback.ts の説明を参照）
    start ??= now;
    const time = Math.min((now - start) / 1000, lastTime);
    const theta = stateAt(result.t, result.theta, time);

    ctx.clearRect(0, 0, size.width, size.height);
    drawPendulum(ctx, theta, REQUEST.length, REQUEST.mass, fitViewport(totalLength, size.width, size.height), colors);
    status.textContent = `t = ${time.toFixed(2)} 秒 / ${lastTime.toFixed(0)} 秒`;
    // 描いた回数を記録しておく。なめらかに動いているか（1秒に何回描けたか）を確かめるときに使う
    canvas.dataset.drawn = String(++drawn);

    if (time < lastTime) requestAnimationFrame(frame);
    else status.textContent += "（終わり）";
  };
  requestAnimationFrame(frame);
}

async function main(): Promise<void> {
  status.textContent = "計算中…";
  try {
    play(await simulate(REQUEST));
  } catch (e) {
    // simulate() は、計算サーバーが止まっているとき（502〜504）も、通信できないときも ApiError にして、
    // 読めるメッセージを入れてくれる（api.ts）。それ以外の例外は、画面のプログラムのまちがい
    status.textContent =
      e instanceof ApiError ? `エラー：${e.message}` : `画面のエラー：${String(e)}`;
  }
}

main();
