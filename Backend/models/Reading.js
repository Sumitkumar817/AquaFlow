import mongoose from 'mongoose';

const readingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
    },
    litres: {
      type: Number,
      required: true,
      min: 1,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      default: 'Bathroom',
    },
    status: {
      type: String,
      enum: ['Normal', 'Flagged anomaly'],
      default: 'Normal',
    },
  },
  {
    timestamps: true,
  }
);

readingSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    date: this.date,
    litres: this.litres,
    category: this.category,
    status: this.status,
    createdAt: this.createdAt,
  };
};

export const Reading = mongoose.model('Reading', readingSchema);
