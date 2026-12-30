import { FORECAST_BARS } from '../data/mockData';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { BarChart } from '../components/BarChart';
import { Icon } from '../components/Icon';

export function ForecastPage({ onNavigate }) {
  return (
    <main className="page">
      <PageHeader section="Forecast" title="7-day forecast">
        Predicted with a <span className="pink">Random Forest</span> model
        trained on your history — day of week, month and recent usage.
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
            label="Model confidence"
            value="High"
            trend="90 days of history"
          />
        </div>

        <BarChart
          icon="wand-magic-sparkles"
          title="Predicted usage — next 7 days (litres)"
          bars={FORECAST_BARS}
          legend={[{ variant: 'pred', label: 'Predicted by model' }]}
        />

        <div className="note mt">
          <Icon name="circle-info" />
          <span>
            Forecasts need history. With very few readings, this page asks you
            to{' '}
            <button
              type="button"
              className="inline-btn pink"
              onClick={() => onNavigate('readings')}
            >
              add more readings first
            </button>{' '}
            instead of showing an unreliable prediction.
          </span>
        </div>
      </div>
    </main>
  );
}
