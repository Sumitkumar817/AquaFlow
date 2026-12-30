import mongoose from 'mongoose';

const complaintSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      trim: true,
      default: '',
    },
    date: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['Open', 'In progress', 'Resolved'],
      default: 'Open',
    },
  },
  {
    timestamps: true,
  }
);

complaintSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    description: this.description,
    title: this.description,
    zone: this.state || '—',
    state: this.state,
    date: this.date,
    status: this.status,
    createdAt: this.createdAt,
  };
};

export const Complaint = mongoose.model('Complaint', complaintSchema);
