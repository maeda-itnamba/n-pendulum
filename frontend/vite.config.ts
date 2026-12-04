import { defineConfig } from "vitest/config";

export default defineConfig({
  server: {
    // ほかで使っているポートとぶつからないように 5180 に固定する（CLAUDE.md のルール）。
    // strictPort: 使われていたら別のポートに逃げずにエラーにする。逃げると proxy や説明とずれるため
    port: 5180,
    strictPort: true,
    proxy: {
      // 画面（5180）から計算サーバー（8100）を直接呼ぶと、ポートが違うのでブラウザに止められる（CORS）。
      // 画面と同じ場所の /api に送り、Vite に 8100 へ転送してもらう。
      // 本番も Firebase Hosting が /api を Cloud Run に渡す同じ形にするので、画面のコードは変えなくてよい
      "/api": "http://localhost:8100",
    },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
