"""受け取った条件で振り子を計算し、画面に返す形に整える（docs/design.md 3.4・7章）。

物理の計算は physics/ に任せ、ここでは「間引き」「丸め」「最大値さがし」だけをする。
"""

import numpy as np

from physics.integrator import integrate
from physics.pendulum import NPendulum

from .schemas import MaxTipAccel, SimulateRequest, SimulateResponse

# 画面は1秒に60コマあれば十分なので、返すのは約1/60秒ごとにする（データを小さくするため）
FRAME_INTERVAL = 1 / 60
# 返す値の小数の桁数。0.0001 rad は画面で見分けられないほど小さく、データは約半分になる
DECIMALS = 4
# 全ステップのエネルギーや加速度をまとめて計算するとき、一度に扱うステップ数。
# 10万ステップ × n=8 を一度に計算すると、途中の配列で数百MBのメモリを使うため、分けて計算する
CHUNK = 10_000
# 先端の加速度の最大値を探すとき、これより差が小さい（0.01% 未満の）値は同じ大きさとみなす（run_simulation の説明を参照）
PEAK_TOLERANCE = 1e-4


def frame_indices(steps: int, dt: float) -> np.ndarray:
    """返すコマが、全ステップの何番目にあたるかを返す。

    1/60 秒は dt の区切りにぴったり合わないことが多い（dt=0.001 なら16.67ステップ）ので、
    いちばん近いステップを使う。画面はそのステップの本当の時刻を使えば、ずれずに再生できる。
    最後のステップ（指定の秒数）は必ず入れる。
    """
    frame_times = np.arange(0, steps * dt, FRAME_INTERVAL)
    indices = np.rint(frame_times / dt).astype(int)
    indices = np.append(indices[indices < steps], steps)
    return np.unique(indices)


def run_simulation(req: SimulateRequest) -> SimulateResponse:
    p = NPendulum(req.mass, req.length, req.g)
    y0 = np.array(req.theta0 + req.omega0, dtype=float)
    ys = integrate(p.derivative, y0, req.dt, req.steps)

    # エネルギーと先端の加速度は、間引く前の全ステップで計算する。
    # 間引いたあとで最大値を探すと、コマとコマの間にある本当のピークを見逃すため
    energies = np.empty(len(ys))
    accels = np.empty(len(ys))
    for start in range(0, len(ys), CHUNK):
        part = ys[start : start + CHUNK]
        energies[start : start + CHUNK] = p.energy(part)
        accels[start : start + CHUNK] = p.tip_acceleration(part[:, : p.n], part[:, p.n :])

    # 最大値の地点を選ぶ。摩擦がないので、同じ動きをくり返すと同じ大きさの最大が何度も来る（例：振り子が真下を通るたび）。
    # 計算は dt ごとなので、回ごとに値が7けた目あたりでわずかに違い、ただ一番大きい値を選ぶと、
    # たまたま真下に近かった後の回が選ばれてしまう。そこで、最大との差が PEAK_TOLERANCE 未満なら同じ大きさとみなし、
    # その中でいちばん早い山を選ぶ（画面の表示は小数2桁なので、この差は見分けられない）
    threshold = accels.max() * (1 - PEAK_TOLERANCE)
    peak = int(np.argmax(accels >= threshold))  # 基準を超えた最初の番号
    # 基準を超えた最初の点は、山の登り坂の途中（真下の少し手前）にある。
    # 値が増えている間は先へ進み、その山のいちばん上（真下）まで行く
    while peak + 1 < len(accels) and accels[peak + 1] > accels[peak]:
        peak += 1
    peak_x, peak_y = p.tip_position(ys[peak, : p.n])

    idx = frame_indices(req.steps, req.dt)
    frames = ys[idx]
    r = lambda a: np.round(a, DECIMALS).tolist()  # noqa: E731  返すときだけ丸める（計算は丸めない）

    return SimulateResponse(
        t=r(idx * req.dt),
        theta=r(frames[:, : p.n]),
        omega=r(frames[:, p.n :]),
        energy=r(energies[idx]),
        tip_accel=r(accels[idx]),
        max_tip_accel=MaxTipAccel(
            value=round(float(accels[peak]), DECIMALS),
            t=round(peak * req.dt, DECIMALS),
            x=round(peak_x, DECIMALS),
            y=round(peak_y, DECIMALS),
        ),
        # ずれはとても小さい数（1e-9 など）なので、4桁に丸めると0になってしまう。丸めずに返す
        energy_drift=p.energy_drift(energies),
    )
