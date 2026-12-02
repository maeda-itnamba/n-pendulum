"""n=1〜8 のエネルギーのずれと計算時間を測り、マークダウンの表で出す。

使い方：cd backend && uv run python -m scripts.energy_drift
"""

import time

import numpy as np

from physics.integrator import integrate
from physics.pendulum import NPendulum

DT = 0.001
DURATION = 30.0
G = 9.81


def measure(n: int, theta0: float) -> tuple[float, float]:
    p = NPendulum(mass=[1.0] * n, length=[1.0] * n, g=G)
    y0 = np.concatenate([np.full(n, theta0), np.zeros(n)])
    start = time.perf_counter()
    ys = integrate(p.derivative, y0, DT, round(DURATION / DT))
    elapsed = time.perf_counter() - start
    energies = np.array([p.energy(y) for y in ys])
    drift = p.energy_drift(energies)
    return float(drift), elapsed


def main() -> None:
    print(f"dt = {DT} 秒、{DURATION:.0f} 秒間、m = 1 kg、l = 1 m、ω = 0 から開始\n")
    print("| n | ずれ（θ = 1.0 rad） | ずれ（θ = 2.0 rad） | 計算時間（θ = 2.0） |")
    print("| --- | --- | --- | --- |")
    for n in range(1, 9):
        d1, _ = measure(n, 1.0)
        d2, sec = measure(n, 2.0)
        print(f"| {n} | {d1:.1e} | {d2:.1e} | {sec:.1f} 秒 |")


if __name__ == "__main__":
    main()
