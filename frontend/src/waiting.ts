// 計算を待っている間に、画面に出す文（plan.md 5-1）。
// 公開URLの計算サーバー（Cloud Run）は、使われていないと止まり、次のリクエストで起動する。
// 最初の1回は起動に10秒ほどかかるので、何も出さないと壊れているように見えてしまう

// この秒数を過ぎたら、起動の説明を出す。
// 画面からは「起動中」か「計算中」かを見分けられないので、時間で判断する。
// いつもの計算（n=2・20秒）は1〜2秒で終わるので、3秒を過ぎるのは、起動を待っているときか、とても重い計算のとき
export const STARTUP_HINT_SECONDS = 3;

// elapsedMs：計算を頼んでからの時間（ミリ秒）。秒数は切り捨てて、1秒ごとに増えるようにする
export function computingLabel(elapsedMs: number): string {
  const seconds = Math.floor(elapsedMs / 1000);
  const label = `計算中…（${seconds}秒）`;
  if (seconds < STARTUP_HINT_SECONDS) return label;
  return `${label} 計算サーバーが止まっていたときは、起動に10秒ほどかかります`;
}
