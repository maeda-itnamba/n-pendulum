// 描く必要があるかを覚えておく部品（plan.md 5-3）。
// 再生中は毎コマ描く。止まっているときは、何かが変わって request() されたときだけ、次のコマで1回描く。
// 止まっている間も描き続けると、絵は変わらないのに CPU を使い、スマホでは電池が減って熱くなるため
export class Redraw {
  // 最初は true：ページを開いた最初のコマで、まだ何も描いていないので描く
  private dirty = true;

  // 絵が変わるようなことが起きたときに呼ぶ（値の変更、ボタン、画面の大きさや色の変化、計算結果の到着）。
  // 何回呼んでも、描くのは次のコマの1回だけ
  request(): void {
    this.dirty = true;
  }

  // 毎コマ呼び、このコマで描くかどうかを返す。描くと決めたら、覚えていた「変わった」は消す
  shouldDraw(playing: boolean): boolean {
    const draw = playing || this.dirty;
    this.dirty = false;
    return draw;
  }
}
