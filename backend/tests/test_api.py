"""POST /api/simulate のテスト。docs/design.md の6章（入力の上限）と7章（API）に対応する。

TestClient を使うと、サーバーを起動しなくても、HTTP でリクエストを送ったのと同じ確かめ方ができる。
"""

import math

import numpy as np
import pytest
from fastapi.testclient import TestClient

from main import app
from physics.integrator import integrate
from physics.pendulum import NPendulum

client = TestClient(app)

# ふつうの入力。テストごとに一部だけ変えて使う
VALID = {
    "n": 2,
    "theta0": [2.0, 2.5],
    "omega0": [0.0, 0.5],
    "mass": [1.0, 2.0],
    "length": [1.0, 0.7],
    "g": 9.81,
    "dt": 0.001,
    "duration": 2.0,
}


def post(**changes):
    return client.post("/api/simulate", json={**VALID, **changes})


@pytest.fixture(scope="module")
def result():
    # 同じ計算を何度もしないように、ふつうの入力の結果を1回だけ作って使い回す
    res = post()
    assert res.status_code == 200
    return res.json()


@pytest.fixture(scope="module")
def full_steps():
    # 答え合わせ用：API を通さずに physics/ で直接、間引かずに全ステップを計算する
    p = NPendulum(VALID["mass"], VALID["length"], VALID["g"])
    y0 = np.array(VALID["theta0"] + VALID["omega0"])
    steps = round(VALID["duration"] / VALID["dt"])
    return p, integrate(p.derivative, y0, VALID["dt"], steps)


# --- ふつうの入力 ---


def test_returns_arrays_with_matching_lengths(result):
    frames = len(result["t"])
    for key in ("theta", "omega", "energy", "tip_accel"):
        assert len(result[key]) == frames
    assert all(len(row) == VALID["n"] for row in result["theta"])
    assert all(len(row) == VALID["n"] for row in result["omega"])


def test_frames_are_about_one_sixtieth_second(result):
    # 1/60 秒ごとに間引く。dt の区切りに合わせるので、間隔は 1/60 ± dt の範囲になる
    t = np.array(result["t"])
    assert t[0] == 0.0
    assert t[-1] == pytest.approx(VALID["duration"])
    gaps = np.diff(t)
    assert np.all(gaps > 1 / 60 - VALID["dt"] - 1e-9)
    assert np.all(gaps < 1 / 60 + VALID["dt"] + 1e-9)
    # 2秒なら 0, 1/60, …, 120/60 の121コマ
    assert len(t) == 121


def test_first_frame_is_initial_state(result):
    assert result["theta"][0] == VALID["theta0"]
    assert result["omega"][0] == VALID["omega0"]


def test_values_are_rounded_to_four_decimals(result):
    # データを小さくするため、返す値は小数4桁に丸める（design.md 3.4）
    values = (
        result["t"]
        + result["energy"]
        + result["tip_accel"]
        + [v for row in result["theta"] + result["omega"] for v in row]
        + list(result["max_tip_accel"].values())
    )
    assert all(round(v, 4) == v for v in values)


def test_frames_match_physics(result, full_steps):
    # 返った θ が、physics/ で直接計算した同じ時刻の θ と一致する（丸めの分だけずれてよい）
    _, ys = full_steps
    for t, theta in zip(result["t"], result["theta"]):
        i = round(t / VALID["dt"])
        assert np.allclose(theta, ys[i, : VALID["n"]], atol=5e-5)


def test_max_tip_accel_is_searched_over_all_steps(result, full_steps):
    # 最大値は間引く前の全ステップで探す。間引くと本当のピークを見逃すため（design.md 3.4）
    p, ys = full_steps
    n = VALID["n"]
    accels = [p.tip_acceleration(y[:n], y[n:]) for y in ys]
    i = int(np.argmax(accels))
    x, y = p.tip_position(ys[i, :n])
    m = result["max_tip_accel"]
    assert m["value"] == pytest.approx(accels[i], abs=1e-4)
    assert m["t"] == pytest.approx(i * VALID["dt"], abs=1e-4)
    assert m["x"] == pytest.approx(x, abs=1e-4)
    assert m["y"] == pytest.approx(y, abs=1e-4)
    # 間引いた配列の中の最大値よりも小さくなることはない
    assert m["value"] >= max(result["tip_accel"]) - 1e-4


def test_energy_drift_matches_physics(result, full_steps):
    p, ys = full_steps
    expected = p.energy_drift(np.array([p.energy(y) for y in ys]))
    assert result["energy_drift"] == pytest.approx(expected, rel=1e-6, abs=1e-15)
    assert result["energy"][0] == pytest.approx(p.energy(ys[0]), abs=1e-4)


def test_n1_and_n8_work():
    for n in (1, 8):
        res = post(
            n=n, theta0=[0.5] * n, omega0=[0.0] * n, mass=[1.0] * n, length=[0.5] * n, duration=0.5
        )
        assert res.status_code == 200, res.text
        assert len(res.json()["theta"][0]) == n


def test_zero_gravity_is_allowed():
    res = post(g=0.0, duration=0.5)
    assert res.status_code == 200, res.text


# --- おかしな入力は 422 エラー ---


@pytest.mark.parametrize(
    "changes",
    [
        {"length": [-1.0, 1.0]},  # 負の長さ
        {"length": [0.0, 1.0]},  # 長さ 0
        {"length": [2.5, 1.0]},  # 長すぎる
        {"mass": [0.0, 1.0]},  # 質量 0
        {"mass": [11.0, 1.0]},  # 重すぎる
        {"theta0": [4.0, 0.0]},  # π を超える角度
        {"omega0": [25.0, 0.0]},  # 速すぎる角速度
        {"g": -1.0},  # 負の重力
        {"g": 31.0},
        {"dt": 0.0},
        {"dt": 0.00005},
        {"dt": 0.02},
        {"duration": 0.0},
        {"duration": -1.0},
        {"duration": 61.0},
        {"n": 0, "theta0": [], "omega0": [], "mass": [], "length": []},
        {"n": 9, "theta0": [0.0] * 9, "omega0": [0.0] * 9, "mass": [1.0] * 9, "length": [1.0] * 9},
        {"theta0": [1.0]},  # 配列の長さが n と違う
        {"mass": [1.0, 1.0, 1.0]},
    ],
)
def test_invalid_input_is_rejected(changes):
    assert post(**changes).status_code == 422


def test_missing_field_is_rejected():
    body = {k: v for k, v in VALID.items() if k != "g"}
    assert client.post("/api/simulate", json=body).status_code == 422


def test_nan_is_rejected():
    # JSON の規格外だが Python は NaN を送れてしまう。NaN は範囲チェックをすり抜けやすいので確かめる
    body = '{"n": 1, "theta0": [NaN], "omega0": [0], "mass": [1], "length": [1], "g": 9.81, "dt": 0.001, "duration": 1}'
    res = client.post("/api/simulate", content=body, headers={"Content-Type": "application/json"})
    assert res.status_code == 422


def test_too_many_steps_is_rejected_with_message():
    # dt = 0.0001 で 20 秒は 20万ステップ。上限の10万を超える（design.md 6章）
    res = post(dt=0.0001, duration=20.0)
    assert res.status_code == 422
    assert "dt" in res.text and "秒数" in res.text


def test_angles_at_pi_are_allowed():
    # 範囲の端（ちょうど ±π）は入力してよい
    res = post(theta0=[math.pi, -math.pi], duration=0.1)
    assert res.status_code == 200, res.text
