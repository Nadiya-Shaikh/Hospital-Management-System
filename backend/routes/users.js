const express = require('express');
const bcrypt = require('bcryptjs');
const { protect, requireRole } = require('../middleware/auth');
const User = require('../models/User');
const Doctor = require('../models/Doctor');

const router = express.Router();
router.use(protect, requireRole('admin')); // only the admin manages staff accounts

const fail = (status, message) => Object.assign(new Error(message), { status });
const shape = (u) => u.populate({ path: 'doctor', select: 'name' });

// a doctor login must point at an existing doctor that has no other login
async function checkDoctorLink(role, doctor, userId) {
  if (role !== 'doctor') return undefined;
  if (!doctor) throw fail(400, 'Choose which doctor this login belongs to');
  if (!(await Doctor.exists({ _id: doctor }))) throw fail(404, 'Doctor not found');
  const other = await User.findOne({ doctor, _id: { $ne: userId } });
  if (other) throw fail(409, `This doctor already has a login (${other.email})`);
  return doctor;
}

// GET /api/users  - staff accounts (patients sign up themselves)
router.get('/', async (req, res) => {
  res.json(await shape(User.find({ role: { $in: User.STAFF } }).select('-password').sort({ role: 1, name: 1 })));
});

// POST /api/users  - create a staff account
router.post('/', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!User.STAFF.includes(role)) throw fail(400, 'Role must be admin, doctor or receptionist');
  if (typeof password !== 'string' || password.length < 6) throw fail(400, 'Password must be at least 6 characters');
  const doctor = await checkDoctorLink(role, req.body.doctor, null);
  const user = await User.create({ name, email, role, doctor, password: await bcrypt.hash(password, 10) });
  const out = await shape(User.findById(user._id).select('-password'));
  res.status(201).json(out);
});

// PUT /api/users/:id  - edit, activate / deactivate, or reset the password
router.put('/:id', async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: { $in: User.STAFF } });
  if (!user) throw fail(404, 'User not found');
  const self = String(user._id) === String(req.user._id);
  const { name, email, role, active, password } = req.body;

  if (self && (role && role !== 'admin')) throw fail(400, 'You cannot change your own role');
  if (self && active === false) throw fail(400, 'You cannot deactivate your own account');
  if (role && !User.STAFF.includes(role)) throw fail(400, 'Role must be admin, doctor or receptionist');

  if (name !== undefined) user.name = name;
  if (email !== undefined) user.email = email;
  if (role) user.role = role;
  if (typeof active === 'boolean') user.active = active;
  user.doctor = await checkDoctorLink(user.role, req.body.doctor ?? user.doctor, user._id);
  if (password) {
    if (password.length < 6) throw fail(400, 'Password must be at least 6 characters');
    user.password = await bcrypt.hash(password, 10);
  }
  await user.save();
  res.json(await shape(User.findById(user._id).select('-password')));
});

// DELETE /api/users/:id
router.delete('/:id', async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw fail(400, 'You cannot delete your own account');
  const user = await User.findOneAndDelete({ _id: req.params.id, role: { $in: User.STAFF } });
  if (!user) throw fail(404, 'User not found');
  res.json({ message: 'Deleted successfully' });
});

module.exports = router;
