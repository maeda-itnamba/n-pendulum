"""計算サーバーの入り口。起動：cd backend && uv run fastapi dev --port 8100

ブラウザで http://localhost:8100/docs を開くと、API を画面から試せる。
"""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from api.schemas import SimulateRequest, SimulateResponse
from api.simulate import run_simulation

app = FastAPI(title="n重振り子シミュレーター API")


@app.exception_handler(RequestValidationError)
def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    """入力がおかしいときの 422 エラー。

    FastAPI はふつう、まちがっていた入力の値もそのまま返す。しかし NaN が送られると、
    NaN は JSON に書けないので、エラーを返す途中でサーバーが落ちてしまう（500 エラーになる）。
    そこで、「どこが」「なぜ」まちがっているかだけを返す。
    """
    errors = [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": errors})


# async ではなくふつうの def にしている。計算は数秒かかり CPU を使い続けるので、
# async にするとその間ほかのリクエストを受け付けられなくなる。def なら FastAPI が別のスレッドで動かしてくれる
@app.post("/api/simulate", response_model=SimulateResponse)
def simulate(req: SimulateRequest) -> SimulateResponse:
    """n重振り子を計算し、約1/60秒ごとの状態を返す。"""
    return run_simulation(req)
