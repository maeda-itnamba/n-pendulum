"""RK4（physics/integrator.py）のテスト。振り子とは関係なく、答えが分かっている式で確かめる。"""

import numpy as np

from physics.integrator import integrate, rk4_step


def exponential(t, y):
    """dy/dt = y。答えは y = e^t。"""
    return y


def test_one_step_matches_rk4_formula():
    # dy/dt = y で1ステップ進めると、RK4 は e^h のテイラー展開を4次まで合わせた値になる
    h = 0.1
    y1 = rk4_step(exponential, 0.0, np.array([1.0]), h)
    expected = 1 + h + h**2 / 2 + h**3 / 6 + h**4 / 24
    assert abs(y1[0] - expected) < 1e-15


def test_error_is_fourth_order():
    # dt を半分にすると、t = 1 での誤差が約 1/16 になる
    errors = []
    for dt in (0.1, 0.05):
        steps = round(1.0 / dt)
        ys = integrate(exponential, np.array([1.0]), dt, steps)
        errors.append(abs(ys[-1, 0] - np.e))
    ratio = errors[0] / errors[1]
    assert 14 < ratio < 18


def test_integrate_returns_all_states():
    ys = integrate(exponential, np.array([1.0, 2.0]), 0.01, 100)
    assert ys.shape == (101, 2)  # 最初の状態 + 100ステップ
    assert ys[0].tolist() == [1.0, 2.0]


def test_uses_time_argument():
    # dy/dt = cos(t)。答えは y = sin(t)。f が t を正しく受け取っているかを確かめる
    ys = integrate(lambda t, y: np.array([np.cos(t)]), np.array([0.0]), 0.01, 100, t0=0.0)
    assert abs(ys[-1, 0] - np.sin(1.0)) < 1e-10
