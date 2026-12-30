import { useEffect, useState } from 'react';
import {
  DEFAULT_LOCATION_ANALYSIS,
  getLocationAnalysis,
} from '../data/mockData';
import { geocodeLocation } from '../api/geocode';
import { fetchWeather } from '../api/weather';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { BarChart } from '../components/BarChart';
import { HeatMapCard } from '../components/HeatMapCard';
import { Icon } from '../components/Icon';

function mergeWeather(base, weather) {
  if (!weather) return base;
  return {
    ...base,
    temp: weather.temp,
    tempHint: weather.tempHint,
    moisture: weather.moisture,
    moistureHint: weather.moistureHint,
    humidity: weather.humidity,
    humidityHint: weather.humidityHint,
    windSpeed: weather.windSpeed,
    windHint: weather.windHint,
    groundLevel: weather.groundLevel,
    groundHint: weather.groundHint,
    rainBars: weather.rainBars || base.rainBars,
    observedAt: weather.observedAt,
    isLiveWeather: true,
  };
}

export function DashboardPage({ userName, unreadCount, onNavigate }) {
  const [locationInput, setLocationInput] = useState(
    DEFAULT_LOCATION_ANALYSIS.location
  );
  const [analysis, setAnalysis] = useState(DEFAULT_LOCATION_ANALYSIS);
  const [searching, setSearching] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Load initial boundary outline and live weather for the default location (New Delhi)
  useEffect(() => {
    let active = true;

    geocodeLocation(DEFAULT_LOCATION_ANALYSIS.location)
      .then((geo) => {
        if (!active || !geo) return;
        setAnalysis((prev) => {
          if (prev.location !== DEFAULT_LOCATION_ANALYSIS.location) return prev;
          return {
            ...prev,
            lat: geo.lat,
            lon: geo.lon,
            bounds: geo.bounds,
            geojson: geo.geojson ?? prev.geojson,
            displayName: geo.displayName,
          };
        });
      })
      .catch(() => {
        // Leave default marker in place if offline or backend unavailable
      });

    fetchWeather(DEFAULT_LOCATION_ANALYSIS.lat, DEFAULT_LOCATION_ANALYSIS.lon)
      .then((weather) => {
        if (!active) return;
        setAnalysis((prev) => {
          if (prev.location !== DEFAULT_LOCATION_ANALYSIS.location) return prev;
          return mergeWeather(prev, weather);
        });
      })
      .catch(() => {
        // Leave fallback values in place if offline or backend unavailable
      });

    return () => {
      active = false;
    };
  }, []);

  const handleAnalyze = async (event) => {
    event.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    setSearching(true);

    try {
      const geo = await geocodeLocation(locationInput);
      let weather = null;
      let weatherWarning = '';

      try {
        weather = await fetchWeather(geo.lat, geo.lon);
      } catch (wErr) {
        weatherWarning = ` (${wErr.message})`;
      }

      const next = mergeWeather(getLocationAnalysis(locationInput, geo), weather);
      setAnalysis(next);
      setLocationInput(next.location);
      setStatusMsg(
        weather
          ? `Pinned "${next.displayName}" with live weather data from Open-Meteo.`
          : `Pinned "${next.displayName}" on the map.${weatherWarning}`
      );
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSearching(false);
    }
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
                  placeholder="Search city, area, or state (e.g. Bengaluru, Mumbai)"
                  value={locationInput}
                  onChange={(e) => {
                    setLocationInput(e.target.value);
                    setErrorMsg('');
                  }}
                />
              </div>
              <button
                type="submit"
                className="btn btn-pink"
                disabled={searching}
              >
                <Icon name="wand-magic-sparkles" />
                {searching ? 'Analyzing…' : 'Analyze'}
              </button>
            </div>
            {errorMsg && (
              <div
                className="form-error mt-sm"
                style={{ marginBottom: 0 }}
                role="alert"
              >
                {errorMsg}
              </div>
            )}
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
            <div className="heatmap-head">
              <h3 className="flush">
                <Icon name="temperature-half" />
                Environmental Conditions
              </h3>
              {analysis.isLiveWeather && (
                <span className="heatmap-badge">
                  Live · Open-Meteo
                </span>
              )}
            </div>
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
            displayName={analysis.displayName}
            lat={analysis.lat}
            lon={analysis.lon}
            bounds={analysis.bounds}
            geojson={analysis.geojson}
            hotspots={analysis.hotspots}
            temp={analysis.temp}
            humidity={analysis.humidity}
            groundLevel={analysis.groundLevel}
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
