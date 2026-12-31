import { useEffect, useState } from 'react';
import {
  fetchGroundwaterDistricts,
  fetchGroundwaterMetrics,
} from '../api/groundwater';
import { getTrendMeta } from '../utils/groundwaterSeverity';
import { BarChart } from './BarChart';
import { Icon } from './Icon';

const HORIZONS = [
  { id: 'next_observation', label: 'Next obs.' },
  { id: '7d', label: '7-day' },
  { id: '15d', label: '15-day' },
  { id: '30d', label: '30-day' },
];

const VIEW_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'hydrology', label: 'Deflection & Hydrology' },
  { id: 'districts', label: 'Districts' },
  { id: 'accuracy', label: 'Model Accuracy' },
];

const CPHEEO_LPCD = 135; // Litres per capita per day (urban India standard)

function trendBadge(status) {
  if (status === 'critical_depletion') {
    return { cls: 'tag-open', text: 'Critical depletion' };
  }
  if (status === 'declining') {
    return { cls: 'tag-open', text: 'Declining' };
  }
  if (status === 'improving') {
    return { cls: 'tag-resolved', text: 'Improving' };
  }
  return {
    cls: 'tag-progress',
    text: status === 'stable' ? 'Stable' : 'Limited history',
  };
}

export function GroundwaterPanel({
  location,
  horizon,
  onHorizonChange,
  onPredict,
  prediction,
  predictLoading,
  elevationM = null,
  rain7dTotalMm = null,
  et07dTotalMm = null,
  netRecharge7dMm = null,
  userDailyAvgLitres = null,
}) {
  const [activeView, setActiveView] = useState('overview');
  const [householdSize, setHouseholdSize] = useState(4);
  const [districts, setDistricts] = useState(null);
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    let active = true;
    fetchGroundwaterDistricts()
      .then((data) => {
        if (active) setDistricts(data);
      })
      .catch(() => {
        if (active) setDistricts(null);
      });

    fetchGroundwaterMetrics()
      .then((data) => {
        if (active) setMetrics(data);
      })
      .catch(() => {
        if (active) setMetrics(null);
      });

    return () => {
      active = false;
    };
  }, []);

  const isPredictionReady =
    prediction?.status === 'ok' && prediction.predicted_level_mbgl !== null;
  const stStats = prediction?.station_analytics || null;
  const trendMeta = isPredictionReady
    ? getTrendMeta(prediction.predicted_deflection_m)
    : null;

  const waterTableAsl =
    isPredictionReady && elevationM !== null
      ? Number((elevationM - prediction.station.latest_actual_mbgl).toFixed(2))
      : null;

  const cpheeoTarget = householdSize * CPHEEO_LPCD;
  const cpheeoDiff =
    userDailyAvgLitres !== null ? userDailyAvgLitres - cpheeoTarget : null;

  const chartBars = isPredictionReady
    ? [
        ...(prediction.recent_actual_history || []).slice(-6).map((item) => ({
          label: item.date.slice(5),
          value: String(item.actual_mbgl),
          height: 50,
          raw: item.actual_mbgl,
          variant: item.is_anomaly ? 'anom' : undefined,
        })),
        {
          label: prediction.forecast_date
            ? `${prediction.forecast_date.slice(5)} (AI)`
            : 'Next (AI)',
          value: `${prediction.predicted_level_mbgl}`,
          height: 50,
          raw: prediction.predicted_level_mbgl,
          variant: 'pred',
        },
      ]
    : [];

  if (chartBars.length > 0) {
    const maxVal = Math.max(...chartBars.map((b) => b.raw), 1);
    chartBars.forEach((b) => {
      b.height = Math.max(16, Math.round((b.raw / maxVal) * 92));
    });
  }

  const horizonMetrics = metrics?.horizons?.[horizon] || null;

  return (
    <section className="mt" aria-labelledby="gw-ai-heading">
      <div className="card">
        <div className="heatmap-head">
          <div>
            <h3 id="gw-ai-heading" className="flush">
              <Icon name="layer-group" />
              Groundwater Depth Intelligence (m bgl) — {location}
            </h3>
            <p style={{ fontSize: '.84rem', marginTop: '4px' }}>
              Actual government telemetry readings are kept strictly separate
              from AI-predicted estimates. Higher <b>m bgl</b> means a deeper
              water table.
            </p>
          </div>
          <div className="gw-horizons" role="group" aria-label="Forecast horizon">
            {HORIZONS.map((h) => (
              <button
                key={h.id}
                type="button"
                className={`btn btn-sm ${
                  horizon === h.id ? 'btn-forest' : 'btn-ghost'
                }`}
                onClick={() => onHorizonChange(h.id)}
              >
                {h.label}
              </button>
            ))}
          </div>
        </div>

        {/* Section switcher buttons */}
        <div className="gw-horizons mt-sm" role="group" aria-label="Groundwater data views">
          {VIEW_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`btn btn-sm ${
                activeView === t.id ? 'btn-pink' : 'btn-ghost'
              }`}
              onClick={() => setActiveView(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ---------- OVERVIEW VIEW ---------- */}
        {activeView === 'overview' && (
          <div className="mt">
            {predictLoading ? (
              <p role="status">
                Running groundwater prediction for {location}…
              </p>
            ) : isPredictionReady ? (
              <>
                <div className="grid g2">
                  <div className="env-item gw-actual-box">
                    <div className="env-ico">
                      <Icon name="water" />
                    </div>
                    <div>
                      <span className="tag tag-resolved" style={{ marginBottom: '6px' }}>
                        Actual Govt. Measurement
                      </span>
                      <div className="env-val">
                        {prediction.station.latest_actual_mbgl} m bgl
                      </div>
                      <div className="env-hint">
                        {prediction.station.station_name} (
                        {prediction.station.district}) ·{' '}
                        {prediction.station.distance_km} km away
                      </div>
                      <div className="env-lbl">
                        Source: {prediction.station.agency || 'Delhi SW GW'} ·
                        Last obs: {prediction.station.latest_observation_date}
                        {stStats
                          ? ` (${stStats.days_since_last_obs}d ago)`
                          : ''}
                      </div>
                    </div>
                  </div>

                  <div className="env-item gw-pred-box">
                    <div className="env-ico">
                      <Icon name="wand-magic-sparkles" />
                    </div>
                    <div>
                      <span
                        className={`tag ${trendMeta.badgeClass}`}
                        style={{ marginBottom: '6px' }}
                      >
                        {trendMeta.label}
                      </span>
                      <div className="env-val">
                        {prediction.predicted_level_mbgl} m bgl
                      </div>
                      <div className="env-hint">
                        {trendMeta.detail}
                        {prediction.forecast_date
                          ? ` Target: ${prediction.forecast_date}.`
                          : ''}
                      </div>
                      <div className="env-lbl">
                        {prediction.uncertainty_interval
                          ? `90% CI: ${prediction.uncertainty_interval.lower_mbgl}–${prediction.uncertainty_interval.upper_mbgl} m (±${prediction.uncertainty_interval.half_width_mbgl} m) · `
                          : ''}
                        {prediction.model_name} v{prediction.model_version}
                      </div>
                    </div>
                  </div>
                </div>

                {stStats?.coordinate_warning && (
                  <div className="note mt-sm" role="status">
                    <Icon name="triangle-exclamation" />
                    <span>{stStats.coordinate_warning}</span>
                  </div>
                )}

                {chartBars.length > 0 && (
                  <div className="mt">
                    <BarChart
                      icon="chart-column"
                      title={`Recent Actual Daily Readings vs ${horizon} AI Forecast (m bgl)`}
                      bars={chartBars}
                      legend={[
                        { variant: 'normal', label: 'Actual observation' },
                        { variant: 'anom', label: 'Flagged anomaly' },
                        { variant: 'pred', label: 'AI-predicted estimate' },
                      ]}
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="note" role="status">
                <Icon name="circle-info" />
                <span>
                  {prediction ? (
                    <>
                      <b>Groundwater forecast unavailable</b> ({prediction.status}):{' '}
                      {prediction.message}
                    </>
                  ) : (
                    'Click "Predict Upcoming Level" above to run the AI model for this location.'
                  )}
                </span>
              </div>
            )}
          </div>
        )}

        {/* ---------- DEFLECTION & HYDROLOGY VIEW ---------- */}
        {activeView === 'hydrology' && (
          <div className="mt">
            {isPredictionReady && stStats ? (
              <>
                <div className="env-grid">
                  <div className="env-item">
                    <div className="env-ico">
                      <Icon name="chart-line" />
                    </div>
                    <div>
                      <div className="env-lbl">Depth Anomaly vs Station Mean</div>
                      <div className="env-val">
                        {stStats.depth_anomaly_m > 0 ? '+' : ''}
                        {stStats.depth_anomaly_m} m
                      </div>
                      <div className="env-hint">
                        {stStats.depth_anomaly_m > 0
                          ? `Deeper than mean (${stStats.historical_mean_mbgl} m)`
                          : `Shallower than mean (${stStats.historical_mean_mbgl} m)`}
                      </div>
                    </div>
                  </div>

                  <div className="env-item">
                    <div className="env-ico">
                      <Icon name="cloud-rain" />
                    </div>
                    <div>
                      <div className="env-lbl">Monsoon Recharge Recovery</div>
                      <div className="env-val">
                        {stStats.monsoon_recovery_m !== null
                          ? `${stStats.monsoon_recovery_m > 0 ? '+' : ''}${stStats.monsoon_recovery_m} m`
                          : 'N/A'}
                      </div>
                      <div className="env-hint">
                        {stStats.pre_monsoon_mean_mbgl !== null &&
                        stStats.post_monsoon_mean_mbgl !== null
                          ? `Apr–May ${stStats.pre_monsoon_mean_mbgl}m → Oct–Nov ${stStats.post_monsoon_mean_mbgl}m`
                          : 'Insufficient Apr–May / Oct–Nov readings'}
                      </div>
                    </div>
                  </div>

                  <div className="env-item">
                    <div className="env-ico">
                      <Icon name="layer-group" />
                    </div>
                    <div>
                      <div className="env-lbl">Water Table Elevation (ASL)</div>
                      <div className="env-val">
                        {waterTableAsl !== null ? `${waterTableAsl} m` : 'N/A'}
                      </div>
                      <div className="env-hint">
                        {elevationM !== null
                          ? `Open-Meteo ${elevationM} m − ${prediction.station.latest_actual_mbgl} m bgl`
                          : 'Requires Open-Meteo elevation'}
                      </div>
                    </div>
                  </div>

                  <div className="env-item">
                    <div className="env-ico">
                      <Icon name="water" />
                    </div>
                    <div>
                      <div className="env-lbl">7-Day Net Recharge (Rain − ET₀)</div>
                      <div className="env-val">
                        {netRecharge7dMm !== null
                          ? `${netRecharge7dMm > 0 ? '+' : ''}${netRecharge7dMm} mm`
                          : 'N/A'}
                      </div>
                      <div className="env-hint">
                        {rain7dTotalMm !== null && et07dTotalMm !== null
                          ? `Rain ${rain7dTotalMm} mm − ET₀ ${et07dTotalMm} mm`
                          : 'Live Open-Meteo evapotranspiration'}
                      </div>
                    </div>
                  </div>

                  <div className="env-item">
                    <div className="env-ico">
                      <Icon name="triangle-exclamation" />
                    </div>
                    <div>
                      <div className="env-lbl">Annual Depletion Slope</div>
                      <div className="env-val">
                        {stStats.annual_depletion_slope_m_per_yr !== null
                          ? `${stStats.annual_depletion_slope_m_per_yr > 0 ? '+' : ''}${stStats.annual_depletion_slope_m_per_yr} m/yr`
                          : 'N/A'}
                      </div>
                      <div className="env-hint">
                        {stStats.years_to_20m_warning !== null
                          ? `Linear est.: ~${stStats.years_to_20m_warning} yrs to 20 m bgl`
                          : stStats.years_to_30m_warning !== null
                            ? `Linear est.: ~${stStats.years_to_30m_warning} yrs to 30 m bgl`
                            : 'No rising-depth warning threshold crossed'}
                      </div>
                    </div>
                  </div>

                  <div className="env-item">
                    <div className="env-ico">
                      <Icon name="circle-check" />
                    </div>
                    <div>
                      <div className="env-lbl">Data Freshness &amp; Quality</div>
                      <div className="env-val">
                        {prediction.station.observation_count} daily obs.
                      </div>
                      <div className="env-hint">
                        {stStats.earliest_observation_date} →{' '}
                        {prediction.station.latest_observation_date} ·{' '}
                        {stStats.anomaly_pct}% flagged ({stStats.anomaly_count})
                      </div>
                    </div>
                  </div>
                </div>

                <div className="note mt" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
                  <Icon name="users" />
                  <span style={{ flex: 1 }}>
                    <b>CPHEEO Benchmark (135 LPCD):</b> For a household of{' '}
                    <select
                      aria-label="Household size"
                      value={householdSize}
                      onChange={(e) => setHouseholdSize(Number(e.target.value))}
                      style={{
                        padding: '3px 8px',
                        borderRadius: '6px',
                        border: '1px solid #c3d6cb',
                        margin: '0 4px',
                        fontWeight: 700,
                      }}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>{' '}
                    people, recommended target is <b>{cpheeoTarget} L/day</b>.
                    {cpheeoDiff !== null && (
                      <>
                        {' '}
                        Your daily average ({userDailyAvgLitres} L) is{' '}
                        <b className="pink">
                          {Math.abs(cpheeoDiff)} L{' '}
                          {cpheeoDiff > 0 ? 'above' : 'below'}
                        </b>{' '}
                        norm.
                      </>
                    )}
                  </span>
                </div>
              </>
            ) : (
              <div className="note" role="status">
                <Icon name="circle-info" />
                <span>
                  Click <b>Predict Upcoming Level</b> or search a Delhi-NCR
                  location with a nearby station to inspect real deflection,
                  recharge, and freshness metrics.
                </span>
              </div>
            )}
          </div>
        )}

        {/* ---------- DISTRICTS VIEW ---------- */}
        {activeView === 'districts' && (
          <div className="mt">
            {districts?.status === 'ok' && districts.districts?.length > 0 ? (
              <>
                <p style={{ fontSize: '.82rem', marginBottom: '12px' }}>
                  Aggregated from real station observations ({districts.district_count}{' '}
                  Delhi districts). District averages do not represent exact depth
                  at every point inside a district.
                </p>
                <div
                  className="tbl-wrap"
                  tabIndex={0}
                  role="region"
                  aria-label="Delhi district groundwater comparison"
                >
                  <table>
                    <thead>
                      <tr>
                        <th>District</th>
                        <th>Stations</th>
                        <th>Mean / Median (m bgl)</th>
                        <th>Latest</th>
                        <th>Depletion Rate</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {districts.districts.map((d) => {
                        const badge = trendBadge(d.trend_status);
                        return (
                          <tr key={d.district}>
                            <td data-label="District">
                              <b style={{ color: 'var(--forest)' }}>{d.district}</b>
                            </td>
                            <td data-label="Stations">
                              {d.station_count} ({d.observation_count} daily obs.)
                            </td>
                            <td data-label="Mean / Median">
                              {d.mean_mbgl} / {d.median_mbgl}
                            </td>
                            <td data-label="Latest">
                              {d.latest_mbgl} m ({d.latest_date})
                            </td>
                            <td data-label="Depletion Rate">
                              {d.annual_depletion_rate_m_per_yr !== null
                                ? `${d.annual_depletion_rate_m_per_yr > 0 ? '+' : ''}${d.annual_depletion_rate_m_per_yr} m/yr`
                                : '—'}
                            </td>
                            <td data-label="Status">
                              <span className={`tag ${badge.cls}`}>{badge.text}</span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="note" role="status">
                <Icon name="circle-info" />
                <span>District analysis is unavailable right now.</span>
              </div>
            )}
          </div>
        )}

        {/* ---------- MODEL ACCURACY VIEW ---------- */}
        {activeView === 'accuracy' && (
          <div className="mt">
            <div className="note mb">
              <Icon name="circle-info" />
              <span>
                <b>Data frequency:</b> Raw CSV is <b>6-hourly telemetry</b> (4
                readings/day, median gap <code>0.25d</code>), aggregated to{' '}
                <b>daily station medians</b> (<code>1.0d</code> gap,{' '}
                <b>14,733 rows</b>) for 7-day, 15-day &amp; 30-day forecasting.
                Monthly &amp; yearly summaries are exported in{' '}
                <code>AI-Model/datasets/processed/</code>.
              </span>
            </div>

            {horizonMetrics?.status === 'trained' ? (
              <>
                <p style={{ fontSize: '.84rem', marginBottom: '12px' }}>
                  Horizon: <b>{horizon}</b> · Selected:{' '}
                  <b>{horizonMetrics.selected_model}</b> · 90% CI half-width:{' '}
                  <b>±{horizonMetrics.uncertainty_90_half_width_mbgl} m bgl</b> ·
                  Beats Persistence Baseline (test RMSE):{' '}
                  <span className="pink">
                    {horizonMetrics.beats_persistence_baseline_test ? 'Yes' : 'No'}
                  </span>
                </p>
                <div
                  className="tbl-wrap"
                  tabIndex={0}
                  role="region"
                  aria-label={`Evaluation metrics for ${horizon}`}
                >
                  <table>
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>Val MAE</th>
                        <th>Val RMSE</th>
                        <th>Test MAE</th>
                        <th>Test RMSE</th>
                        <th>Test R²</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(horizonMetrics.comparisons || {}).map(
                        ([name, m]) => (
                          <tr key={name}>
                            <td data-label="Model">
                              <b>{name}</b>
                            </td>
                            <td data-label="Val MAE">{m.val_metrics.mae}</td>
                            <td data-label="Val RMSE">{m.val_metrics.rmse}</td>
                            <td data-label="Test MAE">{m.test_metrics.mae}</td>
                            <td data-label="Test RMSE">{m.test_metrics.rmse}</td>
                            <td data-label="Test R²">
                              {m.test_metrics.r2 ?? '—'}
                            </td>
                          </tr>
                        )
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="row">
                <button
                  type="button"
                  className="btn btn-pink btn-sm"
                  onClick={onPredict}
                >
                  Retry Model Check
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
