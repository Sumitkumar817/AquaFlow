import mongoose from 'mongoose';

const groundwaterStationSchema = new mongoose.Schema(
  {
    stationId: { type: String, required: true, unique: true, index: true },
    stationName: { type: String, required: true, trim: true },
    agency: { type: String, default: '' },
    state: { type: String, default: '' },
    district: { type: String, required: true, index: true },
    tehsil: { type: String, default: '' },
    block: { type: String, default: '' },
    village: { type: String, default: '' },
    riverBasin: { type: String, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    rlmsl: { type: Number, default: null },
    latestActualMbgl: { type: Number, default: null },
    latestObservationDate: { type: String, default: null },
    observationCount: { type: Number, default: 0 },
    unit: { type: String, default: 'm bgl' },
  },
  { timestamps: true }
);

export const GroundwaterStation = mongoose.model(
  'GroundwaterStation',
  groundwaterStationSchema
);
