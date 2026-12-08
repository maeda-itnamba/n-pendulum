// 再生・停止・リセットの状態と、今が再生の何秒目かを管理する。
// 「今の時刻（ms）」は外から引数で渡す。こうすると、テストで本当に待たなくても時間の進みを試せる。
// 画面では requestAnimationFrame が渡す時刻をそのまま使う

export type PlayerState = "paused" | "playing" | "ended";

export class Player {
  state: PlayerState = "paused";
  // 止めたときの再生時刻（秒）。再生中は「再生を始めた瞬間の再生時刻」
  private offset = 0;
  // 再生を始めた瞬間の時計の時刻（ms）
  private startedAt = 0;

  constructor(readonly duration: number) {}

  play(now: number): void {
    if (this.state === "playing") return; // 押し直しても時刻が飛ばないように、何もしない
    if (this.state === "ended") this.offset = 0; // 終わったあとは最初から
    this.startedAt = now;
    this.state = "playing";
  }

  pause(now: number): void {
    if (this.state !== "playing") return;
    this.offset = this.time(now);
    // time() の中で最後まで来ていたら "ended" になっているので、そのときは "paused" にしない
    if (this.state === "playing") this.state = "paused";
  }

  reset(): void {
    this.offset = 0;
    this.state = "paused";
  }

  // 今が再生の何秒目か。最後まで来たら、最後の時刻で止めて "ended" にする
  time(now: number): number {
    if (this.state !== "playing") return this.offset;
    const t = this.offset + (now - this.startedAt) / 1000;
    if (t >= this.duration) {
      this.offset = this.duration;
      this.state = "ended";
      return this.duration;
    }
    return t;
  }
}
