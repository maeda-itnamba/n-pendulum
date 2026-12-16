# 計算サーバー（FastAPI）を Cloud Run で動かすためのコンテナ。
# 作り方：gcloud run deploy n-pendulum-api --source backend ...（docs/plan.md ステップ4）

# Python は pyproject.toml の requires-python（3.12以上）に合わせる。slim は余分なものが入っていない小さい版
FROM python:3.12-slim

# uv は公式のイメージからコピーする。版を固定して、いつ作っても同じになるようにする
COPY --from=ghcr.io/astral-sh/uv:0.11.32 /uv /usr/local/bin/uv

WORKDIR /app

# .pyc を先に作っておくと、起動（コールドスタート）が少し速くなる。
# copy にするのは、uv のキャッシュと /app が別の場所にあり、リンクが張れないため
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy

# 先に依存だけ入れる。コードを変えただけのときは、この部分が作り直されないので速い。
# --frozen：uv.lock のとおりに入れる（手元とまったく同じ版にする）。--no-dev：pytest は本番に入れない
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

# 動かすのに必要なものだけを入れる（tests と scripts は入れない）
COPY main.py ./
COPY api ./api
COPY physics ./physics

ENV PATH="/app/.venv/bin:$PATH"

# Cloud Run は、待ち受けるポートを環境変数 PORT で渡してくる（ふつうは 8080）。
# 変数を使うために sh -c を通す。fastapi run は 0.0.0.0 で待ち受けるので、外からつながる
CMD ["sh", "-c", "fastapi run main.py --port ${PORT:-8080}"]
