"""n重振り子の運動方程式。式は docs/design.md の2章と同じ。

状態 y は [θ1 … θn, ω1 … ωn]（長さ 2n）。
添字は 0 始まりで、design.md の i = 1 がコードの 0 にあたる。

どの関数も、1つの状態（θ の形が (n,)）でも、たくさんの状態をまとめたもの（形が (ステップ数, n)）でも計算できる。
RK4 は1ステップずつ呼ぶが、API では全ステップのエネルギーや先端の加速度をまとめて計算したい。
Python の for ループで1つずつ計算するより、NumPy にまとめて渡すほうがずっと速いため。
そのために、配列の向きは「最後の軸が節の番号」にそろえ、[..., j] のように書いている。
"""

from collections.abc import Sequence

import numpy as np


def _differences(theta: np.ndarray) -> np.ndarray:
    """diff[..., j, k] = θj − θk"""
    return theta[..., :, None] - theta[..., None, :]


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
        # M[j, k] = μ_max(j,k)
        idx = np.arange(self.n)
        self._mu_max = self.mu[np.maximum.outer(idx, idx)]
        # A と b の両方に出てくる共通の係数 μ_max(j,k) · lj · lk の表。
        # 質量と長さだけで決まり θ では変わらないので、最初に1回だけ作り、毎ステップの計算を減らす
        self._coef = self._mu_max * np.outer(self.l, self.l)

    # --- 運動方程式 A(θ) α = b(θ, ω)（design.md 2.5） ---

    def mass_matrix(self, theta: np.ndarray) -> np.ndarray:
        """A[j, k] = μ_max(j,k) lj lk cos(θj − θk)"""
        return self._coef * np.cos(_differences(theta))

    def forcing(self, theta: np.ndarray, omega: np.ndarray) -> np.ndarray:
        """b[j] = −Σk μ_max(j,k) lj lk sin(θj − θk) ωk² − g μj lj sin θj"""
        s = self._coef * np.sin(_differences(theta))
        # Σk の部分は行列とベクトルのかけ算。まとめて計算するときも使えるように、
        # ω² を縦ベクトル（[..., k, 1]）にして matmul し、最後の軸を取り除く
        centrifugal = (s @ (omega**2)[..., None])[..., 0]
        return -centrifugal - self.g * self.mu * self.l * np.sin(theta)

    def angular_acceleration(self, theta: np.ndarray, omega: np.ndarray) -> np.ndarray:
        """A α = b を解いて α を返す（逆行列は作らない。solve のほうが速く、誤差も小さいため）。"""
        theta = np.asarray(theta, dtype=float)
        omega = np.asarray(omega, dtype=float)
        b = self.forcing(theta, omega)
        # solve にまとめて渡すとき、b は縦ベクトル（[..., n, 1]）の形にする必要がある
        return np.linalg.solve(self.mass_matrix(theta), b[..., None])[..., 0]

    # --- System の形（integrator.py から呼ばれる） ---

    def derivative(self, t: float, y: np.ndarray) -> np.ndarray:
        """dy/dt = [ω, α]。振り子の式には時刻 t は出てこない。"""
        theta, omega = y[: self.n], y[self.n :]
        return np.concatenate([omega, self.angular_acceleration(theta, omega)])

    def energy(self, y: np.ndarray):
        """E = T + V（design.md 2.3）。1つの状態なら float、まとめたものなら配列を返す。"""
        y = np.asarray(y, dtype=float)
        theta, omega = y[..., : self.n], y[..., self.n :]
        lw = self.l * omega
        outer = lw[..., :, None] * lw[..., None, :]
        kinetic = 0.5 * np.sum(self._mu_max * outer * np.cos(_differences(theta)), axis=(-2, -1))
        potential = -self.g * np.sum(self.mu * self.l * np.cos(theta), axis=-1)
        return _scalar_or_array(kinetic + potential)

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

    def tip_position(self, theta: np.ndarray):
        """先端の (x, y)。支点が原点、x は右、y は上が正（design.md 2.2）。"""
        theta = np.asarray(theta, dtype=float)
        x = np.sum(self.l * np.sin(theta), axis=-1)
        y = -np.sum(self.l * np.cos(theta), axis=-1)
        return _scalar_or_array(x), _scalar_or_array(y)

    def tip_acceleration(self, theta: np.ndarray, omega: np.ndarray):
        """先端の加速度の大きさ |a|（design.md 2.7）。"""
        theta = np.asarray(theta, dtype=float)
        omega = np.asarray(omega, dtype=float)
        alpha = self.angular_acceleration(theta, omega)
        ax = np.sum(self.l * (alpha * np.cos(theta) - omega**2 * np.sin(theta)), axis=-1)
        ay = np.sum(self.l * (alpha * np.sin(theta) + omega**2 * np.cos(theta)), axis=-1)
        return _scalar_or_array(np.hypot(ax, ay))


def _scalar_or_array(value: np.ndarray):
    """1つの状態の計算なら float に直す（今までどおり float で受け取れるように）。"""
    return float(value) if np.ndim(value) == 0 else value
