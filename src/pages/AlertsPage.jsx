import { useEffect, useState } from 'react';
import { DEFAULT_LOCATION_ANALYSIS } from '../data/mockData';
import { geocodeLocation } from '../api/geocode';
import {
  fetchGroundwaterStations,
  predictGroundwater,
} from '../api/groundwater';
import {
  getGuidanceForSeverity,
  getSeverityMeta,
  getTrendMeta,
} from '../utils/groundwaterSeverity';
import { PageHeader } from '../components/PageHeader';
import { HeatMapCard } from '../components/HeatMapCard';
import { BarChart } from '../components/BarChart';
import { Tabs } from '../components/Tabs';
import { Icon } from '../components/Icon';

const ALERT_TABS = [
  { id: 'all', tabId: 'tab-alerts-all', label: 'All' },
  { id: 'unread', tabId: 'tab-alerts-unread', label: 'Unread' },
];

export function AlertsPage({ alerts, onMarkRead, onNavigate }) {
  const [filter, setFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('Najafgarh');
  const [geoState, setGeoState] = useState({
    location: 'Najafgarh',
    displayName: 'Najafgarh, Delhi, India',
    lat: 28.6092,
    lon: 76.9798,
    bounds: null,
    geojson: null,
  });
  const [stations, setStations] = useState([]);
  const [prediction, setPrediction] = useState(null);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const loadLocationAlert = async (query) => {
    setErrorMsg('');
    setSearching(true);
    try {
      const geo = await geocodeLocation(query);
      setGeoState({
        location: geo.shortName || query.trim(),
        displayName: geo.displayName || geo.shortName || query.trim(),
        lat: geo.lat,
        lon: geo.lon,
        bounds: geo.bounds ?? null,
        geojson: geo.geojson ?? null,
      });
      setSearchInput(geo.shortName || query.trim());

      try {
        const pred = await predictGroundwater({
          latitude: geo.lat,
          longitude: geo.lon,
          locationName: geo.shortName || query.trim(),
          forecastHorizon: '30d',
        });
        setPrediction(pred);
      } catch (pErr) {
        setPrediction(
          pErr.payload || {
            status: 'unavailable',
            message: pErr.message,
          }
        );
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchGroundwaterStations()
      .then((data) => {
        if (active && Array.isArray(data?.stations)) {
          setStations(data.stations);
        }
      })
      .catch(() => {});

    loadLocationAlert('Najafgarh').catch(() => {
      if (active) {
        setGeoState({
          location: DEFAULT_LOCATION_ANALYSIS.location,
          displayName: DEFAULT_LOCATION_ANALYSIS.displayName,
          lat: DEFAULT_LOCATION_ANALYSIS.lat,
          lon: DEFAULT_LOCATION_ANALYSIS.lon,
          bounds: null,
          geojson: null,
        });
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = (event) => {
    event.preventDefault();
    loadLocationAlert(searchInput);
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
  const guidance = getGuidanceForSeverity(
    severity.key,
    isPredReady ? prediction.predicted_deflection_m : null
  );

  const outputBars = isPredReady
    ? [
        ...(prediction.recent_actual_history || []).slice(-6).map((item) => ({
          label: item.date.slice(5),
          value: String(item.actual_mbgl),
          raw: item.actual_mbgl,
          variant: item.is_anomaly ? 'anom' : undefined,
        })),
        {
          label: prediction.forecast_date
            ? `${prediction.forecast_date.slice(5)} (AI)`
            : '30d (AI)',
          value: String(prediction.predicted_level_mbgl),
          raw: prediction.predicted_level_mbgl,
          variant: 'pred',
        },
      ]
    : [];

  if (outputBars.length > 0) {
    const maxVal = Math.max(...outputBars.map((b) => b.raw), 1);
    outputBars.forEach((b) => {
      b.height = Math.max(16, Math.round((b.raw / maxVal) * 92));
    });
  }

  const unreadCount = alerts.filter((a) => a.unread).length;
  const visibleAlerts =
    filter === 'unread' ? alerts.filter((a) => a.unread) : alerts;

  return (
    <main className="page">
      <PageHeader section="Alerts" title="Water Level Alerts & Solutions">
        Search any Delhi-NCR location to view its groundwater severity on an
        open-source map, real depth graph, reasons, and ways to save water.{' '}
        <span className="pink" role="status" aria-live="polite">
          {unreadCount} unread notifications
        </span>
      </PageHeader>

      <div className="wrap blocks">
        {/* Search bar for Alerts Map */}
        <search>
          <form
            className="card location-bar"
            onSubmit={handleSubmit}
            aria-label="Search alert location"
          >
            <label htmlFor="alert-location-input" className="field-label">
              Search location for groundwater alert status
            </label>
            <div className="location-form">
              <div className="location-input-wrap">
                <Icon name="magnifying-glass-location" />
                <input
                  id="alert-location-input"
                  type="text"
                  placeholder="e.g. Najafgarh, Burari, Alipur, Tagore Garden, Dwarka"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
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
                {searching ? 'Checking…' : 'Check Alert Map'}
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
          </form>
        </search>

        {/* Map + Output Graph */}
        <div className="grid g-loc">
          <HeatMapCard
            title="Open-Source Alert Map (Leaflet + OSM)"
            location={geoState.location}
            displayName={geoState.displayName}
            lat={geoState.lat}
            lon={geoState.lon}
            bounds={geoState.bounds}
            geojson={geoState.geojson}
            depthMbgl={depthMbgl}
            slopeMPerYr={slopeMPerYr}
            stations={stations}
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div className="card">
              <div className="heatmap-head">
                <h3 className="flush">
                  <Icon name="triangle-exclamation" />
                  Location Status
                </h3>
                <span className={`tag ${severity.badgeClass}`}>
                  {severity.label}
                </span>
              </div>
              {isPredReady ? (
                <>
                  <p style={{ fontSize: '0.9rem' }}>
                    Nearest station:{' '}
                    <b style={{ color: 'var(--forest)' }}>
                      {prediction.station.station_name}
                    </b>{' '}
                    ({prediction.station.distance_km} km away) · Latest actual
                    depth: <b>{depthMbgl} m bgl</b> (
                    {prediction.station.latest_observation_date}).
                  </p>
                  {trendMeta && (
                    <p style={{ fontSize: '0.88rem', marginTop: '8px' }}>
                      30-day outlook:{' '}
                      <span className={`tag ${trendMeta.badgeClass}`}>
                        {trendMeta.label}
                      </span>{' '}
                      {trendMeta.detail}
                    </p>
                  )}
                </>
              ) : (
                <p style={{ fontSize: '0.88rem' }}>
                  {prediction?.message ||
                    'No nearby monitoring station found for this search.'}
                </p>
              )}
            </div>

            {outputBars.length > 0 ? (
              <BarChart
                icon="chart-column"
                title={`Water Level Output Graph — ${geoState.location} (m bgl)`}
                bars={outputBars}
                height={165}
                legend={[
                  { variant: 'normal', label: 'Actual CSV reading' },
                  { variant: 'anom', label: 'Anomaly' },
                  { variant: 'pred', label: '30d AI forecast' },
                ]}
              />
            ) : (
              <div className="note">
                <Icon name="circle-info" />
                <span>
                  Graph hidden because no real CSV observations exist within 25
                  km of <b>{geoState.location}</b>.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Reasons + How to Overcome & Save Water */}
        <div className="grid g2 mt">
          <div className="card">
            <h3 className="flush">
              <Icon name="circle-info" />
              Why This Happens (Reasons)
            </h3>
            <ul className="guidance-list">
              {guidance.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h3 className="flush">
              <Icon name="lightbulb" />
              How to Tackle &amp; Save Water
            </h3>
            <ul className="guidance-list">
              {guidance.actions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Water-saving quote */}
        <div className="quote-card mt">{guidance.quote}</div>

        {/* Existing Alerts Notification Feed */}
        <div className="mt">
          <Tabs
            ariaLabel="Filter alerts"
            tabs={ALERT_TABS}
            activeId={filter}
            onChange={setFilter}
          />

          <div
            role="tabpanel"
            aria-labelledby={
              filter === 'all' ? 'tab-alerts-all' : 'tab-alerts-unread'
            }
          >
            {visibleAlerts.length === 0 ? (
              <div className="card">
                <p>You&apos;re all caught up — no unread alerts.</p>
              </div>
            ) : (
              visibleAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`alert-item${alert.unread ? ' unread' : ''}`}
                >
                  <div
                    className={`alert-ico${alert.type === 'ok' ? ' ok' : ''}`}
                  >
                    <Icon
                      name={alert.type === 'ok' ? 'check' : 'droplet-slash'}
                    />
                  </div>
                  <div className="alert-body">
                    <h4>{alert.title}</h4>
                    <p>
                      {alert.before}
                      {alert.bold && <b>{alert.bold}</b>}
                      {alert.pink && (
                        <button
                          type="button"
                          className="inline-btn pink"
                          onClick={() => onNavigate('complaints')}
                        >
                          {alert.pink}
                        </button>
                      )}
                      {alert.after}
                    </p>
                    <span className="when">{alert.when}</span>
                  </div>
                  {alert.type !== 'ok' &&
                    (alert.unread ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onMarkRead(alert.id)}
                      >
                        Mark as seen
                      </button>
                    ) : (
                      <span className="tag tag-resolved">Seen</span>
                    ))}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
