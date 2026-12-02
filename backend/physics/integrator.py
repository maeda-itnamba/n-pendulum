"""4次のルンゲ・クッタ法（RK4）。

「状態 y」と「微分を返す関数 f(t, y)」だけを使う。
そのため、振り子以外の運動方程式（例：三体問題）にもそのまま使える。
式は docs/design.md の 3.2 と同じ。
"""

from collections.abc import Callable

import numpy as np

Derivative = Callable[[float, np.ndarray], np.ndarray]


def rk4_step(f: Derivative, t: float, y: np.ndarray, dt: float) -> np.ndarray:
    """時刻 t の状態 y から、dt だけ進めた状態を返す。"""
    k1 = f(t, y)
    k2 = f(t + dt / 2, y + dt / 2 * k1)
    k3 = f(t + dt / 2, y + dt / 2 * k2)
    k4 = f(t + dt, y + dt * k3)
    return y + dt / 6 * (k1 + 2 * k2 + 2 * k3 + k4)


def integrate(
    f: Derivative, y0: np.ndarray, dt: float, steps: int, t0: float = 0.0
) -> np.ndarray:
    """y0 から steps 回進め、すべての状態を返す。

    戻り値の形は (steps + 1, len(y0))。0行目が最初の状態。
    """
    ys = np.empty((steps + 1, len(y0)))
    ys[0] = y0
    for i in range(steps):
        # t0 + i * dt と毎回かけ算で出す（足し算を重ねると誤差がたまるため）
        ys[i + 1] = rk4_step(f, t0 + i * dt, ys[i], dt)
    return ys
