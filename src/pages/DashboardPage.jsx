import { useEffect, useState } from 'react';
import { DEFAULT_LOCATION_ANALYSIS } from '../data/mockData';
import { geocodeLocation } from '../api/geocode';
import { fetchWeather } from '../api/weather';
import {
  fetchGroundwaterStations,
  predictGroundwater,
} from '../api/groundwater';
import { getSeverityMeta, getTrendMeta } from '../utils/groundwaterSeverity';
import { PageHeader } from '../components/PageHeader';
import { StatCard } from '../components/StatCard';
import { BarChart } from '../components/BarChart';
import { HeatMapCard } from '../components/HeatMapCard';
import { GroundwaterPanel } from '../components/GroundwaterPanel';
import { Icon } from '../components/Icon';

export function DashboardPage({ userName, unreadCount, onNavigate }) {
  const [locationInput, setLocationInput] = useState(
    DEFAULT_LOCATION_ANALYSIS.location
  );
  const [geoState, setGeoState] = useState({
    location: DEFAULT_LOCATION_ANALYSIS.location,
    displayName: DEFAULT_LOCATION_ANALYSIS.displayName,
    lat: DEFAULT_LOCATION_ANALYSIS.lat,
    lon: DEFAULT_LOCATION_ANALYSIS.lon,
    bounds: null,
    geojson: null,
  });
  const [weather, setWeather] = useState(null);
  const [stations, setStations] = useState([]);
  const [horizon, setHorizon] = useState('30d');
  const [prediction, setPrediction] = useState(null);
  const [predictLoading, setPredictLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const runPrediction = async (lat, lon, locationName, targetHorizon) => {
    setPredictLoading(true);
    try {
      const res = await predictGroundwater({
        latitude: lat,
        longitude: lon,
        locationName,
        forecastHorizon: targetHorizon,
      });
      setPrediction(res);
      return res;
    } catch (err) {
      const fallback = err.payload || {
        status: 'unavailable',
        message: err.message,
      };
      setPrediction(fallback);
      return fallback;
    } finally {
      setPredictLoading(false);
    }
  };

  // Load real stations, default Delhi boundary, live weather, and real groundwater data on mount
  useEffect(() => {
    let active = true;

    fetchGroundwaterStations()
      .then((data) => {
        if (active && Array.isArray(data?.stations)) {
          setStations(data.stations);
        }
      })
      .catch(() => {});

    geocodeLocation(DEFAULT_LOCATION_ANALYSIS.location)
      .then((geo) => {
        if (!active || !geo) return;
        setGeoState((prev) => {
          if (prev.location !== DEFAULT_LOCATION_ANALYSIS.location) return prev;
          return {
            location: geo.shortName || prev.location,
            displayName: geo.displayName || prev.displayName,
            lat: geo.lat,
            lon: geo.lon,
            bounds: geo.bounds,
            geojson: geo.geojson ?? null,
          };
        });
      })
      .catch(() => {});

    fetchWeather(DEFAULT_LOCATION_ANALYSIS.lat, DEFAULT_LOCATION_ANALYSIS.lon)
      .then((w) => {
        if (active) setWeather(w);
      })
      .catch(() => {});

    runPrediction(
      DEFAULT_LOCATION_ANALYSIS.lat,
      DEFAULT_LOCATION_ANALYSIS.lon,
      DEFAULT_LOCATION_ANALYSIS.location,
      '30d'
    );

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
      const nextGeo = {
        location: geo.shortName || locationInput.trim(),
        displayName: geo.displayName || geo.shortName || locationInput.trim(),
        lat: geo.lat,
        lon: geo.lon,
        bounds: geo.bounds ?? null,
        geojson: geo.geojson ?? null,
      };
      setGeoState(nextGeo);
      setLocationInput(nextGeo.location);

      const [wRes, pRes] = await Promise.allSettled([
        fetchWeather(geo.lat, geo.lon),
        runPrediction(geo.lat, geo.lon, nextGeo.location, horizon),
      ]);

      if (wRes.status === 'fulfilled') {
        setWeather(wRes.value);
      } else {
        setWeather(null);
      }

      if (pRes.status === 'fulfilled' && pRes.value?.status === 'ok') {
        setStatusMsg(
          `Pinned "${nextGeo.displayName}" — matched station ${pRes.value.station.station_name} (${pRes.value.station.distance_km} km away).`
        );
      } else {
        setStatusMsg(`Pinned "${nextGeo.displayName}" on the map.`);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSearching(false);
    }
  };

  const handleHorizonChange = (nextHorizon) => {
    setHorizon(nextHorizon);
    runPrediction(geoState.lat, geoState.lon, geoState.location, nextHorizon);
  };

  const handlePredictButton = () => {
    runPrediction(geoState.lat, geoState.lon, geoState.location, horizon);
  };

  const isPredReady =
    prediction?.status === 'ok' && prediction.predicted_level_mbgl !== null;
  const depthMbgl = isPredReady ? prediction.station.latest_actual_mbgl : null;
  const slopeMPerYr = isPredReady
    ? prediction.station_analytics?.annual_depletion_slope_m_per_yr ?? null
    : null;
  const severity = getSeverityMeta(depthMbgl, slopeMPerYr);
  const trendMeta = isPredReady
    ? getTrendMeta(prediction.predicted_deflection_m)
    : null;

  // Build REAL CSV-driven historical groundwater depth chart (never static mock bars!)
  const realGwBars = isPredReady
    ? (prediction.recent_actual_history || []).slice(-10).map((item) => ({
        label: item.date.slice(5),
        value: String(item.actual_mbgl),
        raw: item.actual_mbgl,
        variant: item.is_anomaly ? 'anom' : undefined,
      }))
    : [];

  if (realGwBars.length > 0) {
    const maxGw = Math.max(...realGwBars.map((b) => b.raw), 1);
    realGwBars.forEach((b) => {
      b.height = Math.max(16, Math.round((b.raw / maxGw) * 92));
    });
  }

  const realRainBars =
    Array.isArray(weather?.rainBars) && weather.rainBars.length > 0
      ? weather.rainBars
      : null;

  const envMetrics = [
    {
      icon: 'temperature-half',
      label: 'Temperature',
      value: weather?.temp ?? '—',
      hint: weather?.tempHint ?? 'Awaiting Open-Meteo',
    },
    {
      icon: 'water',
      label: 'Moisture',
      value: weather?.moisture ?? '—',
      hint: weather?.moistureHint ?? 'Soil moisture',
    },
    {
      icon: 'droplet',
      label: 'Humidity',
      value: weather?.humidity ?? '—',
      hint: weather?.humidityHint ?? 'Relative humidity',
    },
    {
      icon: 'wind',
      label: 'Wind Speed',
      value: weather?.windSpeed ?? '—',
      hint: weather?.windHint ?? 'Surface wind',
    },
    {
      icon: 'layer-group',
      label: 'Ground Level (Elevation)',
      value: weather?.groundLevel ?? '—',
      hint: weather?.groundHint ?? 'Elevation above sea level',
      wide: true,
    },
  ];

  return (
    <main className="page">
      <PageHeader section="Dashboard" title={`Good morning, ${userName} 👋`}>
        Real Delhi groundwater telemetry, live weather, and AI forecasts for{' '}
        <span className="pink">{geoState.location}</span>.{' '}
        {unreadCount > 0 && (
          <>
            <span className="pink">{unreadCount} unread alerts</span> waiting.
          </>
        )}
      </PageHeader>

      <div className="wrap blocks">
        {/* Top KPI Cards — 100% driven by real CSV + live Open-Meteo data */}
        <div className="stats">
          <StatCard
            icon="water"
            label="Latest Actual Depth"
            value={isPredReady ? `${depthMbgl} m bgl` : '—'}
            trend={
              isPredReady
                ? `${prediction.station.station_name} (${prediction.station.latest_observation_date})`
                : 'No nearby station data'
            }
          />
          <StatCard
            icon="wand-magic-sparkles"
            label={`AI Forecast (${horizon})`}
            value={isPredReady ? `${prediction.predicted_level_mbgl} m bgl` : '—'}
            trend={
              isPredReady
                ? `Target: ${prediction.forecast_date || 'next reading'}`
                : 'Click Predict below'
            }
            highlight={severity.key === 'critical' || severity.key === 'low'}
          />
          <StatCard
            icon="chart-line"
            label="Upcoming Trend"
            value={trendMeta ? trendMeta.key.toUpperCase() : '—'}
            trend={
              trendMeta
                ? `${prediction.predicted_deflection_m > 0 ? '+' : ''}${prediction.predicted_deflection_m} m deflection`
                : 'Awaiting prediction'
            }
          />
          <StatCard
            icon="cloud-rain"
            label="7-Day Rainfall"
            value={
              weather?.rain7dTotalMm !== undefined && weather?.rain7dTotalMm !== null
                ? `${weather.rain7dTotalMm} mm`
                : '—'
            }
            trend={
              weather?.netRecharge7dMm !== undefined && weather?.netRecharge7dMm !== null
                ? `Net (Rain−ET₀): ${weather.netRecharge7dMm > 0 ? '+' : ''}${weather.netRecharge7dMm} mm`
                : 'Live Open-Meteo'
            }
          />
        </div>

        {/* Location Search + Analyze */}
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
                  placeholder="Search area or district (e.g. Najafgarh, Burari, Alipur, Tagore Garden)"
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
                <Icon name="magnifying-glass-location" />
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

        {/* Dedicated Predict Upcoming Groundwater Level action & trend banner */}
        <div className="trend-banner mb">
          <div>
            <strong style={{ color: 'var(--forest)', fontSize: '0.95rem' }}>
              Upcoming Groundwater Level Prediction ({geoState.location})
            </strong>
            <div style={{ fontSize: '0.84rem', color: 'var(--muted)', marginTop: '2px' }}>
              {predictLoading ? (
                'Calculating upcoming water table direction…'
              ) : trendMeta ? (
                <>
                  <span className={`tag ${trendMeta.badgeClass}`} style={{ marginRight: '8px' }}>
                    {trendMeta.label}
                  </span>
                  {trendMeta.detail}
                </>
              ) : (
                prediction?.message ||
                'Press Predict to check whether groundwater is decreasing, increasing, or constant.'
              )}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-forest btn-sm"
            disabled={predictLoading}
            onClick={handlePredictButton}
          >
            <Icon name="wand-magic-sparkles" />
            {predictLoading ? 'Predicting…' : 'Predict Upcoming Level'}
          </button>
        </div>

        {/* 2-part split: Left live weather | Right severity-colored boundary map */}
        <div className="grid g-loc">
          <div className="card">
            <div className="heatmap-head">
              <h3 className="flush">
                <Icon name="temperature-half" />
                Environmental Conditions
              </h3>
              {weather && <span className="heatmap-badge">Live · Open-Meteo</span>}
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
            title="Groundwater Level Map"
            location={geoState.location}
            displayName={geoState.displayName}
            lat={geoState.lat}
            lon={geoState.lon}
            bounds={geoState.bounds}
            geojson={geoState.geojson}
            depthMbgl={depthMbgl}
            slopeMPerYr={slopeMPerYr}
            stations={stations}
            temp={weather?.temp}
            humidity={weather?.humidity}
            groundLevel={weather?.groundLevel}
          />
        </div>

        {/* REAL DATA GRAPHS ONLY — auto-hidden when no CSV/API data is present */}
        {(realGwBars.length > 0 || realRainBars) ? (
          <div
            className={`grid mt ${
              realGwBars.length > 0 && realRainBars ? 'g-charts-2' : ''
            }`}
          >
            {realGwBars.length > 0 && (
              <BarChart
                icon="chart-column"
                title={`Actual Groundwater Depth — ${prediction.station.station_name} (m bgl)`}
                bars={realGwBars}
                legend={[
                  { variant: 'normal', label: 'Daily CSV reading' },
                  { variant: 'anom', label: 'Flagged anomaly' },
                ]}
              />
            )}
            {realRainBars && (
              <BarChart
                icon="cloud-rain"
                title="Raining Graph — Last 7 Days (mm)"
                bars={realRainBars}
                legend={[{ variant: 'rain', label: 'Open-Meteo Rainfall' }]}
              />
            )}
          </div>
        ) : (
          <div className="note mt" role="status">
            <Icon name="circle-info" />
            <span>
              No real CSV groundwater graph data available for{' '}
              <b>{geoState.location}</b>. Static/placeholder graphs are hidden.
            </span>
          </div>
        )}

        {/* Full AI Groundwater Panel with interactive view buttons */}
        <GroundwaterPanel
          location={geoState.location}
          horizon={horizon}
          onHorizonChange={handleHorizonChange}
          onPredict={handlePredictButton}
          prediction={prediction}
          predictLoading={predictLoading}
          elevationM={weather?.elevationM ?? null}
          rain7dTotalMm={weather?.rain7dTotalMm ?? null}
          et07dTotalMm={weather?.et07dTotalMm ?? null}
          netRecharge7dMm={weather?.netRecharge7dMm ?? null}
        />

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
                onClick={() => onNavigate('alerts')}
              >
                <Icon name="bell" />
                Open Alerts &amp; Solutions
              </button>
              <button
                type="button"
                className="btn btn-sm btn-dark-soft"
                onClick={() => onNavigate('forecast')}
              >
                <Icon name="wand-magic-sparkles" />
                View Forecast
              </button>
            </div>
          </div>
          <div className="note">
            <Icon name="circle-info" />
            <span>
              <b>Severity guide:</b> Regions highlighted{' '}
              <b style={{ color: '#9b111e' }}>dark red</b> on the map indicate
              very low/critical groundwater (≥18 m bgl or rapid decline), while{' '}
              <b style={{ color: '#1b7a43' }}>green</b> indicates normal depth
              (&lt;7 m bgl).
            </span>
          </div>
        </div>
      </div>
    </main>
  );
}
