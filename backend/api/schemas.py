"""POST /api/simulate で送るもの・返るものの形と、入力チェック（docs/design.md 6章・7章）。

範囲のチェックを Pydantic に任せると、範囲外の値は FastAPI が自動で 422 エラーにしてくれる。
"""

import math
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, model_validator

# 1回の計算のステップ数（秒数 ÷ dt）の上限。
# 計算時間はステップ数にほぼ比例し、10万ステップで RK4 だけで約5秒かかるため（docs/energy-drift.md）
MAX_STEPS = 100_000

# 配列の1つ1つの値の範囲。NaN や無限大は範囲チェックをすり抜けることがあるので、allow_inf_nan=False で禁止する
Angle = Annotated[float, Field(ge=-math.pi, le=math.pi, allow_inf_nan=False)]
AngularVelocity = Annotated[float, Field(ge=-20, le=20, allow_inf_nan=False)]
Mass = Annotated[float, Field(ge=0.1, le=10, allow_inf_nan=False)]
Length = Annotated[float, Field(ge=0.1, le=2, allow_inf_nan=False)]


class SimulateRequest(BaseModel):
    # 知らない項目が来たらエラーにする（つづりの間違いに気づけるように）
    model_config = ConfigDict(extra="forbid")

    n: int = Field(ge=1, le=8, description="振り子の数")
    theta0: list[Angle] = Field(description="各節の初期の角度 [rad]。真下が0、反時計回りが正")
    omega0: list[AngularVelocity] = Field(description="各節の初期の角速度 [rad/s]")
    mass: list[Mass] = Field(description="各節のおもりの質量 [kg]")
    length: list[Length] = Field(description="各節の棒の長さ [m]")
    g: float = Field(ge=0, le=30, allow_inf_nan=False, description="重力加速度 [m/s²]")
    dt: float = Field(ge=0.0001, le=0.01, allow_inf_nan=False, description="時間刻み [s]")
    duration: float = Field(gt=0, le=60, allow_inf_nan=False, description="計算する秒数 [s]")

    @model_validator(mode="after")
    def check_lengths_and_steps(self) -> "SimulateRequest":
        # 項目どうしの関係は、1つずつの範囲チェックでは確かめられないので、ここでまとめて確かめる
        for name in ("theta0", "omega0", "mass", "length"):
            if len(getattr(self, name)) != self.n:
                raise ValueError(f"{name} の長さを n（{self.n}）と同じにしてください")
        if self.steps > MAX_STEPS:
            raise ValueError(
                f"計算ステップ数（秒数 ÷ dt = {self.steps:,}）が上限の {MAX_STEPS:,} を超えています。"
                "秒数を短くするか、dt を大きくしてください"
            )
        return self

    @property
    def steps(self) -> int:
        return round(self.duration / self.dt)


class MaxTipAccel(BaseModel):
    value: float = Field(description="先端の加速度の大きさの最大値 [m/s²]")
    t: float = Field(description="そのときの時刻 [s]")
    x: float = Field(description="そのときの先端の x [m]（右が正）")
    y: float = Field(description="そのときの先端の y [m]（上が正）")


class SimulateResponse(BaseModel):
    t: list[float] = Field(description="時刻 [s]（約1/60秒ごと）")
    theta: list[list[float]] = Field(description="時刻ごとの角度 [rad]（n 個ずつ）")
    omega: list[list[float]] = Field(description="時刻ごとの角速度 [rad/s]（n 個ずつ）")
    energy: list[float] = Field(description="時刻ごとの力学的エネルギー [J]")
    tip_accel: list[float] = Field(description="時刻ごとの先端の加速度の大きさ [m/s²]")
    max_tip_accel: MaxTipAccel = Field(description="全ステップの中での先端の加速度の最大")
    energy_drift: float = Field(description="エネルギーのずれ（design.md 5章の式）")
