"""二重振り子の角加速度を、docs/design.md 2.6 の式をそのまま書いて求める。

physics/pendulum.py（行列の形）とは別の書き方で、答え合わせのためだけに使う。
"""

import math


def double_pendulum_alpha(theta, omega, m, l, g):
    t1, t2 = theta
    w1, w2 = omega
    m1, m2 = m
    l1, l2 = l
    delta = t1 - t2
    d = 2 * m1 + m2 - m2 * math.cos(2 * delta)
    a1 = (
        -g * (2 * m1 + m2) * math.sin(t1)
        - m2 * g * math.sin(t1 - 2 * t2)
        - 2 * math.sin(delta) * m2 * (w2**2 * l2 + w1**2 * l1 * math.cos(delta))
    ) / (l1 * d)
    a2 = (
        2
        * math.sin(delta)
        * (
            w1**2 * l1 * (m1 + m2)
            + g * (m1 + m2) * math.cos(t1)
            + w2**2 * l2 * m2 * math.cos(delta)
        )
    ) / (l2 * d)
    return a1, a2
