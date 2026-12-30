import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { ALL_STATES_AND_UTS } from '../data/indiaLocations.js';
import { User } from '../models/User.js';
import {
  clearAuthCookie,
  requireAuth,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/signup', async (req, res, next) => {
  try {
    const { fullName = '', email = '', password = '', state = '' } = req.body ?? {};
    const trimmedName = String(fullName).trim();
    const normalizedEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);
    const trimmedState = String(state).trim();

    if (!trimmedName) {
      return res.status(400).json({ error: 'Full name is required.' });
    }
    if (!EMAIL_RE.test(normalizedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (rawPassword.length < 8) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 8 characters long.' });
    }
    if (!ALL_STATES_AND_UTS.has(trimmedState)) {
      return res
        .status(400)
        .json({ error: 'Please select a valid state or union territory.' });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res
        .status(409)
        .json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const user = await User.create({
      fullName: trimmedName,
      email: normalizedEmail,
      passwordHash,
      state: trimmedState,
      role: 'resident',
    });

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    return res.status(201).json({ user: user.toPublicJSON() });
  } catch (err) {
    if (err?.code === 11000) {
      return res
        .status(409)
        .json({ error: 'An account with this email already exists.' });
    }
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email = '', password = '' } = req.body ?? {};
    const normalizedEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);

    if (!EMAIL_RE.test(normalizedEmail) || !rawPassword) {
      return res
        .status(400)
        .json({ error: 'Please enter both a valid email and password.' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const matches = await bcrypt.compare(rawPassword, user.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signAuthToken(user);
    setAuthCookie(res, token);
    return res.status(200).json({ user: user.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.status(200).json({ message: 'Logged out successfully.' });
});

router.get('/me', requireAuth, (req, res) => {
  return res.status(200).json({ user: req.user });
});

export default router;
