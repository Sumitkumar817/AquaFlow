import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    before: {
      type: String,
      required: true,
      default: '',
    },
    bold: String,
    pink: String,
    after: String,
    when: {
      type: String,
      default: 'Just now',
    },
    unread: {
      type: Boolean,
      default: true,
    },
    type: {
      type: String,
      enum: ['warning', 'ok'],
      default: 'warning',
    },
  },
  {
    timestamps: true,
  }
);

alertSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    title: this.title,
    before: this.before,
    bold: this.bold,
    pink: this.pink,
    after: this.after,
    when: this.when,
    unread: this.unread,
    type: this.type,
    createdAt: this.createdAt,
  };
};

export const Alert = mongoose.model('Alert', alertSchema);
