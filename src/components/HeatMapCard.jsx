import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getSeverityMeta } from '../utils/groundwaterSeverity';
import { Icon } from './Icon';

function createPinIcon(pinColor) {
  return L.divIcon({
    className: 'af-pin-wrap',
    html: `<span class="af-pin" style="background:${pinColor}" aria-hidden="true"><span class="af-pin-dot"></span></span>`,
    iconSize: [28, 36],
    iconAnchor: [14, 34],
    popupAnchor: [0, -32],
  });
}

function buildPopupElement({
  location,
  displayName,
  lat,
  lon,
  severity,
  depthMbgl,
  temp,
  humidity,
  groundLevel,
}) {
  const wrap = document.createElement('div');
  wrap.className = 'af-popup';

  const title = document.createElement('strong');
  title.textContent = location;
  wrap.appendChild(title);

  if (displayName && displayName !== location) {
    const sub = document.createElement('div');
    sub.className = 'af-popup-sub';
    sub.textContent = displayName;
    wrap.appendChild(sub);
  }

  const levelEl = document.createElement('div');
  levelEl.className = 'af-popup-meta';
  levelEl.style.color = severity.stroke;
  levelEl.textContent =
    depthMbgl !== null && depthMbgl !== undefined
      ? `${severity.shortLabel}: ${depthMbgl} m bgl`
      : 'No nearby monitoring station data';
  wrap.appendChild(levelEl);

  const coords = document.createElement('div');
  coords.className = 'af-popup-coords';
  coords.textContent = `${lat.toFixed(4)}°, ${lon.toFixed(4)}°`;
  wrap.appendChild(coords);

  const metaParts = [];
  if (temp) metaParts.push(`Temp: ${temp}`);
  if (humidity) metaParts.push(`Humidity: ${humidity}`);
  if (groundLevel) metaParts.push(`Elev: ${groundLevel}`);
  if (metaParts.length > 0) {
    const meta = document.createElement('div');
    meta.className = 'af-popup-sub';
    meta.textContent = metaParts.join(' · ');
    wrap.appendChild(meta);
  }

  return wrap;
}

export function HeatMapCard({
  title = 'Groundwater Level Map',
  location,
  displayName,
  lat,
  lon,
  bounds,
  geojson = null,
  depthMbgl = null,
  slopeMPerYr = null,
  stations = [],
  temp,
  humidity,
  groundLevel,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const boundaryGroupRef = useRef(null);
  const stationGroupRef = useRef(null);

  const severity = getSeverityMeta(depthMbgl, slopeMPerYr);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const map = L.map(containerRef.current, {
      center: [lat, lon],
      zoom: 11,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const boundaryGroup = L.layerGroup().addTo(map);
    const stationGroup = L.layerGroup().addTo(map);
    const marker = L.marker([lat, lon], {
      icon: createPinIcon(severity.pinColor),
    }).addTo(map);

    mapRef.current = map;
    boundaryGroupRef.current = boundaryGroup;
    stationGroupRef.current = stationGroup;
    markerRef.current = marker;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      boundaryGroupRef.current = null;
      stationGroupRef.current = null;
    };
    // Initial map creation only; dynamic updates happen below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Plot real groundwater monitoring stations color-coded by depth severity
  useEffect(() => {
    const stationGroup = stationGroupRef.current;
    if (!stationGroup) return;
    stationGroup.clearLayers();

    stations.forEach((st) => {
      const sLat = st.latitude;
      const sLon = st.longitude;
      if (typeof sLat !== 'number' || typeof sLon !== 'number') return;

      const depth = st.latest_actual_mbgl ?? st.latestActualMbgl ?? null;
      const stSev = getSeverityMeta(depth, null);

      const popup = document.createElement('div');
      popup.className = 'af-popup';
      const nameEl = document.createElement('strong');
      nameEl.textContent = st.station_name || st.stationName || st.station_id;
      popup.appendChild(nameEl);

      const distEl = document.createElement('div');
      distEl.className = 'af-popup-sub';
      distEl.textContent = `${st.district || 'Delhi'} · ${st.agency || 'Delhi SW GW'}`;
      popup.appendChild(distEl);

      const depthEl = document.createElement('div');
      depthEl.className = 'af-popup-meta';
      depthEl.style.color = stSev.stroke;
      depthEl.textContent =
        depth !== null
          ? `${stSev.shortLabel}: ${depth} m bgl (${st.latest_observation_date || st.latestObservationDate || 'latest'})`
          : 'No valid depth reading';
      popup.appendChild(depthEl);

      L.circleMarker([sLat, sLon], {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: stSev.pinColor,
        fillOpacity: 0.92,
      })
        .bindPopup(popup)
        .addTo(stationGroup);
    });
  }, [stations]);

  // Update pin, severity-colored boundary outline, popup, and camera when location or depth changes
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const boundaryGroup = boundaryGroupRef.current;
    if (!map || !marker || !boundaryGroup) return;

    const sev = getSeverityMeta(depthMbgl, slopeMPerYr);

    marker.setLatLng([lat, lon]);
    marker.setIcon(createPinIcon(sev.pinColor));
    marker.bindPopup(
      buildPopupElement({
        location,
        displayName,
        lat,
        lon,
        severity: sev,
        depthMbgl,
        temp,
        humidity,
        groundLevel,
      })
    );

    boundaryGroup.clearLayers();
    let fittedBounds = null;

    if (geojson) {
      // Soft outer halo tinted by real groundwater severity
      L.geoJSON(geojson, {
        interactive: false,
        style: {
          color: sev.stroke,
          weight: 8,
          opacity: 0.24,
          fill: false,
          lineJoin: 'round',
        },
      }).addTo(boundaryGroup);

      // Crisp region border + translucent severity fill (no extra fake circles!)
      const mainBoundary = L.geoJSON(geojson, {
        interactive: false,
        style: {
          color: sev.stroke,
          weight: 3,
          opacity: 1,
          fillColor: sev.fill,
          fillOpacity: sev.fillOpacity,
          lineJoin: 'round',
        },
      }).addTo(boundaryGroup);

      const layerBounds = mainBoundary.getBounds();
      if (layerBounds.isValid()) {
        fittedBounds = layerBounds;
      }
    }

    if (fittedBounds) {
      map.flyToBounds(fittedBounds, { padding: [24, 24], maxZoom: 13, duration: 0.85 });
    } else if (bounds) {
      map.flyToBounds(bounds, { padding: [24, 24], maxZoom: 13, duration: 0.85 });
    } else {
      map.flyTo([lat, lon], 12, { duration: 0.85 });
    }

    marker.openPopup();
  }, [lat, lon, bounds, geojson, depthMbgl, slopeMPerYr, location, displayName, temp, humidity, groundLevel]);

  return (
    <div className="card heatmap-card">
      <div className="heatmap-head">
        <h3 className="flush">
          <Icon name="map-location-dot" />
          {title}
        </h3>
        <span
          className="heatmap-badge"
          style={{ borderColor: severity.stroke, color: severity.stroke }}
        >
          <Icon name="location-dot" />
          {location} · {severity.shortLabel}
        </span>
      </div>

      <div
        ref={containerRef}
        className="leaflet-heatmap"
        aria-label={`OpenStreetMap groundwater level map pinned at ${location}`}
      />

      <div className="gw-legend-row" aria-label="Groundwater depth legend">
        <span><span className="dot" style={{ background: '#1b7a43' }} /> Normal (&lt;7m)</span>
        <span><span className="dot" style={{ background: '#d97706' }} /> Moderate (7–12m)</span>
        <span><span className="dot" style={{ background: '#d9480f' }} /> Low (12–18m)</span>
        <span><span className="dot" style={{ background: '#9b111e' }} /> Very Low / Critical (≥18m)</span>
      </div>
    </div>
  );
}
