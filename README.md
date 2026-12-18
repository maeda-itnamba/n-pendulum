# n-pendulum

n重振り子（振り子をn個つないだもの）の動きを計算して、ブラウザで見せるWebアプリです。

- 計算：Python（FastAPI + NumPy、RK4法）
- 画面：TypeScript（Vite + Canvas）

## 状況

ステップ3（実装）まで。振り子の数 n（1〜8）と、各節の角度・角速度・長さ・質量、重力、計算する秒数を変えて、再生・停止・リセットできます。先端の通った跡（2秒でだんだん消える）と、先端の加速度がいちばん大きかった地点のマーク（大きさと時刻つき）を表示します。

## 動かし方

ターミナルを2つ開き、計算サーバーと画面を両方起動します。

```bash
cd backend && uv sync && uv run fastapi dev --port 8100
```

```bash
cd frontend && npm install && npm run dev
```

ブラウザで http://localhost:5180 を開きます。計算サーバーの API は http://localhost:8100/docs から試せます。

## テスト

```bash
cd backend && uv run pytest
```

```bash
cd frontend && npm test
```

## フォルダ構成

```text
n-pendulum/
├── backend/      Python（計算とAPI）
├── frontend/     TypeScript（画面）
├── docs/         設計書・計画書・報告
├── .claude/skills/
├── CLAUDE.md     AI向けのプロジェクト説明書
└── README.md
```

## 公開の手順

URL: https://n-pendulum-2026121023.web.app

1. リポジトリを clone してプロジェクトを選ぶ

```bash
git clone https://github.com/maeda-itnamba/n-pendulum.git
```

```bash
cd n-pendulum
```

```bash
gcloud config set project n-pendulum-2026121023
```

2. 計算サーバーを公開する

```bash
gcloud run deploy n-pendulum-api --source backend --region asia-northeast1 --max-instances 1 --min-instances 0 --cpu 1 --memory 512Mi --concurrency 2 --timeout 30 --allow-unauthenticated
```

3. 画面を公開する

```bash
npm --prefix frontend ci
```

```bash
firebase deploy --only hosting
```

## 計算サーバーの止め方

- 一時的に止める
```bash
gcloud run services remove-iam-policy-binding n-pendulum-api --region asia-northeast1 --member=allUsers --role=roles/run.invoker
```

- 完全に止める
```bash
gcloud run services delete n-pendulum-api --region asia-northeast1
```