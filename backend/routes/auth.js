const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Patient = require('../models/Patient');
const { protect } = require('../middleware/auth');

const router = express.Router();

const makeToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, doctor: u.doctor, patient: u.patient });

// POST /api/auth/register  - public sign-up, always creates a PATIENT account + patient record
router.post('/register', async (req, res) => {
  const { name, email, password, phone, age, gender, bloodGroup } = req.body;
  if (![name, email, password].every((v) => typeof v === 'string' && v.trim())) {
    return res.status(400).json({ message: 'Name, email and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }
  if (await User.findOne({ email: email.trim().toLowerCase() })) {
    return res.status(409).json({ message: 'This email is already registered' });
  }

  const patient = await Patient.create({ name, phone, age, gender, bloodGroup: bloodGroup || undefined, email });
  let user;
  try {
    user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role: 'patient',
      patient: patient._id,
      lastLogin: new Date(),
    });
  } catch (err) {
    await Patient.findByIdAndDelete(patient._id); // undo, so no orphan patient record is left
    throw err;
  }
  res.status(201).json({ token: makeToken(user), user: publicUser(user) });
});

// POST /api/auth/login  - works for patients and staff
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'Email and password are required' });
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  if (!user.active) return res.status(403).json({ message: 'Your account has been deactivated. Please contact the hospital.' });
  user.lastLogin = new Date();
  await user.save();
  res.json({ token: makeToken(user), user: publicUser(user) });
});

// GET /api/auth/me  - the logged-in user (used to refresh the saved session)
router.get('/me', protect, (req, res) => res.json(publicUser(req.user)));

// PUT /api/auth/password  - change own password
router.put('/password', protect, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    return res.status(400).json({ message: 'New password must be at least 6 characters' });
  }
  const user = await User.findById(req.user._id);
  if (!(await bcrypt.compare(String(currentPassword || ''), user.password))) {
    return res.status(400).json({ message: 'Current password is incorrect' });
  }
  user.password = await bcrypt.hash(newPassword, 10);
  await user.save();
  res.json({ message: 'Password changed' });
});

module.exports = router;
