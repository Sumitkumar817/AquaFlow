import mongoose from 'mongoose';

const groundwaterPredictionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    locationName: { type: String, default: '' },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    stationId: { type: String, required: true, index: true },
    stationName: { type: String, default: '' },
    district: { type: String, default: '', index: true },
    distanceKm: { type: Number, default: null },
    forecastHorizon: { type: String, required: true },
    forecastDate: { type: String, default: null },
    predictedLevelMbgl: { type: Number, required: true },
    latestActualMbgl: { type: Number, default: null },
    latestObservationDate: { type: String, default: null },
    uncertaintyInterval: { type: mongoose.Schema.Types.Mixed, default: null },
    unit: { type: String, default: 'm bgl' },
    modelName: { type: String, default: '' },
    modelVersion: { type: String, default: '' },
    isAiPrediction: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const GroundwaterPrediction = mongoose.model(
  'GroundwaterPrediction',
  groundwaterPredictionSchema
);
