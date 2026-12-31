import mongoose from 'mongoose';

const modelMetricSchema = new mongoose.Schema(
  {
    version: { type: String, required: true },
    status: { type: String, required: true },
    trainedAt: { type: String, default: null },
    unit: { type: String, default: 'm bgl' },
    splitStrategy: { type: String, default: '' },
    payload: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export const ModelMetric = mongoose.model('ModelMetric', modelMetricSchema);
