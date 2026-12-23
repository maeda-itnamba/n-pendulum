# n-pendulum

n重振り子（振り子をn個つないだもの）の動きを計算して、ブラウザで見せるWebアプリです。

- 計算：Python（FastAPI + NumPy、RK4法）
- 画面：TypeScript（Vite + Canvas）

**公開URL：https://n-pendulum-2026121023.web.app**

![パソコンの画面。3重振り子と、先端の軌跡、加速度が最大の地点の✕マークが描かれている](docs/images/screenshot-pc.png)

<img src="docs/images/screenshot-phone.png" alt="スマホの画面。振り子の下にボタンと条件の入力欄が縦に並ぶ" width="280">

## 使い方

1. 右（スマホでは下）の「振り子の数 n」で、つなぐ振り子の数（1〜8）を選ぶ
2. 重力と、計算する秒数（1〜60秒）を決める
3. 「節 1」「節 2」…を開いて、節ごとに角度・角速度・長さ・質量を決める。スライダーでも、数字を打ってもよい。値を変えると、その条件の最初の姿勢がすぐ描かれる
4. 「▶ 再生」を押すと、計算サーバーが計算して、振り子が動き出す
5. 「■ 停止」でその場で止まり、もう一度「▶ 再生」で続きから動く。「↺ リセット」で最初に戻る

画面に出るもの
- 先端のおもりが通った跡（軌跡）。直近2秒だけ残り、古いところほど薄くなる
- 先端の加速度がいちばん大きかった地点の ✕ マーク。その瞬間を過ぎると現れ、横に大きさと時刻が出る
- 今の時刻。計算中は待っている秒数

ヒント
- 公開URLで最初に「再生」を押したときは、計算サーバーの起動に10秒ほどかかります（使われていないと止まるため）。2回目からは1〜2秒で動きます
- 振り子の大きさは、長さに合わせて変わります。その n で、どの節もいちばん長く（2 m）したときに、ちょうど画面に収まる大きさです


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