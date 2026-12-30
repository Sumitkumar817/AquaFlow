import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Icon } from './Icon';

const HEAT_STYLE = {
  high: { color: '#e75480', fillColor: '#e75480', fillOpacity: 0.34, weight: 0 },
  mid: { color: '#f4b942', fillColor: '#f4b942', fillOpacity: 0.28, weight: 0 },
  low: { color: '#40916c', fillColor: '#40916c', fillOpacity: 0.26, weight: 0 },
};

const pinIcon = L.divIcon({
  className: 'af-pin-wrap',
  html: '<span class="af-pin" aria-hidden="true"><span class="af-pin-dot"></span></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 34],
  popupAnchor: [0, -32],
});

function buildPopupElement({ location, displayName, lat, lon, temp, humidity, groundLevel }) {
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

  const coords = document.createElement('div');
  coords.className = 'af-popup-coords';
  coords.textContent = `${lat.toFixed(4)}°, ${lon.toFixed(4)}°`;
  wrap.appendChild(coords);

  const meta = document.createElement('div');
  meta.className = 'af-popup-meta';
  meta.textContent = `Temp: ${temp} · Humidity: ${humidity} · Ground: ${groundLevel}`;
  wrap.appendChild(meta);

  return wrap;
}

export function HeatMapCard({
  location,
  displayName,
  lat,
  lon,
  bounds,
  geojson = null,
  hotspots = [],
  temp,
  humidity,
  groundLevel,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const heatGroupRef = useRef(null);
  const boundaryGroupRef = useRef(null);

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

    const heatGroup = L.layerGroup().addTo(map);
    const boundaryGroup = L.layerGroup().addTo(map);
    const marker = L.marker([lat, lon], { icon: pinIcon }).addTo(map);

    mapRef.current = map;
    heatGroupRef.current = heatGroup;
    boundaryGroupRef.current = boundaryGroup;
    markerRef.current = marker;

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      heatGroupRef.current = null;
      boundaryGroupRef.current = null;
    };
    // Initial map creation only; updates happen in the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update pin, boundary outline, popup, heat circles, and view when location changes
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const heatGroup = heatGroupRef.current;
    const boundaryGroup = boundaryGroupRef.current;
    if (!map || !marker || !heatGroup || !boundaryGroup) return;

    marker.setLatLng([lat, lon]);
    marker.bindPopup(
      buildPopupElement({
        location,
        displayName,
        lat,
        lon,
        temp,
        humidity,
        groundLevel,
      })
    );

    heatGroup.clearLayers();
    hotspots.forEach((spot) => {
      const style = HEAT_STYLE[spot.level] || HEAT_STYLE.low;
      L.circle([lat + (spot.dLat || 0), lon + (spot.dLon || 0)], {
        radius: spot.radius || 1800,
        ...style,
        interactive: false,
      }).addTo(heatGroup);
    });

    boundaryGroup.clearLayers();
    let fittedBounds = null;

    if (geojson) {
      // Soft outer halo so the region border stands out clearly over busy map tiles
      L.geoJSON(geojson, {
        interactive: false,
        style: {
          color: '#e75480',
          weight: 8,
          opacity: 0.24,
          fill: false,
          lineJoin: 'round',
        },
      }).addTo(boundaryGroup);

      // Crisp main boundary outline with light translucent region tint
      const mainBoundary = L.geoJSON(geojson, {
        interactive: false,
        style: {
          color: '#e75480',
          weight: 3,
          opacity: 1,
          fillColor: '#1b4332',
          fillOpacity: 0.08,
          lineJoin: 'round',
        },
      }).addTo(boundaryGroup);

      const layerBounds = mainBoundary.getBounds();
      if (layerBounds.isValid()) {
        fittedBounds = layerBounds;
      }
    }

    if (fittedBounds) {
      map.flyToBounds(fittedBounds, { padding: [22, 22], maxZoom: 13, duration: 0.9 });
    } else if (bounds) {
      map.flyToBounds(bounds, { padding: [22, 22], maxZoom: 13, duration: 0.9 });
    } else {
      map.flyTo([lat, lon], 11, { duration: 0.9 });
    }

    marker.openPopup();
  }, [lat, lon, bounds, geojson, location, displayName, hotspots, temp, humidity, groundLevel]);

  return (
    <div className="card heatmap-card">
      <div className="heatmap-head">
        <h3 className="flush">
          <Icon name="fire" />
          Heat Map
        </h3>
        <span className="heatmap-badge">
          <Icon name="location-dot" />
          {location}
        </span>
      </div>

      <div
        ref={containerRef}
        className="leaflet-heatmap"
        aria-label={`OpenStreetMap heat map pinned at ${location}`}
      />

      <div className="heatmap-legend">
        <span>Low</span>
        <div className="heatmap-scale" aria-hidden="true" />
        <span>High</span>
      </div>
    </div>
  );
}
