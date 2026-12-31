import { useEffect, useState } from 'react';
import { FORECAST_BARS } from '../data/mockData';
import { fetchGroundwaterMetrics } from '../api/groundwater';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { BarChart } from '../components/BarChart';
import { Icon } from '../components/Icon';

export function ForecastPage({ onNavigate }) {
  const [metrics, setMetrics] = useState(null);

  useEffect(() => {
    let active = true;
    fetchGroundwaterMetrics()
      .then((data) => {
        if (active) setMetrics(data);
      })
      .catch((err) => {
        if (active) setMetrics(err.payload || { status: 'unavailable', message: err.message });
      });
    return () => {
      active = false;
    };
  }, []);

  const horizonEntries = metrics?.horizons ? Object.entries(metrics.horizons) : [];

  return (
    <main className="page">
      <PageHeader section="Forecast" title="7-day forecast">
        Predicted usage and verified <span className="pink">groundwater ML model</span>{' '}
        evaluation metrics.
      </PageHeader>

      <div className="wrap blocks">
        <div className="stats">
          <StatCard
            icon="calendar-week"
            label="Expected 7-day total"
            value="≈ 3,420 L"
            trend="▼ 4% vs this week"
          />
          <StatCard
            icon="chart-line"
            label="Peak day"
            value="Saturday"
            trend="≈ 610 L"
          />
          <StatCard
            icon="arrows-rotate"
            label="Groundwater ML status"
            value={metrics?.status === 'trained' ? 'Trained' : 'Pending data'}
            trend={metrics?.version ? `v${metrics.version}` : 'Add CSV in AI-Model/datasets/'}
          />
        </div>

        <BarChart
          icon="wand-magic-sparkles"
          title="Predicted usage — next 7 days (litres)"
          bars={FORECAST_BARS}
          legend={[{ variant: 'pred', label: 'Predicted by model' }]}
        />

        <div className="card mt">
          <h3 className="flush">
            <Icon name="chart-simple" />
            Groundwater Model Evaluation (Chronological Split)
          </h3>
          {metrics?.status === 'trained' && horizonEntries.length > 0 ? (
            <div className="mt-sm">
              <p style={{ fontSize: '.84rem', marginBottom: '12px' }}>
                Split: <b>{metrics.split_strategy}</b> · Unit: <b>{metrics.unit}</b>
                {metrics.served_from_cache ? ' · (loaded from MongoDB cache)' : ''}
              </p>
              {horizonEntries.map(([hKey, info]) => (
                <div key={hKey} className="mb">
                  <h4 style={{ color: 'var(--forest)', marginBottom: '6px' }}>
                    Horizon: <code>{hKey}</code>{' '}
                    {info.status === 'trained' ? (
                      <span className="tag tag-resolved">
                        Selected: {info.selected_model}
                      </span>
                    ) : (
                      <span className="tag tag-open">{info.status}</span>
                    )}
                  </h4>
                  {info.status === 'trained' ? (
                    <div className="tbl-wrap" tabIndex={0} role="region" aria-label={`Model metrics for ${hKey}`}>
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
                          {Object.entries(info.comparisons || {}).map(([name, m]) => (
                            <tr key={name}>
                              <td data-label="Model">{name}</td>
                              <td data-label="Val MAE">{m.val_metrics.mae}</td>
                              <td data-label="Val RMSE">{m.val_metrics.rmse}</td>
                              <td data-label="Test MAE">{m.test_metrics.mae}</td>
                              <td data-label="Test RMSE">{m.test_metrics.rmse}</td>
                              <td data-label="Test R²">{m.test_metrics.r2 ?? '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p style={{ fontSize: '.84rem' }}>{info.reason}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="note mt-sm" role="status">
              <Icon name="circle-info" />
              <span>
                {metrics?.message ||
                  'No trained groundwater model metrics available yet. Place real Delhi-NCR CSV/XLSX datasets in AI-Model/datasets/ and run python run_pipeline.py.'}
              </span>
            </div>
          )}
        </div>

        <div className="note mt">
          <Icon name="circle-info" />
          <span>
            Forecasts use historical station observations. You can explore
            location-specific levels and trends on the{' '}
            <button
              type="button"
              className="inline-btn pink"
              onClick={() => onNavigate('dashboard')}
            >
              Dashboard
            </button>
            .
          </span>
        </div>
      </div>
    </main>
  );
}
