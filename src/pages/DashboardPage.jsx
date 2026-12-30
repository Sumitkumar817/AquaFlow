import { useState } from 'react';
import {
  DEFAULT_LOCATION_ANALYSIS,
  getLocationAnalysis,
} from '../data/mockData';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { BarChart } from '../components/BarChart';
import { HeatMapCard } from '../components/HeatMapCard';
import { Icon } from '../components/Icon';

export function DashboardPage({ userName, unreadCount, onNavigate }) {
  const [locationInput, setLocationInput] = useState(
    DEFAULT_LOCATION_ANALYSIS.location
  );
  const [analysis, setAnalysis] = useState(DEFAULT_LOCATION_ANALYSIS);
  const [statusMsg, setStatusMsg] = useState('');

  const handleAnalyze = (event) => {
    event.preventDefault();
    const next = getLocationAnalysis(locationInput);
    setAnalysis(next);
    setLocationInput(next.location);
    setStatusMsg(`Showing analysis for ${next.location}.`);
  };

  const envMetrics = [
    {
      icon: 'temperature-half',
      label: 'Temperature',
      value: analysis.temp,
      hint: analysis.tempHint,
    },
    {
      icon: 'water',
      label: 'Moisture',
      value: analysis.moisture,
      hint: analysis.moistureHint,
    },
    {
      icon: 'droplet',
      label: 'Humidity',
      value: analysis.humidity,
      hint: analysis.humidityHint,
    },
    {
      icon: 'wind',
      label: 'Wind Speed',
      value: analysis.windSpeed,
      hint: analysis.windHint,
    },
    {
      icon: 'layer-group',
      label: 'Ground Level',
      value: analysis.groundLevel,
      hint: analysis.groundHint,
      wide: true,
    },
  ];

  return (
    <main className="page">
      <PageHeader section="Dashboard" title={`Good morning, ${userName} 👋`}>
        Here&apos;s your water usage at a glance.{' '}
        <span className="pink">{unreadCount} anomalous days</span> were flagged
        this month.
      </PageHeader>

      <div className="wrap blocks">
        <div className="stats">
          <StatCard
            icon="droplet"
            label="Total litres (30d)"
            value="14,280 L"
            trend="▼ 6% vs last month"
          />
          <StatCard
            icon="chart-line"
            label="Daily average"
            value="476 L"
            trend="steady"
          />
          <StatCard
            icon="triangle-exclamation"
            label="Anomalies"
            value="2 days"
            trend="review in Alerts"
            highlight
          />
          <StatCard
            icon="users"
            label="Zone average"
            value="512 L"
            trend="you're below average 🎉"
          />
        </div>

        {/* Location input + Analyze button */}
        <search>
          <form
            className="card location-bar"
            onSubmit={handleAnalyze}
            aria-label="Analyze location"
          >
            <label htmlFor="location-input" className="field-label">
              Enter your location
            </label>
            <div className="location-form">
              <div className="location-input-wrap">
                <Icon name="magnifying-glass-location" />
                <input
                  id="location-input"
                  name="location"
                  type="text"
                  placeholder="Enter your location (e.g. Bengaluru, Zone B)"
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-pink">
                <Icon name="wand-magic-sparkles" />
                Analyze
              </button>
            </div>
            <div role="status" aria-live="polite">
              {statusMsg && (
                <p className="status-msg">
                  <Icon name="circle-check" /> {statusMsg}
                </p>
              )}
            </div>
          </form>
        </search>

        {/* 2-part split: Left environmental metrics | Right Heat Map */}
        <div className="grid g-loc">
          <div className="card">
            <h3 className="flush">
              <Icon name="temperature-half" />
              Environmental Conditions
            </h3>
            <div className="env-grid">
              {envMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className={`env-item${metric.wide ? ' env-wide' : ''}`}
                >
                  <div className="env-ico">
                    <Icon name={metric.icon} />
                  </div>
                  <div>
                    <div className="env-lbl">{metric.label}</div>
                    <div className="env-val">{metric.value}</div>
                    <div className="env-hint">{metric.hint}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <HeatMapCard
            location={analysis.location}
            hotspots={analysis.hotspots}
          />
        </div>

        {/* 3 graphs below: Daily Water Consumption, Raining Graph, Water Waste Graph */}
        <div className="grid g-charts mt">
          <BarChart
            icon="chart-column"
            title="Daily Water Consumption (L)"
            bars={analysis.consumptionBars}
            legend={[
              { variant: 'normal', label: 'Normal day' },
              { variant: 'anom', label: 'Flagged anomaly' },
            ]}
          />
          <BarChart
            icon="cloud-rain"
            title="Raining Graph (mm)"
            bars={analysis.rainBars}
            legend={[{ variant: 'rain', label: 'Rainfall' }]}
          />
          <BarChart
            icon="faucet-drip"
            title="Water Waste Graph (L)"
            bars={analysis.wasteBars}
            legend={[{ variant: 'anom', label: 'Estimated waste' }]}
          />
        </div>

        <div className="grid g2 mt">
          <div className="card card-forest">
            <h3 className="flush">
              <Icon name="lightbulb" />
              Quick actions
            </h3>
            <div className="row mt-sm">
              <button
                type="button"
                className="btn btn-pink btn-sm"
                onClick={() => onNavigate('readings')}
              >
                <Icon name="plus" />
                Add reading
              </button>
              <button
                type="button"
                className="btn btn-sm btn-dark-soft"
                onClick={() => onNavigate('alerts')}
              >
                <Icon name="bell" />
                View alerts
              </button>
            </div>
          </div>
          <div className="note">
            <Icon name="circle-info" />
            <span>
              Thursday&apos;s spike of <b>912 L</b> is 2.4× your average — often
              a sign of a leaking tap or running cistern.{' '}
              <button
                type="button"
                className="inline-btn pink"
                onClick={() => onNavigate('complaints')}
              >
                Check your complaint options.
              </button>
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
