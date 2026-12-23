// 画面の入り口。条件の入力欄・再生ボタン・Canvas をつなぐ。
//
// 流れ：
// 1. 値を変えると、計算結果を捨てて止め、新しい条件の最初の姿勢（t = 0）をすぐ描く
// 2. 「再生」で、条件が変わっていれば計算サーバーに計算を頼み、届いたら再生する
//    （1回の計算に最大で約6秒かかるので、値を動かすたびには計算しない）
// 3. 「停止」でその場で止め、「リセット」で 0 秒に戻して止める

import { ApiError, simulate, type SimulateRequest, type SimulateResponse } from "./api";
import { createField, type Field } from "./controls";
import { viewportForNodes } from "./geometry";
import { FIELDS, N_MAX, N_MIN, defaultParams, resizeNodes, toRequest, type NodeParams } from "./params";
import { stateAt } from "./playback";
import { Player } from "./player";
import { isMarkerVisible, markerLabel } from "./marker";
import { drawMarker, drawPendulum, drawTrail, type Colors } from "./renderer";
import { Redraw } from "./redraw";
import { buildTrail } from "./trail";
import { computingLabel } from "./waiting";
import "./style.css";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const canvas = $<HTMLCanvasElement>("#stage");
const ctx = canvas.getContext("2d")!;
const statusEl = $("#status");
const playButton = $<HTMLButtonElement>("#play");
const pauseButton = $<HTMLButtonElement>("#pause");
const resetButton = $<HTMLButtonElement>("#reset");
const nSelect = $<HTMLSelectElement>("#n");
const globalFields = $("#global-fields");
const nodeFields = $("#node-fields");

// --- 状態 ---

const params = defaultParams();
// 計算結果と、そのとき送った条件。条件が変わったら null にして、次の「再生」で計算し直す
let computed: { request: SimulateRequest; result: SimulateResponse; player: Player } | null = null;
// 計算を頼んだ回数の番号。計算中に条件が変わったとき、古い結果が後から届いても使わないようにするため
let requestId = 0;
let computing = false;
// 計算を頼んだ時刻（performance.now()）。待っている秒数を表示するために使う（plan.md 5-1）
let computingSince = 0;
let errorMessage = "";
// 止まっているときは、何かが変わったときだけ描く（plan.md 5-3）
const redraw = new Redraw();

// --- 入力欄 ---

function onParamsChanged(): void {
  // 条件が変わったので、古い結果は使えない。止めて、新しい最初の姿勢を描く
  computed = null;
  errorMessage = "";
  // 計算中だったら、その結果は古い条件のものなので、届いても使わない（番号を進めて見分ける）
  requestId++;
  computing = false;
  updateUi();
}

function buildGlobalFields(): void {
  globalFields.replaceChildren(
    createField("g", FIELDS.g, params.g, (v) => {
      params.g = v;
      onParamsChanged();
    }).element,
    createField("duration", FIELDS.duration, params.duration, (v) => {
      params.duration = v;
      onParamsChanged();
    }).element,
  );
}

// 節ごとの入力欄。n を変えるたびに作り直す（値は params.nodes に残っているので消えない）
function buildNodeFields(): void {
  const keys: (keyof NodeParams)[] = ["theta", "omega", "length", "mass"];
  const groups = params.nodes.map((node, i) => {
    const group = document.createElement("details");
    group.className = "node";
    // n = 8 だと入力欄が32個になり、スマホでは長くなりすぎる。最初の節だけ開いておき、ほかは押すと開く
    group.open = i === 0;
    const summary = document.createElement("summary");
    summary.textContent = `節 ${i + 1}${i === 0 ? "（支点側）" : i === params.n - 1 ? "（先端）" : ""}`;
    const fields: Field[] = keys.map((key) =>
      createField(`node${i}-${key}`, FIELDS[key], node[key], (v) => {
        params.nodes[i][key] = v;
        onParamsChanged();
      }),
    );
    group.append(summary, ...fields.map((f) => f.element));
    return group;
  });
  nodeFields.replaceChildren(...groups);
}

for (let n = N_MIN; n <= N_MAX; n++) nSelect.add(new Option(String(n), String(n)));
nSelect.value = String(params.n);
nSelect.addEventListener("change", () => {
  params.n = Number(nSelect.value);
  params.nodes = resizeNodes(params.nodes, params.n);
  buildNodeFields();
  onParamsChanged();
});

buildGlobalFields();
buildNodeFields();

// --- ボタン ---

playButton.addEventListener("click", async () => {
  if (computed) {
    computed.player.play(performance.now());
    updateUi();
    return;
  }
  // 条件が変わっているので、計算を頼む
  const request = toRequest(params);
  const id = ++requestId;
  computing = true;
  computingSince = performance.now();
  errorMessage = "";
  updateUi();
  try {
    const result = await simulate(request);
    if (id !== requestId) return; // 待っている間に条件が変わった
    const player = new Player(result.t[result.t.length - 1]);
    player.play(performance.now());
    computed = { request, result, player };
  } catch (e) {
    if (id !== requestId) return;
    // simulate() は、計算サーバーが止まっているとき（502〜504）も、通信できないときも ApiError にして、
    // 読めるメッセージを入れてくれる（api.ts）。それ以外の例外は、画面のプログラムのまちがい
    errorMessage = e instanceof ApiError ? `エラー：${e.message}` : `画面のエラー：${String(e)}`;
  } finally {
    if (id === requestId) computing = false;
    updateUi();
  }
});

pauseButton.addEventListener("click", () => {
  computed?.player.pause(performance.now());
  updateUi();
});

resetButton.addEventListener("click", () => {
  computed?.player.reset();
  updateUi();
});

// ボタンを押せるかどうかを、今の状態に合わせる。
// 値の変更・ボタン・計算結果の到着・再生の終わりは、どれもここを通るので、ここで「描き直して」と頼む
function updateUi(): void {
  redraw.request();
  const state = computed?.player.state;
  playButton.disabled = computing || state === "playing";
  pauseButton.disabled = state !== "playing";
  resetButton.disabled = !computed;
}

// --- 描画 ---

function readColors(): Colors {
  const css = getComputedStyle(document.documentElement);
  return {
    rod: css.getPropertyValue("--rod").trim(),
    bob: css.getPropertyValue("--bob").trim(),
    pivot: css.getPropertyValue("--pivot").trim(),
    trail: css.getPropertyValue("--trail").trim(),
    mark: css.getPropertyValue("--mark").trim(),
    text: css.getPropertyValue("--fg").trim(),
    background: css.getPropertyValue("--stage").trim(),
  };
}

// Canvas の画素数を、表示の大きさ × 画面の解像度に合わせる（合わせないとスマホで線がぼやけるため）
function resizeCanvas(): { width: number; height: number } {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { width: rect.width, height: rect.height };
}

let size = resizeCanvas();
let colors = readColors();
// 表示の大きさは、ウィンドウの大きさだけでなく、入力欄の開け閉めでも変わるので、Canvas そのものを見張る
// 大きさや色が変わったときも、止まっている間の絵を描き直す（Canvas の大きさを変えると、絵が消えるため）
new ResizeObserver(() => {
  size = resizeCanvas();
  redraw.request();
}).observe(canvas);
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  colors = readColors();
  redraw.request();
});

let drawn = 0;
let lastState: string | undefined;

function frame(now: number): void {
  // 計算結果があればその時刻の状態を、なければ入力中の条件の最初の姿勢を描く
  let theta: number[];
  let lengths: number[];
  let masses: number[];
  let label: string;
  if (computed) {
    const { request, result, player } = computed;
    const time = player.time(now);
    theta = stateAt(result.t, result.theta, time);
    lengths = request.length;
    masses = request.mass;
    const last = result.t[result.t.length - 1];
    label = `t = ${time.toFixed(2)} 秒 / ${last.toFixed(0)} 秒`;
    if (player.state === "paused") label += "（停止中）";
    if (player.state === "ended") label += "（終わり）";
  } else {
    const req = toRequest(params);
    theta = req.theta0;
    lengths = req.length;
    masses = req.mass;
    label = computing ? computingLabel(now - computingSince) : "「再生」を押すと計算して動かします";
  }
  const status = errorMessage || label;
  if (statusEl.textContent !== status) statusEl.textContent = status;
  // 再生が最後まで来て "ended" になったときも、ボタンの状態を合わせる
  const state = computed?.player.state;
  if (state !== lastState) {
    lastState = state;
    updateUi();
  }

  // 文字の表示とボタンの状態は上で毎コマ合わせる（計算中の秒数が増えていくため）。
  // Canvas に描くのは、再生中か、何かが変わったときだけ。
  // ループ（requestAnimationFrame）は止めずに回し続け、描かないコマはここで終える。
  // ループを止めると、また始めるときに2本目が重なるおそれがある（下の、ループを1本だけにする理由と同じ）
  if (!redraw.shouldDraw(state === "playing")) {
    requestAnimationFrame(frame);
    return;
  }

  ctx.clearRect(0, 0, size.width, size.height);
  // 拡大率は n だけで決める。長さを変えたら、画面の上の振り子の大きさも変わるようにするため（plan.md 5-2）
  const vp = viewportForNodes(lengths.length, FIELDS.length.max, size.width, size.height);
  // 描く順番：軌跡 → 振り子 → マーク。後に描いたものが手前に見えるので、
  // おもりが軌跡に隠れず、マークの文字が振り子に隠れないようにする
  if (computed) {
    const { result, player } = computed;
    drawTrail(ctx, buildTrail(result.t, result.theta, lengths, player.time(now)), vp, colors.trail);
  }
  drawPendulum(ctx, theta, lengths, masses, vp, colors);
  if (computed && isMarkerVisible(computed.result.max_tip_accel, computed.player.time(now))) {
    const m = computed.result.max_tip_accel;
    drawMarker(ctx, m, markerLabel(m), vp, size, colors);
  }
  // 描いた回数を記録しておく。なめらかに動いているか（1秒に何回描けたか）を確かめるときに使う
  canvas.dataset.drawn = String(++drawn);

  requestAnimationFrame(frame);
}

updateUi();
// 描画のループは、ページを開いたときにここで1本だけ始め、ずっと同じ1本を使う。
// 再生し直すときは computed（計算結果と Player）を入れかえるだけで、ループは増やさない。
// こうすると「古いループを cancelAnimationFrame で止める」必要がそもそもなく、止め忘れでループが重なることもない。
// 同じ理由で、イベントの登録（ボタン、ResizeObserver、画面の色の切りかえ）も、すべてページを開いたときの1回だけにしている
requestAnimationFrame(frame);
