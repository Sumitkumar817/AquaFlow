import { Router } from 'express';
import mongoose from 'mongoose';
import { Reading } from '../models/Reading.js';
import { Alert } from '../models/Alert.js';
import { Complaint } from '../models/Complaint.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

/* ---------- Readings ---------- */
router.get('/readings', async (req, res, next) => {
  try {
    const readings = await Reading.find({ userId: req.user.id }).sort({
      createdAt: -1,
    });
    return res.json({ readings: readings.map((r) => r.toPublicJSON()) });
  } catch (err) {
    return next(err);
  }
});

router.post('/readings', async (req, res, next) => {
  try {
    const { date = 'Today', litres, category = 'Bathroom' } = req.body ?? {};
    const numericLitres = Number(litres);
    if (!Number.isFinite(numericLitres) || numericLitres <= 0) {
      return res
        .status(400)
        .json({ error: 'Litres must be a positive number.' });
    }

    const isAnomaly = numericLitres >= 800;
    const status = isAnomaly ? 'Flagged anomaly' : 'Normal';

    const reading = await Reading.create({
      userId: req.user.id,
      date: String(date).trim() || 'Today',
      litres: numericLitres,
      category: String(category).trim() || 'Bathroom',
      status,
    });

    let createdAlert = null;
    if (isAnomaly) {
      const alertDoc = await Alert.create({
        userId: req.user.id,
        title: `Unusually high usage detected — ${numericLitres} L`,
        before: `Reading logged on ${reading.date} (${reading.category}) exceeded your normal range. Consider `,
        pink: 'filing a complaint',
        after: " if you can't find the source.",
        when: 'Just now',
        unread: true,
        type: 'warning',
      });
      createdAlert = alertDoc.toPublicJSON();
    }

    return res.status(201).json({
      reading: reading.toPublicJSON(),
      alert: createdAlert,
    });
  } catch (err) {
    return next(err);
  }
});

/* ---------- Alerts ---------- */
router.get('/alerts', async (req, res, next) => {
  try {
    const alerts = await Alert.find({ userId: req.user.id }).sort({
      createdAt: -1,
    });
    return res.json({ alerts: alerts.map((a) => a.toPublicJSON()) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/alerts/:id/read', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ error: 'Invalid alert ID.' });
    }
    const alert = await Alert.findOneAndUpdate(
      { _id: id, userId: req.user.id },
      { unread: false },
      { returnDocument: 'after' }
    );
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found.' });
    }
    return res.json({ alert: alert.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
});

/* ---------- Complaints ---------- */
router.get('/complaints', async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { userId: req.user.id };
    const complaints = await Complaint.find(filter).sort({ createdAt: -1 });
    return res.json({ complaints: complaints.map((c) => c.toPublicJSON()) });
  } catch (err) {
    return next(err);
  }
});

router.post('/complaints', async (req, res, next) => {
  try {
    const { description = '', date } = req.body ?? {};
    const trimmed = String(description).trim();
    if (!trimmed) {
      return res.status(400).json({ error: 'Description is required.' });
    }

    const displayDate =
      date ||
      new Date().toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
      });

    const complaint = await Complaint.create({
      userId: req.user.id,
      description: trimmed,
      state: req.user.state || '',
      date: displayDate,
      status: 'Open',
    });

    return res.status(201).json({ complaint: complaint.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
});

router.patch('/complaints/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) {
      return res.status(400).json({ error: 'Invalid complaint ID.' });
    }
    const filter =
      req.user.role === 'admin'
        ? { _id: id }
        : { _id: id, userId: req.user.id };
    const existing = await Complaint.findOne(filter);
    if (!existing) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }

    const nextStatus =
      existing.status === 'Open' ? 'In progress' : 'Resolved';
    existing.status = nextStatus;
    await existing.save();

    return res.json({ complaint: existing.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
});

export default router;
