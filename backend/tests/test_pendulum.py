"""n重振り子（physics/pendulum.py）のテスト。docs/design.md の5章に対応する。"""

import math

import numpy as np
import pytest

from physics.integrator import integrate
from physics.pendulum import NPendulum

from .double_pendulum_ref import double_pendulum_alpha

G = 9.81


def simulate(p: NPendulum, theta0, omega0, dt, duration):
    y0 = np.concatenate([theta0, omega0]).astype(float)
    return integrate(p.derivative, y0, dt, round(duration / dt))


def max_energy_drift(p: NPendulum, ys) -> float:
    return p.energy_drift(np.array([p.energy(y) for y in ys]))


def test_energy_is_conserved_n2():
    # ガイドの3-1の完了の条件：n=2、dt=0.001、30秒で、ずれが 0.01% 以内
    p = NPendulum(mass=[1.0, 1.0], length=[1.0, 1.0], g=G)
    ys = simulate(p, [2.0, 2.5], [0.0, 0.0], dt=0.001, duration=30.0)
    assert max_energy_drift(p, ys) < 1e-4


def test_simple_pendulum_period():
    # n=1、小さい角度では周期が 2π√(l/g) になる
    l = 1.5
    p = NPendulum(mass=[1.0], length=[l], g=G)
    dt = 0.001
    ys = simulate(p, [0.05], [0.0], dt=dt, duration=10.0)
    theta = ys[:, 0]
    # θ が + から − に変わる時刻（下向きにゼロを横切る時刻）を、直線で補間して求める
    crossings = []
    for i in range(len(theta) - 1):
        if theta[i] > 0 >= theta[i + 1]:
            frac = theta[i] / (theta[i] - theta[i + 1])
            crossings.append((i + frac) * dt)
    periods = np.diff(crossings)
    expected = 2 * math.pi * math.sqrt(l / G)
    assert len(periods) >= 3
    assert abs(np.mean(periods) - expected) / expected < 1e-3


def test_matches_double_pendulum_formula():
    # n=2 で、2.6 の式をそのまま書いた別の実装と、角加速度が一致する
    rng = np.random.default_rng(0)
    for _ in range(100):
        theta = rng.uniform(-math.pi, math.pi, 2)
        omega = rng.uniform(-5, 5, 2)
        m = rng.uniform(0.1, 10, 2)
        l = rng.uniform(0.1, 2, 2)
        p = NPendulum(mass=m, length=l, g=G)
        alpha = p.angular_acceleration(theta, omega)
        expected = double_pendulum_alpha(theta, omega, m, l, G)
        assert np.allclose(alpha, expected, rtol=0, atol=1e-10)


def test_double_pendulum_trajectory_matches_reference():
    # 別の実装でも RK4 で10秒計算し、軌道が一致する
    m, l = [1.0, 2.0], [1.2, 0.7]
    p = NPendulum(mass=m, length=l, g=G)

    def ref_derivative(t, y):
        a1, a2 = double_pendulum_alpha(y[:2], y[2:], m, l, G)
        return np.array([y[2], y[3], a1, a2])

    y0 = np.array([1.0, -0.5, 0.0, 0.3])
    ours = integrate(p.derivative, y0, 0.001, 10_000)
    ref = integrate(ref_derivative, y0, 0.001, 10_000)
    assert np.max(np.abs(ours - ref)) < 1e-6


def test_stays_at_rest():
    # 真下で止まった状態（すべて0）から始めると、動かない
    p = NPendulum(mass=[1.0, 1.0, 1.0], length=[1.0, 1.0, 1.0], g=G)
    ys = simulate(p, [0, 0, 0], [0, 0, 0], dt=0.001, duration=10.0)
    assert np.all(ys == 0.0)


@pytest.mark.parametrize("n", range(1, 9))
def test_all_n_run_without_error(n):
    # n=1〜8 のどれも、エラーなく計算できる（ずれの記録は docs/energy-drift.md）
    p = NPendulum(mass=[1.0] * n, length=[1.0] * n, g=G)
    ys = simulate(p, [1.0] * n, [0.0] * n, dt=0.001, duration=10.0)
    assert np.all(np.isfinite(ys))
    assert max_energy_drift(p, ys) < 1e-4


def test_tip_acceleration_at_rest_is_zero():
    p = NPendulum(mass=[1.0, 1.0], length=[1.0, 1.0], g=G)
    assert p.tip_acceleration(np.zeros(2), np.zeros(2)) == pytest.approx(0.0, abs=1e-12)


def test_tip_acceleration_horizontal_release_is_g():
    # n=1 で真横（θ=π/2）に止めて放した瞬間、おもりは自由落下と同じで加速度は g
    p = NPendulum(mass=[1.0], length=[1.0], g=G)
    a = p.tip_acceleration(np.array([math.pi / 2]), np.array([0.0]))
    assert a == pytest.approx(G, abs=1e-9)


def test_tip_acceleration_uniform_circular_motion():
    # 無重力（g=0）で n=1 を ω で回すと、等速円運動で加速度は l ω²
    l, w = 1.3, 2.0
    p = NPendulum(mass=[1.0], length=[l], g=0.0)
    a = p.tip_acceleration(np.array([0.4]), np.array([w]))
    assert a == pytest.approx(l * w**2, abs=1e-12)


def test_tip_position():
    p = NPendulum(mass=[1.0, 1.0], length=[1.0, 2.0], g=G)
    x, y = p.tip_position(np.array([math.pi / 2, 0.0]))
    assert (x, y) == (pytest.approx(1.0), pytest.approx(-2.0))


def test_energy_drift_uses_potential_depth_when_g_positive():
    # g > 0 のときは g Σ μj lj で割る。n=1、m=2、l=0.5 なら基準は 9.81
    p = NPendulum(mass=[2.0], length=[0.5], g=G)
    assert p.energy_drift(np.array([-9.81, -9.81 + 0.0981])) == pytest.approx(0.01)


def test_energy_drift_uses_initial_energy_when_g_zero():
    # 無重力（g=0）では基準が0になるので、最初のエネルギー E0 で割る
    p = NPendulum(mass=[1.0], length=[1.0], g=0.0)
    assert p.energy_drift(np.array([2.0, 2.02, 1.99])) == pytest.approx(0.01)


def test_energy_drift_is_zero_when_g_zero_and_at_rest():
    # 無重力で止まっている（E0 = 0）ときは何も動かないので、ずれは0
    p = NPendulum(mass=[1.0, 1.0], length=[1.0, 1.0], g=0.0)
    ys = simulate(p, [0.3, -0.2], [0.0, 0.0], dt=0.001, duration=1.0)
    assert max_energy_drift(p, ys) == 0.0


def test_energy_is_conserved_without_gravity():
    # 無重力で回したときも、エネルギーが保存される
    p = NPendulum(mass=[1.0, 1.0], length=[1.0, 1.0], g=0.0)
    ys = simulate(p, [0.0, 1.0], [3.0, -2.0], dt=0.001, duration=10.0)
    assert max_energy_drift(p, ys) < 1e-4


def test_batched_calls_match_one_by_one():
    # API では全ステップぶんをまとめて計算する（Python の for ループより速いため）。
    # まとめて計算しても、1ステップずつ計算したのと同じ答えになることを確かめる
    rng = np.random.default_rng(1)
    n = 4
    p = NPendulum(mass=rng.uniform(0.5, 2, n), length=rng.uniform(0.5, 2, n), g=G)
    ys = rng.uniform(-3, 3, (50, 2 * n))
    theta, omega = ys[:, :n], ys[:, n:]

    alpha = p.angular_acceleration(theta, omega)
    energy = p.energy(ys)
    accel = p.tip_acceleration(theta, omega)
    x, y = p.tip_position(theta)

    assert alpha.shape == (50, n)
    assert energy.shape == accel.shape == x.shape == y.shape == (50,)
    for i in range(50):
        assert np.allclose(alpha[i], p.angular_acceleration(theta[i], omega[i]), atol=1e-12)
        assert energy[i] == pytest.approx(p.energy(ys[i]), abs=1e-12)
        assert accel[i] == pytest.approx(p.tip_acceleration(theta[i], omega[i]), abs=1e-12)
        assert (x[i], y[i]) == (pytest.approx(p.tip_position(theta[i])[0]), pytest.approx(p.tip_position(theta[i])[1]))
