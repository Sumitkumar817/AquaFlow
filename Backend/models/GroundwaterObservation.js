import mongoose from 'mongoose';

const groundwaterObservationSchema = new mongoose.Schema(
  {
    stationId: { type: String, required: true, index: true },
    district: { type: String, default: '', index: true },
    acquisitionTime: { type: Date, required: true, index: true },
    groundwaterLevelMbgl: { type: Number, default: null },
    rawGroundwaterLevel: { type: mongoose.Schema.Types.Mixed, default: null },
    unitRaw: { type: String, default: 'unknown' },
    measurementUnit: { type: String, default: 'm bgl' },
    rlmsl: { type: Number, default: null },
    isAnomaly: { type: Boolean, default: false },
    anomalyReason: { type: String, default: '' },
    sourceFile: { type: String, default: '' },
    agency: { type: String, default: '' },
  },
  { timestamps: true }
);

groundwaterObservationSchema.index(
  { stationId: 1, acquisitionTime: 1, groundwaterLevelMbgl: 1 },
  { unique: true }
);

export const GroundwaterObservation = mongoose.model(
  'GroundwaterObservation',
  groundwaterObservationSchema
);
