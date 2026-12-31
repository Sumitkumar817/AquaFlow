# Groundwater Model Evaluation & Comparison Report

- **Version**: `1.0.0`
- **Trained at**: `2026-12-31T09:20:04.593798+00:00`
- **Split strategy**: chronological (70% train / 15% val / 15% test)
- **Unit**: `m bgl` (higher = deeper water table)

## Horizon: `next_observation`
- **Selected model**: `RidgeDeltaRegressor`
- **90% residual uncertainty half-width**: `±0.0898 m bgl`
- **Beats persistence baseline (test RMSE)**: `False`

| Model | Val MAE | Val RMSE | Val R² | Test MAE | Test RMSE | Test R² |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| PersistenceBaseline | 0.0538 | 0.3566 | 0.9977 | 0.0341 | 0.1336 | 0.9995 |
| RidgeDeltaRegressor | 0.0619 | 0.3514 | 0.9978 | 0.0414 | 0.136 | 0.9995 |
| RandomForestDeltaRegressor | 0.0642 | 0.3605 | 0.9976 | 0.0425 | 0.143 | 0.9995 |
| GradientBoostingDeltaRegressor | 0.0681 | 0.3548 | 0.9977 | 0.0423 | 0.1408 | 0.9995 |

## Horizon: `7d`
- **Selected model**: `RidgeDeltaRegressor`
- **90% residual uncertainty half-width**: `±0.2473 m bgl`
- **Beats persistence baseline (test RMSE)**: `False`

| Model | Val MAE | Val RMSE | Val R² | Test MAE | Test RMSE | Test R² |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| PersistenceBaseline | 0.1219 | 0.4102 | 0.9969 | 0.1191 | 0.3799 | 0.9962 |
| RidgeDeltaRegressor | 0.1639 | 0.4233 | 0.9967 | 0.1542 | 0.3869 | 0.996 |
| RandomForestDeltaRegressor | 0.2033 | 0.5739 | 0.994 | 0.1586 | 0.3986 | 0.9958 |
| GradientBoostingDeltaRegressor | 0.1549 | 0.4512 | 0.9963 | 0.1314 | 0.3795 | 0.9962 |

## Horizon: `15d`
- **Selected model**: `RidgeDeltaRegressor`
- **90% residual uncertainty half-width**: `±0.4264 m bgl`
- **Beats persistence baseline (test RMSE)**: `False`

| Model | Val MAE | Val RMSE | Val R² | Test MAE | Test RMSE | Test R² |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| PersistenceBaseline | 0.1925 | 0.519 | 0.9951 | 0.215 | 0.6551 | 0.9888 |
| RidgeDeltaRegressor | 0.2433 | 0.5404 | 0.9947 | 0.2658 | 0.6798 | 0.9879 |
| RandomForestDeltaRegressor | 0.2565 | 0.6419 | 0.9925 | 0.2163 | 0.6388 | 0.9893 |
| GradientBoostingDeltaRegressor | 0.2561 | 0.5883 | 0.9937 | 0.2132 | 0.6384 | 0.9893 |

## Horizon: `30d`
- **Selected model**: `RandomForestDeltaRegressor`
- **90% residual uncertainty half-width**: `±0.7806 m bgl`
- **Beats persistence baseline (test RMSE)**: `True`

| Model | Val MAE | Val RMSE | Val R² | Test MAE | Test RMSE | Test R² |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| PersistenceBaseline | 0.3272 | 0.9594 | 0.9832 | 0.3634 | 0.9645 | 0.9756 |
| RidgeDeltaRegressor | 0.4065 | 0.9331 | 0.9841 | 0.4404 | 1.0141 | 0.973 |
| RandomForestDeltaRegressor | 0.3593 | 0.8754 | 0.986 | 0.3578 | 0.9503 | 0.9763 |
| GradientBoostingDeltaRegressor | 0.3631 | 0.8891 | 0.9856 | 0.3682 | 0.9721 | 0.9752 |

