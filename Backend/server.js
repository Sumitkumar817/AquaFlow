import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import authRouter from './routes/auth.js';
import dataRouter from './routes/data.js';
import groundwaterRouter from './routes/groundwater.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: CLIENT_ORIGIN,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
  });
});

app.get('/api/geocode', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    return res.status(400).json({ error: 'Please enter a location name.' });
  }

  try {
    const params = new URLSearchParams({
      format: 'json',
      limit: '1',
      polygon_geojson: '1',
      polygon_threshold: '0.002',
      q,
    });
    const upstream = await fetch(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'AquaFlowWaterApp/1.0 (local-dev)',
        },
      }
    );

    if (!upstream.ok) {
      return res
        .status(502)
        .json({ error: 'Location lookup failed. Please try again.' });
    }

    const results = await upstream.json();
    if (!Array.isArray(results) || results.length === 0) {
      return res.status(404).json({
        error: `Location "${q}" was not found. Try a city, area, or state name.`,
      });
    }

    const match = results[0];
    const lat = Number(match.lat);
    const lon = Number(match.lon);
    const rawBounds = Array.isArray(match.boundingbox)
      ? match.boundingbox.map(Number)
      : null;
    const bounds =
      rawBounds && rawBounds.length === 4 && rawBounds.every(Number.isFinite)
        ? [
            [rawBounds[0], rawBounds[2]],
            [rawBounds[1], rawBounds[3]],
          ]
        : null;
    const shortName =
      String(match.name || '').trim() ||
      String(match.display_name || '').split(',')[0].trim() ||
      q;
    const geojson =
      match.geojson &&
      (match.geojson.type === 'Polygon' ||
        match.geojson.type === 'MultiPolygon')
        ? match.geojson
        : null;

    return res.json({
      lat,
      lon,
      shortName,
      displayName: match.display_name || shortName,
      bounds,
      geojson,
    });
  } catch {
    return res.status(502).json({
      error:
        'Unable to reach OpenStreetMap geocoding service. Check your internet connection.',
    });
  }
});

app.get('/api/weather', async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return res.status(400).json({ error: 'Valid lat and lon are required.' });
  }

  try {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current:
        'temperature_2m,relative_humidity_2m,wind_speed_10m,soil_moisture_0_to_1cm,soil_moisture_0_to_7cm',
      daily: 'precipitation_sum,et0_fao_evapotranspiration',
      past_days: '6',
      forecast_days: '1',
      timezone: 'auto',
    });

    const upstream = await fetch(
      `https://api.open-meteo.com/v1/forecast?${params.toString()}`,
      { headers: { Accept: 'application/json' } }
    );

    if (!upstream.ok) {
      return res
        .status(502)
        .json({ error: 'Weather service returned an error. Please try again.' });
    }

    const data = await upstream.json();
    const cur = data.current ?? {};

    const tempVal = Number(cur.temperature_2m);
    const humidityVal = Number(cur.relative_humidity_2m);
    const windVal = Number(cur.wind_speed_10m);
    const rawSoil =
      cur.soil_moisture_0_to_1cm ?? cur.soil_moisture_0_to_7cm ?? null;
    const moisturePct =
      rawSoil !== null && Number.isFinite(Number(rawSoil))
        ? Math.round(Number(rawSoil) * 100)
        : null;
    const elevationVal = Number.isFinite(Number(data.elevation))
      ? Math.round(Number(data.elevation))
      : null;

    const tempHint = !Number.isFinite(tempVal)
      ? 'Unavailable'
      : tempVal >= 34
        ? 'High heat'
        : tempVal >= 27
          ? 'Feels warm'
          : tempVal >= 18
            ? 'Pleasant'
            : tempVal >= 8
              ? 'Cool'
              : 'Cold';

    const moistureHint =
      moisturePct === null
        ? 'Unavailable'
        : moisturePct < 20
          ? 'Dry soil'
          : moisturePct <= 40
            ? 'Soil moisture'
            : 'High moisture';

    const humidityHint = !Number.isFinite(humidityVal)
      ? 'Unavailable'
      : humidityVal >= 75
        ? 'Humid'
        : humidityVal >= 45
          ? 'Moderate'
          : 'Dry air';

    const windHint = !Number.isFinite(windVal)
      ? 'Unavailable'
      : windVal >= 28
        ? 'Strong wind'
        : windVal >= 16
          ? 'Breezy'
          : windVal >= 6
            ? 'Light breeze'
            : 'Calm';

    const times = Array.isArray(data.daily?.time) ? data.daily.time : [];
    const precip = Array.isArray(data.daily?.precipitation_sum)
      ? data.daily.precipitation_sum.map((v) => Number(v) || 0)
      : [];
    const et0List = Array.isArray(data.daily?.et0_fao_evapotranspiration)
      ? data.daily.et0_fao_evapotranspiration.map((v) => Number(v) || 0)
      : [];
    const rain7dTotalMm = Number(precip.reduce((a, b) => a + b, 0).toFixed(1));
    const et07dTotalMm = et0List.length > 0
      ? Number(et0List.reduce((a, b) => a + b, 0).toFixed(1))
      : null;
    const netRecharge7dMm = et07dTotalMm !== null
      ? Number((rain7dTotalMm - et07dTotalMm).toFixed(1))
      : null;
    const maxRain = Math.max(...precip, 1);
    const rainBars = times.map((isoDate, idx) => {
      const mm = precip[idx] ?? 0;
      const dayLabel = new Date(`${isoDate}T00:00:00`).toLocaleDateString(
        'en-US',
        { weekday: 'short' }
      );
      return {
        label: dayLabel,
        value: mm % 1 === 0 ? String(mm) : mm.toFixed(1),
        height: mm === 0 ? 6 : Math.max(12, Math.round((mm / maxRain) * 90)),
        variant: 'rain',
      };
    });

    return res.json({
      temp: Number.isFinite(tempVal) ? `${Math.round(tempVal)} °C` : 'N/A',
      tempHint,
      moisture: moisturePct !== null ? `${moisturePct}%` : 'N/A',
      moistureHint,
      humidity: Number.isFinite(humidityVal)
        ? `${Math.round(humidityVal)}%`
        : 'N/A',
      humidityHint,
      windSpeed: Number.isFinite(windVal) ? `${windVal.toFixed(1)} km/h` : 'N/A',
      windHint,
      groundLevel: elevationVal !== null ? `${elevationVal} m` : 'N/A',
      elevationM: elevationVal,
      groundHint: 'Elevation above sea level',
      rain7dTotalMm,
      et07dTotalMm,
      netRecharge7dMm,
      rainBars: rainBars.length > 0 ? rainBars : null,
      observedAt: cur.time || null,
      timezone: data.timezone || null,
      source: 'Open-Meteo',
    });
  } catch {
    return res.status(502).json({
      error:
        'Unable to reach Open-Meteo weather service. Check your internet connection.',
    });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/groundwater', groundwaterRouter);
app.use('/api', dataRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found.' });
});

app.use((err, _req, res, _next) => {
  console.error('[server]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`AquaFlow backend running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('[db] Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
