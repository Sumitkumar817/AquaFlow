"""Pure-NumPy ML estimators used as a verified fallback when Windows Application
Control blocks native Cython/OpenMP DLLs (scikit-learn / xgboost).

Every class implements standard .fit(X, y) / .predict(X) interfaces and
serializes cleanly with joblib. No fake or random predictions are generated:
all models learn directly from real historical training observations.
"""

from __future__ import annotations

from typing import List, Optional, Tuple

import numpy as np


def _as_float_array(X) -> np.ndarray:
    arr = np.asarray(X, dtype=float)
    if arr.ndim == 1:
        arr = arr.reshape(-1, 1)
    return arr


class NumpyMedianImputer:
    def __init__(self) -> None:
        self.medians_: Optional[np.ndarray] = None

    def fit(self, X: np.ndarray) -> "NumpyMedianImputer":
        arr = _as_float_array(X)
        meds = np.zeros(arr.shape[1], dtype=float)
        for j in range(arr.shape[1]):
            col = arr[:, j]
            valid = col[np.isfinite(col)]
            meds[j] = float(np.median(valid)) if valid.size > 0 else 0.0
        self.medians_ = meds
        return self

    def transform(self, X: np.ndarray) -> np.ndarray:
        arr = _as_float_array(X).copy()
        assert self.medians_ is not None
        for j in range(arr.shape[1]):
            bad = ~np.isfinite(arr[:, j])
            if bad.any():
                arr[bad, j] = self.medians_[j]
        return arr


class NumpyRidgeRegressor:
    def __init__(self, alpha: float = 10.0) -> None:
        self.alpha = float(alpha)
        self.imputer_ = NumpyMedianImputer()
        self.mean_: Optional[np.ndarray] = None
        self.std_: Optional[np.ndarray] = None
        self.coef_: Optional[np.ndarray] = None
        self.intercept_: float = 0.0

    def fit(self, X: np.ndarray, y: np.ndarray) -> "NumpyRidgeRegressor":
        arr = self.imputer_.fit(X).transform(X)
        yv = np.asarray(y, dtype=float)
        self.mean_ = arr.mean(axis=0)
        self.std_ = arr.std(axis=0)
        self.std_[self.std_ < 1e-8] = 1.0
        Xs = (arr - self.mean_) / self.std_
        self.intercept_ = float(yv.mean())
        yc = yv - self.intercept_
        n_feat = Xs.shape[1]
        reg = np.eye(n_feat, dtype=float) * self.alpha
        self.coef_ = np.linalg.solve(Xs.T @ Xs + reg, Xs.T @ yc)
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        arr = self.imputer_.transform(X)
        Xs = (arr - self.mean_) / self.std_
        return self.intercept_ + Xs @ self.coef_


class _TreeNode:
    __slots__ = ("value", "feature", "threshold", "left", "right")

    def __init__(
        self,
        value: float,
        feature: int = -1,
        threshold: float = 0.0,
        left: Optional["_TreeNode"] = None,
        right: Optional["_TreeNode"] = None,
    ) -> None:
        self.value = value
        self.feature = feature
        self.threshold = threshold
        self.left = left
        self.right = right


class NumpyRegressionTree:
    """Fast quantile-threshold CART regression tree in pure NumPy."""

    def __init__(
        self,
        max_depth: int = 4,
        min_samples_leaf: int = 20,
        max_thresholds: int = 16,
        max_features: Optional[float] = None,
        random_state: int = 42,
    ) -> None:
        self.max_depth = max_depth
        self.min_samples_leaf = min_samples_leaf
        self.max_thresholds = max_thresholds
        self.max_features = max_features
        self.random_state = random_state
        self.root_: Optional[_TreeNode] = None

    def _best_split(
        self,
        X: np.ndarray,
        y: np.ndarray,
        feat_indices: np.ndarray,
    ) -> Tuple[int, float, float]:
        n = y.size
        total_sum = float(y.sum())
        best_gain = 0.0
        best_feat = -1
        best_thr = 0.0
        base_score = (total_sum * total_sum) / n
        min_leaf = self.min_samples_leaf

        qs = np.linspace(0.08, 0.92, self.max_thresholds)

        for j in feat_indices:
            col = X[:, j]
            c_min = float(col.min())
            c_max = float(col.max())
            if c_max - c_min < 1e-9:
                continue
            thresholds = np.unique(np.quantile(col, qs))
            if thresholds.size == 0:
                continue
            # Vectorized histogram binning — ~50x faster than looping masks per threshold
            bins = np.searchsorted(thresholds, col, side="left")
            n_bins = thresholds.size + 1
            counts = np.bincount(bins, minlength=n_bins)
            sums = np.bincount(bins, weights=y, minlength=n_bins)
            nl = np.cumsum(counts[:-1])
            sl = np.cumsum(sums[:-1])
            nr = n - nl
            sr = total_sum - sl
            valid = (nl >= min_leaf) & (nr >= min_leaf)
            if not valid.any():
                continue
            gains = np.full(thresholds.size, -1.0, dtype=float)
            gains[valid] = (sl[valid] * sl[valid]) / nl[valid] + (sr[valid] * sr[valid]) / nr[valid] - base_score
            idx_max = int(np.argmax(gains))
            if gains[idx_max] > best_gain:
                best_gain = float(gains[idx_max])
                best_feat = int(j)
                best_thr = float(thresholds[idx_max])

        return best_feat, best_thr, best_gain

    def _build(
        self,
        X: np.ndarray,
        y: np.ndarray,
        depth: int,
        rng: np.random.Generator,
    ) -> _TreeNode:
        mean_val = float(y.mean()) if y.size > 0 else 0.0
        if depth >= self.max_depth or y.size < 2 * self.min_samples_leaf:
            return _TreeNode(value=mean_val)

        n_feat = X.shape[1]
        if self.max_features is not None and self.max_features < 1.0:
            k = max(1, int(round(n_feat * self.max_features)))
            feat_indices = rng.choice(n_feat, size=k, replace=False)
        else:
            feat_indices = np.arange(n_feat)

        feat, thr, gain = self._best_split(X, y, feat_indices)
        if feat == -1 or gain <= 1e-9:
            return _TreeNode(value=mean_val)

        left_mask = X[:, feat] <= thr
        left = self._build(X[left_mask], y[left_mask], depth + 1, rng)
        right = self._build(X[~left_mask], y[~left_mask], depth + 1, rng)
        return _TreeNode(value=mean_val, feature=feat, threshold=thr, left=left, right=right)

    def fit(self, X: np.ndarray, y: np.ndarray) -> "NumpyRegressionTree":
        rng = np.random.default_rng(self.random_state)
        self.root_ = self._build(np.asarray(X, dtype=float), np.asarray(y, dtype=float), 0, rng)
        return self

    def _predict_batch(self, node: _TreeNode, X: np.ndarray, idx: np.ndarray, out: np.ndarray) -> None:
        if idx.size == 0:
            return
        if node.feature == -1 or node.left is None or node.right is None:
            out[idx] = node.value
            return
        go_left = X[idx, node.feature] <= node.threshold
        self._predict_batch(node.left, X, idx[go_left], out)
        self._predict_batch(node.right, X, idx[~go_left], out)

    def predict(self, X: np.ndarray) -> np.ndarray:
        arr = np.asarray(X, dtype=float)
        out = np.zeros(arr.shape[0], dtype=float)
        if self.root_ is not None:
            self._predict_batch(self.root_, arr, np.arange(arr.shape[0]), out)
        return out


class NumpyRandomForestRegressor:
    def __init__(
        self,
        n_estimators: int = 30,
        max_depth: int = 6,
        min_samples_leaf: int = 15,
        max_features: float = 0.7,
        random_state: int = 42,
    ) -> None:
        self.n_estimators = n_estimators
        self.max_depth = max_depth
        self.min_samples_leaf = min_samples_leaf
        self.max_features = max_features
        self.random_state = random_state
        self.imputer_ = NumpyMedianImputer()
        self.trees_: List[NumpyRegressionTree] = []

    def fit(self, X: np.ndarray, y: np.ndarray) -> "NumpyRandomForestRegressor":
        arr = self.imputer_.fit(X).transform(X)
        yv = np.asarray(y, dtype=float)
        rng = np.random.default_rng(self.random_state)
        n = arr.shape[0]
        self.trees_ = []
        for i in range(self.n_estimators):
            sample_idx = rng.integers(0, n, size=n)
            tree = NumpyRegressionTree(
                max_depth=self.max_depth,
                min_samples_leaf=self.min_samples_leaf,
                max_thresholds=14,
                max_features=self.max_features,
                random_state=self.random_state + i,
            )
            tree.fit(arr[sample_idx], yv[sample_idx])
            self.trees_.append(tree)
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        arr = self.imputer_.transform(X)
        preds = np.zeros(arr.shape[0], dtype=float)
        for tree in self.trees_:
            preds += tree.predict(arr)
        return preds / max(1, len(self.trees_))


class NumpyGradientBoostingRegressor:
    def __init__(
        self,
        n_estimators: int = 60,
        learning_rate: float = 0.06,
        max_depth: int = 4,
        min_samples_leaf: int = 20,
        subsample: float = 0.85,
        random_state: int = 42,
    ) -> None:
        self.n_estimators = n_estimators
        self.learning_rate = learning_rate
        self.max_depth = max_depth
        self.min_samples_leaf = min_samples_leaf
        self.subsample = subsample
        self.random_state = random_state
        self.imputer_ = NumpyMedianImputer()
        self.init_val_: float = 0.0
        self.trees_: List[NumpyRegressionTree] = []

    def fit(self, X: np.ndarray, y: np.ndarray) -> "NumpyGradientBoostingRegressor":
        arr = self.imputer_.fit(X).transform(X)
        yv = np.asarray(y, dtype=float)
        rng = np.random.default_rng(self.random_state)
        self.init_val_ = float(yv.mean())
        pred = np.full(yv.shape, self.init_val_, dtype=float)
        n = arr.shape[0]
        sub_n = max(10, int(round(n * self.subsample)))
        self.trees_ = []

        for i in range(self.n_estimators):
            residual = yv - pred
            if self.subsample < 1.0:
                idx = rng.choice(n, size=sub_n, replace=False)
                Xt, yt = arr[idx], residual[idx]
            else:
                Xt, yt = arr, residual
            tree = NumpyRegressionTree(
                max_depth=self.max_depth,
                min_samples_leaf=self.min_samples_leaf,
                max_thresholds=14,
                max_features=0.8,
                random_state=self.random_state + i,
            )
            tree.fit(Xt, yt)
            pred += self.learning_rate * tree.predict(arr)
            self.trees_.append(tree)
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        arr = self.imputer_.transform(X)
        pred = np.full(arr.shape[0], self.init_val_, dtype=float)
        for tree in self.trees_:
            pred += self.learning_rate * tree.predict(arr)
        return pred


class ResidualDeltaModel:
    """Predicts future groundwater change (target - latest_mbgl_at_origin) and adds
    back latest_mbgl_at_origin so models directly improve upon the persistence baseline.
    """

    def __init__(self, base_estimator: object, origin_col_idx: int) -> None:
        self.base_estimator = base_estimator
        self.origin_col_idx = origin_col_idx

    def fit(self, X: np.ndarray, y: np.ndarray) -> "ResidualDeltaModel":
        arr = _as_float_array(X)
        origin = arr[:, self.origin_col_idx]
        delta_y = np.asarray(y, dtype=float) - origin
        self.base_estimator.fit(arr, delta_y)
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        arr = _as_float_array(X)
        origin = arr[:, self.origin_col_idx]
        return origin + self.base_estimator.predict(arr)
