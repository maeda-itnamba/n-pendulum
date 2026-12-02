"""n重振り子の運動方程式。式は docs/design.md の2章と同じ。

状態 y は [θ1 … θn, ω1 … ωn]（長さ 2n）。
添字は 0 始まりで、design.md の i = 1 がコードの 0 にあたる。
"""

from collections.abc import Sequence

import numpy as np


class NPendulum:
    def __init__(self, mass: Sequence[float], length: Sequence[float], g: float):
        self.m = np.asarray(mass, dtype=float)
        self.l = np.asarray(length, dtype=float)
        self.g = float(g)
        if self.m.ndim != 1 or self.m.shape != self.l.shape or len(self.m) == 0:
            raise ValueError("mass と length は、同じ長さ（1以上）の1次元の配列にする")
        if np.any(self.m <= 0) or np.any(self.l <= 0):
            raise ValueError("mass と length は正の数にする")
        self.n = len(self.m)

        # μj = mj + … + mn（節 j より先の質量の合計）。逆順に累積和をとって戻す
        self.mu = np.cumsum(self.m[::-1])[::-1]
        # M[j, k] = μ_max(j,k)。θ によらないので最初に1回だけ作る
        idx = np.arange(self.n)
        self._mu_max = self.mu[np.maximum.outer(idx, idx)]
        # μ_max(j,k) · lj · lk（A と b の両方に出てくる共通部分）
        self._coef = self._mu_max * np.outer(self.l, self.l)

    # --- 運動方程式 A(θ) α = b(θ, ω)（design.md 2.5） ---

    def mass_matrix(self, theta: np.ndarray) -> np.ndarray:
        """A[j, k] = μ_max(j,k) lj lk cos(θj − θk)"""
        diff = theta[:, None] - theta[None, :]  # diff[j, k] = θj − θk
        return self._coef * np.cos(diff)

    def forcing(self, theta: np.ndarray, omega: np.ndarray) -> np.ndarray:
        """b[j] = −Σk μ_max(j,k) lj lk sin(θj − θk) ωk² − g μj lj sin θj"""
        diff = theta[:, None] - theta[None, :]
        return -(self._coef * np.sin(diff)) @ omega**2 - self.g * self.mu * self.l * np.sin(theta)

    def angular_acceleration(self, theta: np.ndarray, omega: np.ndarray) -> np.ndarray:
        """A α = b を解いて α を返す（逆行列は作らない）。"""
        theta = np.asarray(theta, dtype=float)
        omega = np.asarray(omega, dtype=float)
        return np.linalg.solve(self.mass_matrix(theta), self.forcing(theta, omega))

    # --- System の形（integrator.py から呼ばれる） ---

    def derivative(self, t: float, y: np.ndarray) -> np.ndarray:
        """dy/dt = [ω, α]。振り子の式には時刻 t は出てこない。"""
        theta, omega = y[: self.n], y[self.n :]
        return np.concatenate([omega, self.angular_acceleration(theta, omega)])

    def energy(self, y: np.ndarray) -> float:
        """E = T + V（design.md 2.3）"""
        theta, omega = y[: self.n], y[self.n :]
        lw = self.l * omega
        diff = theta[:, None] - theta[None, :]
        kinetic = 0.5 * np.sum(self._mu_max * np.outer(lw, lw) * np.cos(diff))
        potential = -self.g * np.sum(self.mu * self.l * np.cos(theta))
        return float(kinetic + potential)

    def energy_drift(self, energies: np.ndarray) -> float:
        """エネルギーのずれ max |E(t) − E0| / 基準（design.md 5章）。

        基準は g > 0 なら g Σ μj lj（位置エネルギーの深さ）。
        g = 0 なら最初のエネルギー E0（運動エネルギーだけなので 0 以上）。
        g = 0 かつ E0 = 0 は無重力で止まっている状態で、何も動かないので 0 を返す。
        """
        energies = np.asarray(energies, dtype=float)
        e0 = energies[0]
        scale = self.g * np.sum(self.mu * self.l) if self.g > 0 else e0
        if scale == 0:
            return 0.0
        return float(np.max(np.abs(energies - e0)) / scale)

    # --- 先端 ---

    def tip_position(self, theta: np.ndarray) -> tuple[float, float]:
        """先端の (x, y)。支点が原点、x は右、y は上が正（design.md 2.2）。"""
        return float(np.sum(self.l * np.sin(theta))), float(-np.sum(self.l * np.cos(theta)))

    def tip_acceleration(self, theta: np.ndarray, omega: np.ndarray) -> float:
        """先端の加速度の大きさ |a|（design.md 2.7）。"""
        alpha = self.angular_acceleration(theta, omega)
        ax = np.sum(self.l * (alpha * np.cos(theta) - omega**2 * np.sin(theta)))
        ay = np.sum(self.l * (alpha * np.sin(theta) + omega**2 * np.cos(theta)))
        return float(np.hypot(ax, ay))
