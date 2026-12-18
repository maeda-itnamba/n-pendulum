# 計画書：n重振り子シミュレーター

日付は目安です。各段階が終わったらプルリクエストを出し、確認を受けてから次へ進みます。

## 全体の予定

| ステップ | 予定 |
| --- | --- |
| 1. 環境構築 | 11/19（済） |
| 2. 設計・計画書 | 11/24〜11/25 |
| 3. 実装 | 11/27〜12/11 |
| 4. デプロイ | 12/14〜12/16（始める前に辻村さん・塩沢さんと相談） |
| 5. ブラッシュアップ | 12/17〜12/23 |

## ステップ3の5つの段階

### 3-1 物理エンジン（11/27〜12/1）

**作るもの**
- `backend/physics/integrator.py`：RK4（自分で実装）
- `backend/physics/system.py`：差し替え用の型（Protocol）
- `backend/physics/pendulum.py`：n重振り子の A(θ)、b(θ, ω)、エネルギー、先端の加速度
- `backend/tests/`：design.md 5章のテスト（先に書く）

**完了の条件**
- `uv run pytest` がすべて通る
- n=2、dt=0.001、30秒で、エネルギーのずれが 0.01% 以内
- 単振り子の周期、二重振り子の別実装との一致、静止状態、n=1〜8 のテストが入っている
- n=1〜8 のエネルギーのずれを docs/energy-drift.md に記録した

### 3-2 API（12/1〜12/2）

**作るもの**
- `backend/main.py`：FastAPI の `POST /api/simulate`
- 入力のチェック（design.md 6章の範囲）と、1/60秒ごとの間引き

**完了の条件**
- ブラウザの `/docs` から呼び出して、結果が返る
- 負の長さ、n=9、配列の長さが合わないなどの入力が 422 エラーになる（テストあり）

### 3-3 描画（12/2〜12/4）

**作るもの**
- `frontend/`：Vite + TypeScript のひな形
- Canvas に振り子を描き、API の結果を時刻に合わせて再生する部品

**完了の条件**
- 固定の条件で API を呼び、振り子がなめらかに動く（1秒に60コマ）
- 計算サーバーの時刻と画面の時刻がずれない

### 3-4 操作（12/7〜12/9）

**作るもの**
- n の選択（1〜8）、各節の θ・ω・m・l と g のスライダー＋数値入力
- 再生・停止・リセットのボタン

**完了の条件**
- 値を変えて再生すると、新しい条件で動きが変わる
- 範囲外の値は入力できない
- スマホの幅（360px）でも操作できる

### 3-5 軌跡とマーク（12/10〜12/11）

**作るもの**
- 先端の軌跡（古いところほど薄くなる）
- 先端の加速度が最大の地点の ✕ マークと、大きさ・時刻の表示

**完了の条件**
- 軌跡が少しずつ消えていく
- マークの横に加速度の大きさと時刻が出る
- 最大値の計算が正しいことをテストで確かめた（例：n=1 で答えが分かる条件）

## ステップ4 デプロイ（12/14〜12/16）

始める前に、支払い情報の登録を辻村さん・塩沢さんと決める。Google Cloud のプロジェクトは用意してもらう（準備ができたら連絡が来る）。

### 必ず入れる安全設定

課題ガイドの「安全のために守ること」に合わせて、次の3つは必ず入れる。値を変えるときは、この節も直す。

| 設定 | 値 | 何を防ぐか |
| --- | --- | --- |
| 最大インスタンス数（`--max-instances`） | **1** | アクセスが増えても、Cloud Run が台数を増やさない。料金がいくらでも増えることを防ぐ |
| 同時に受ける数（`--concurrency`） | **2**（少なめ） | 1台に計算が詰め込まれて、全部が遅くなったり、メモリが足りなくなったりすることを防ぐ（理由は下） |
| タイムアウト（`--timeout`） | **30 秒**（長すぎない） | 終わらない・重すぎるリクエストが、少ない受け口を長くふさぐことを防ぐ（理由は下） |

入力の上限（n は1〜8、秒数は60秒まで、ステップ数は10万まで：design.md 6章）は、計算サーバーにすでに入っていて、テストもある。

**同時に受ける数を少なめ（2）にする理由**
- Cloud Run の concurrency は、1台が同時に受け付けるリクエストの数。ふつうは 80 になっている
- この計算サーバーは、1回の計算で CPU を数秒使い続ける（手元で、いちばん重い n=8・10万ステップが約6.2秒）。CPU は1つなので、同時に受けた計算は CPU を分け合い、そのぶん全部が遅くなる
  - 80 件を同時に受けると、どれも 80 倍近く遅くなり、全部がタイムアウトで失敗する。だれにも結果が返らない
  - 2 件までなら、いちばん重い計算が2つ重なっても約13秒（手元の値）で、タイムアウトの30秒に収まる
- 最大インスタンス数が1なので、台数を増やしてさばくことはできない。それなら、受ける数をしぼって「受けたものは確実に返す」ほうがよい
- 同時に受けた計算は、それぞれメモリも使う。受ける数をしぼると、メモリが足りなくなって止まることも防げる
- 1 にしないのは、重い計算が1つ走っているあいだに、軽い計算（n=2・20秒など）まで待たされないようにするため
- 受けきれないリクエストは、Cloud Run が少し待たせてから、エラー（429 など）を返す。画面には、エラーの文が出る

**タイムアウトを30秒にする理由**
- いちばん重い計算でも、手元では約6.2秒、2つ重なって約13秒。30秒あれば、Cloud Run の CPU が手元の2倍くらい遅くても間に合う
- 長くしすぎると、おかしなリクエストが受け口（2つしかない）を長くふさぎ、ほかの人が使えなくなる。CPU を使った時間だけ料金もかかる
- Firebase Hosting からの転送は60秒で打ち切られるので、それより長くしても意味がない
- 4-4 で公開URLで測り、いちばん重い計算が20秒を超えるようなら、タイムアウトをのばすのではなく、**ステップ数の上限（10万）を下げる**。重さの本当の歯止めは入力の上限のほうだから
- 注意：タイムアウトになると、画面には 504 エラーが返る。ただし、サーバーの中の計算がその場で止まるとは限らない。だから、入力の上限で計算そのものを重くしすぎないことが大事

### 全体の形

```text
ブラウザ ──> Firebase Hosting ──┬── /api/** ──> Cloud Run（計算サーバー：backend/）
                                 └── それ以外 ──> frontend/dist（npm run build の結果）
```

- 画面は今も `/api/simulate` を呼んでいる（design.md 1章）。開発では Vite の proxy が、本番では Firebase Hosting が Cloud Run に渡すので、**画面のコードは変えない**
- 画面と API が同じ URL（同じオリジン）になるので、CORS の設定はいらない
- 秘密の情報（APIキーやパスワード）は使わない。ログインの情報もリポジトリには何も書かない（ログインする場所は次の節）

### ログインの場所（どこで公開のコマンドを実行するか）

`gcloud auth login` や `firebase login` をすると、ログインした状態がそのパソコンに残る。あとから同じパソコンを使った人が、自分の Google Cloud を操作できてしまう。そこで、パソコンによって使い分ける。

| パソコン | 公開のコマンドを実行する場所 | 理由 |
| --- | --- | --- |
| 事業所のパソコン（ほかの人も使う） | **Cloud Shell**（ブラウザで開く Google Cloud のターミナル） | gcloud も firebase も最初から入っている。ログインした状態が事業所のパソコンに残らない |
| 自宅のパソコン（自分だけが使う） | 手元のターミナル | 自分しか使わないので、ログインした状態が残ってもよい |

**事業所のパソコンでの手順（Cloud Shell）**
1. ブラウザで Google Cloud の画面を開き、右上の「Cloud Shell をアクティブにする」を押す
2. リポジトリを `git clone` して、そのフォルダに入る
3. `gcloud config set project <プロジェクトID>` でプロジェクトを選ぶ（Cloud Shell は、ブラウザでログインしている Google アカウントのまま使えるので、`gcloud auth login` はいらない）
4. firebase でログインを求められたときは、Cloud Shell の中で `firebase login --no-localhost` を使う。ログインした状態は Cloud Shell の中に残り、事業所のパソコンには残らない
5. `node -v` で Node.js の版を確かめる。Vite が求める版より古ければ、`nvm install 22` などで入れる
6. 終わったら Cloud Shell を閉じ、**ブラウザの Google アカウントからログアウトする**（ブラウザにログインが残っていると、Cloud Shell も開けてしまうため）

**自宅のパソコンでの手順**
- gcloud と firebase のコマンドを入れ、`gcloud auth login` と `firebase login` をしてから、手元で公開のコマンドを実行する
- パソコンを人に貸したり手放したりするときは、`gcloud auth revoke` と `firebase logout` でログインを消す

### 4-1 Dockerfile（backend/Dockerfile）

```dockerfile
# Python は pyproject.toml の requires-python（3.12以上）に合わせる。slim は余分なものが入っていない小さい版
FROM python:3.12-slim
# uv は公式のイメージからコピーする。版を固定して、いつ作っても同じになるようにする
COPY --from=ghcr.io/astral-sh/uv:0.11.32 /uv /usr/local/bin/uv
WORKDIR /app
# 先に依存だけ入れる。コードを変えただけのときは、この部分が作り直されないので速い
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
# 動かすのに必要なものだけを入れる（tests と scripts は入れない）
COPY main.py ./
COPY api ./api
COPY physics ./physics
ENV PATH="/app/.venv/bin:$PATH"
# Cloud Run は、待ち受けるポートを環境変数 PORT で渡してくる（ふつうは 8080）
CMD ["sh", "-c", "fastapi run main.py --port ${PORT:-8080}"]
```

- `--frozen`：uv.lock のとおりに入れる（手元とまったく同じ版にする）
- `--no-dev`：pytest は本番に入れない
- `backend/.dockerignore` に `.venv`、`__pycache__`、`.pytest_cache`、`tests`、`scripts` を書き、コンテナに余計なものを入れない
- `backend/.gcloudignore` にも同じものを書く。`--source backend` で Google Cloud へ送る前に外すのはこちらのファイル。とくに `.venv` は大きいので、送ると時間がかかる
- 確かめたこと（12/16、AIの作業環境で）：Docker は使えなかったので、Dockerfile と同じ手順（Python 3.12、`uv sync --frozen --no-dev --no-install-project`、`PORT=8080` で `fastapi run`）を手で再現した。pytest が入らないこと、8080 で待ち受けること、計算の結果と 422 エラーが返ることを確かめた。Docker でのビルドそのものは、Cloud Build で初めて行う

**完了の条件**
- コンテナを作って動かし、`/api/simulate` に n=2 の条件を送ると結果が返る（自分のパソコンの Docker か、Cloud Build で確かめる）

### 4-2 Cloud Run の設定

| 設定 | 値 | 理由 |
| --- | --- | --- |
| サービス名 | `n-pendulum-api` | firebase.json から、この名前で呼ぶ |
| リージョン | `asia-northeast1`（東京） | 日本から近く、速い |
| 最大インスタンス数 | 1 | 「必ず入れる安全設定」を見る |
| 最小インスタンス数 | 0 | 使っていないときは止めて、料金をかけない（最初の1回は起動に数秒かかる） |
| CPU・メモリ | 1・512 MiB | n=8・10万ステップでも、使うメモリは数十 MB ほどなので足りる |
| 同時に受ける数 | 2 | 「必ず入れる安全設定」を見る |
| タイムアウト | 30 秒 | 「必ず入れる安全設定」を見る |
| 認証 | なし（だれでも呼べる） | Firebase Hosting から転送するには、だれでも呼べる設定が必要。悪用されても、n≤8・ステップ数≤10万（design.md 6章）と最大インスタンス数1で、重さと料金を抑える |

公開のコマンド（Cloud Shell か自宅のパソコンで実行する。「ログインの場所」を見る）：

```bash
gcloud run deploy n-pendulum-api --source backend --region asia-northeast1 --max-instances 1 --min-instances 0 --cpu 1 --memory 512Mi --concurrency 2 --timeout 30 --allow-unauthenticated
```

- `--source backend` にすると、Google Cloud の中（Cloud Build）で Dockerfile からコンテナを作ってくれる。自分のパソコンに Docker がなくてもよい
- そのため、Cloud Run、Cloud Build、Artifact Registry の3つの API を有効にする必要がある

**完了の条件**
- Cloud Run の URL に直接 `/api/simulate` を送って、結果が返る。送る中身の例（項目の名前は `theta0`・`omega0`）：

```bash
curl -X POST <Cloud Run の URL>/api/simulate -H "Content-Type: application/json" -d '{"n":1,"theta0":[1.0],"omega0":[0],"mass":[1],"length":[1],"g":9.81,"dt":0.001,"duration":1}'
```
- Google Cloud の画面（または `gcloud run services describe n-pendulum-api --region asia-northeast1`）で、最大インスタンス数1・同時に受ける数2・タイムアウト30秒になっていることを確かめた

### 4-3 Firebase Hosting の設定（リポジトリの一番上に firebase.json）

```json
{
  "hosting": {
    "public": "frontend/dist",
    "predeploy": "npm --prefix frontend run build",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "rewrites": [
      {
        "source": "/api/**",
        "run": { "serviceId": "n-pendulum-api", "region": "asia-northeast1" }
      }
    ]
  }
}
```

- `public`：`npm run build` で作られる frontend/dist を公開する
- `predeploy`：`firebase deploy` のたびに、公開する前に自動で `npm run build` を実行する。ビルドし忘れて、古い画面を公開してしまうことを防ぐ。ビルドに失敗したら（型のエラーなど）、公開は行われない
- `rewrites`：`/api/` で始まるアクセスだけを Cloud Run に渡す。パスはそのまま渡るので、Cloud Run 側も `/api/simulate` で受け取れる
- `.firebaserc` にはプロジェクトIDを書く（秘密の情報ではないので、コミットしてよい）

公開のコマンド（ビルドは predeploy が自動でするので、ここでは打たない）：

```bash
firebase deploy --only hosting
```

- Cloud Shell で clone したばかりのときなど、frontend/node_modules がないときは、先に `npm --prefix frontend ci` を1回実行する（ビルドに必要な道具を入れる）

**完了の条件**
- 公開URL（`https://<プロジェクトID>.web.app`）を開くと画面が出て、再生すると振り子が動く

### 4-4 確かめと README

- 公開URLを、パソコンとスマホの両方で開いて動くことを確かめる（課題ガイドの完了の条件）
- いちばん重い条件（n=8、60秒、dt=0.0006 で約10万ステップ）の計算時間を公開URLで測る。20秒を超えるようなら、ステップ数の上限（10万）を下げる
- README に、公開の手順を自分の言葉で書く
- 公開URLを送る

### 止め方（予算のアラートが来たとき、おかしなアクセスが続いたとき）

**大事なこと：予算のアラートは、メールで知らせるだけで、サービスを自動では止めない。** 止めるのは自分で行う。止めたら、辻村さん・塩沢さんに何があったかを連絡する。

まず、何が起きているかを見る：Google Cloud の画面で Cloud Run → `n-pendulum-api` を開き、「指標」でリクエストの数、「ログ」でどこから何が送られているかを見る。

軽いものから順に、次のどれかで止める。

**① 計算サーバーを、だれも呼べないようにする（あとで戻せる）**

```bash
gcloud run services remove-iam-policy-binding n-pendulum-api --region asia-northeast1 --member=allUsers --role=roles/run.invoker
```

- 外からの呼び出しが、計算をする前に断られる（403）。計算が動かないので CPU も使わない
- 画面は開けるが、再生すると「計算サーバーにつながりません」などのエラーが出る
- 戻すとき：

```bash
gcloud run services add-iam-policy-binding n-pendulum-api --region asia-northeast1 --member=allUsers --role=roles/run.invoker
```

**② 計算サーバーを消す（いちばん確実）**

```bash
gcloud run services delete n-pendulum-api --region asia-northeast1
```

- サービスそのものがなくなるので、もう料金はかからない
- 戻すときは、4-2 の公開のコマンドをもう一度実行する（設定はコマンドに全部書いてあるので、同じものが作り直せる）
- `--source` で作ったコンテナのイメージは Artifact Registry に残る。置いておくだけでも少し料金がかかることがあるので、もう使わないなら Google Cloud の画面で消す

**③ 画面の公開もやめる**

```bash
firebase hosting:disable
```

- 公開URLを開いても、画面が出なくなる。戻すときは `firebase deploy --only hosting`

**④ それでも料金が止まらないとき**

- Google Cloud の画面の「お支払い」で、このプロジェクトのお支払いを無効にする。プロジェクトの中のすべてが止まる。どうするかは、辻村さん・塩沢さんと相談してから行う

### 決めること・聞くこと

| 項目 | 案 | 決める人 |
| --- | --- | --- |
| 支払い情報の登録 | 予算アラート（例：月500円）も一緒に設定する | 辻村さん・塩沢さんと相談 |
| プロジェクトID | 用意してもらったもの | 用意してもらう |
| リージョン | asia-northeast1（東京） | 自分 |
| 公開のコマンドを実行する場所 | 事業所のパソコンでは Cloud Shell、自宅のパソコンでは手元（「ログインの場所」を見る） | 自分 |
| Cloud Run の `/docs`（API を試す画面） | そのまま残す（公開URLからは `/api/**` しか転送しないので、画面のURLからは見えない） | 自分 |

## リスク

| リスク | 起きること | 対策 |
| --- | --- | --- |
| データが大きくなる | 60秒・n=8 をそのまま返すと数MBになり、表示が遅い | 1/60秒ごとに間引く（design.md 3.4）。それでも重ければ数値の桁を減らす |
| Cloud Run で計算が遅い | 手元より CPU が遅いと、重い条件でタイムアウト（30秒）に当たる | 4-4 で公開URLで測り、必要ならステップ数の上限を下げる |
| 料金が増える | アクセスが増えたり、設定をまちがえたりすると料金がかかる | 最大インスタンス数1、最小0、同時に受ける数2、タイムアウト30秒、予算アラートを設定する |
| n が大きいと計算が遅い・不正確 | n=8 で長く計算すると時間がかかる。カオスでエネルギーがずれる | 上限（n≤8、60秒）をつけ、ずれを記録して画面に出す。遅ければ ステップ5のEで改善 |
| 物理の式の間違いに気づきにくい | それらしく動くので、式が違っていても見た目では分からない | エネルギー保存と、n=1・n=2 の既知の式との比較を、実装より先にテストとして書く |
