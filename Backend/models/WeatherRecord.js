import mongoose from 'mongoose';

const weatherRecordSchema = new mongoose.Schema(
  {
    location: { type: String, default: '', trim: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    observedAt: { type: Date, default: Date.now, index: true },
    tempC: { type: Number, default: null },
    humidityPct: { type: Number, default: null },
    soilMoisturePct: { type: Number, default: null },
    windSpeedKmh: { type: Number, default: null },
    elevationM: { type: Number, default: null },
    rainfall30dMm: { type: Number, default: null },
    source: { type: String, default: 'Open-Meteo' },
  },
  { timestamps: true }
);

export const WeatherRecord = mongoose.model('WeatherRecord', weatherRecordSchema);
