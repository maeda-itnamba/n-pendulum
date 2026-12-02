"""差し替えられる物理の型。

RK4（integrator.py）は、この形を満たすものなら何でも計算できる。
三体問題などに差し替えるときは、derivative と energy を持つクラスを作ればよい。
"""

from typing import Protocol

import numpy as np


class System(Protocol):
    def derivative(self, t: float, y: np.ndarray) -> np.ndarray:
        """状態 y の時間微分 dy/dt を返す。"""
        ...

    def energy(self, y: np.ndarray) -> float:
        """状態 y の力学的エネルギーを返す（保存の確かめに使う）。"""
        ...
