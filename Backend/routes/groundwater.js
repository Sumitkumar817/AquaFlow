import { Router } from 'express';
import axios from 'axios';
import { requireAuth } from '../middleware/auth.js';
import { GroundwaterPrediction } from '../models/GroundwaterPrediction.js';
import { ModelMetric } from '../models/ModelMetric.js';
import { GroundwaterStation } from '../models/GroundwaterStation.js';

const router = Router();
const ML_SERVICE_URL = (
  process.env.ML_SERVICE_URL || 'http://localhost:8000'
).replace(/\/$/, '');

const mlClient = axios.create({
  baseURL: ML_SERVICE_URL,
  timeout: 15000,
});

function handleMlError(res, err, fallbackMsg) {
  if (err.response) {
    return res.status(err.response.status).json(err.response.data);
  }
  return res.status(503).json({
    status: 'ml_service_offline',
    message:
      fallbackMsg ||
      'Python AI/ML service is offline. Start it with: uvicorn app:app --port 8000 inside AI-Model/.',
  });
}

router.get('/health', async (_req, res) => {
  try {
    const { data } = await mlClient.get('/health');
    return res.json(data);
  } catch (err) {
    return handleMlError(res, err);
  }
});

router.post('/predict', requireAuth, async (req, res) => {
  const {
    latitude,
    longitude,
    locationName = '',
    stationId = null,
    forecastHorizon = 'next_observation',
    weatherFeatures = null,
  } = req.body ?? {};

  const lat = Number(latitude);
  const lon = Number(longitude);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return res.status(400).json({ error: 'Valid latitude and longitude are required.' });
  }

  try {
    const { data } = await mlClient.post('/predict', {
      latitude: lat,
      longitude: lon,
      station_id: stationId || undefined,
      forecast_horizon: forecastHorizon,
      weather_features: weatherFeatures || undefined,
    });

    // Persist validated AI predictions in MongoDB (never store unavailable stubs)
    if (data?.status === 'ok' && data.predicted_level_mbgl !== null && data.station) {
      await GroundwaterPrediction.create({
        userId: req.user?.id || null,
        locationName: String(locationName || data.station.station_name || ''),
        latitude: lat,
        longitude: lon,
        stationId: data.station.station_id,
        stationName: data.station.station_name,
        district: data.station.district || '',
        distanceKm: data.station.distance_km ?? null,
        forecastHorizon: data.forecast_horizon,
        forecastDate: data.forecast_date || null,
        predictedLevelMbgl: data.predicted_level_mbgl,
        latestActualMbgl: data.station.latest_actual_mbgl ?? null,
        latestObservationDate: data.station.latest_observation_date || null,
        uncertaintyInterval: data.uncertainty_interval || null,
        unit: data.unit || 'm bgl',
        modelName: data.model_name || '',
        modelVersion: data.model_version || '',
        isAiPrediction: true,
      });
    }

    return res.json(data);
  } catch (err) {
    return handleMlError(res, err);
  }
});

router.get('/metrics', async (_req, res) => {
  try {
    const { data } = await mlClient.get('/model/metrics');
    if (data?.status === 'trained') {
      await ModelMetric.findOneAndUpdate(
        { version: data.version, trainedAt: data.trained_at },
        {
          version: data.version,
          status: data.status,
          trainedAt: data.trained_at,
          unit: data.unit || 'm bgl',
          splitStrategy: data.split_strategy || '',
          payload: data,
        },
        { upsert: true, returnDocument: 'after' }
      );
    }
    return res.json(data);
  } catch (err) {
    const cached = await ModelMetric.findOne().sort({ createdAt: -1 }).lean();
    if (cached?.payload) {
      return res.json({ ...cached.payload, served_from_cache: true });
    }
    return handleMlError(res, err);
  }
});

router.get('/districts', async (_req, res) => {
  try {
    const { data } = await mlClient.get('/analysis/districts');
    return res.json(data);
  } catch (err) {
    return handleMlError(res, err);
  }
});

router.get('/trends', async (_req, res) => {
  try {
    const { data } = await mlClient.get('/analysis/trends');
    return res.json(data);
  } catch (err) {
    return handleMlError(res, err);
  }
});

router.get('/correlations', async (_req, res) => {
  try {
    const { data } = await mlClient.get('/analysis/correlations');
    return res.json(data);
  } catch (err) {
    return handleMlError(res, err);
  }
});

router.get('/stations', async (_req, res) => {
  try {
    const { data } = await mlClient.get('/stations');
    return res.json(data);
  } catch (err) {
    const dbStations = await GroundwaterStation.find().lean();
    if (dbStations.length > 0) {
      return res.json({
        status: 'ok',
        station_count: dbStations.length,
        stations: dbStations,
        served_from_mongo: true,
      });
    }
    return handleMlError(res, err);
  }
});

router.get('/predictions', requireAuth, async (req, res, next) => {
  try {
    const rows = await GroundwaterPrediction.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return res.json({ predictions: rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
