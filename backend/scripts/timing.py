"""計算時間を測る。dt と秒数を変えて、ステップ数と時間の関係を見る。

使い方：cd backend && uv run python -m scripts.timing
"""

import time

import numpy as np

from physics.integrator import integrate
from physics.pendulum import NPendulum

CASES = [  # (n, dt, 秒数)
    (1, 0.001, 60.0),
    (8, 0.001, 60.0),
    (8, 0.0001, 10.0),
    (8, 0.0001, 60.0),  # いちばん重い組み合わせ
]


def main() -> None:
    print("| n | dt | 秒数 | ステップ数 | 計算時間 | 1ステップあたり |")
    print("| --- | --- | --- | --- | --- | --- |")
    for n, dt, duration in CASES:
        p = NPendulum(mass=[1.0] * n, length=[1.0] * n, g=9.81)
        y0 = np.concatenate([np.full(n, 2.0), np.zeros(n)])
        steps = round(duration / dt)
        start = time.perf_counter()
        integrate(p.derivative, y0, dt, steps)
        sec = time.perf_counter() - start
        print(f"| {n} | {dt} | {duration:.0f} | {steps:,} | {sec:.1f} 秒 | {sec / steps * 1e6:.0f} µs |")


if __name__ == "__main__":
    main()
