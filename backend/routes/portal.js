const express = require('express');
const { protect, requireRole } = require('../middleware/auth');
const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const Bill = require('../models/Bill');
const checkSlot = require('./checkSlot');
const { todayStr, nowTime } = require('./slots');

const router = express.Router();

const DOCTOR = { path: 'doctor', select: 'name fee qualification specialization', populate: { path: 'specialization', select: 'name icon' } };

// Patient portal: a logged-in patient can only see and change THEIR OWN data
router.use(protect, requireRole('patient'), (req, res, next) => {
  if (!req.user.patient) return res.status(403).json({ message: 'Patient profile not found' });
  next();
});

// GET /api/portal/me  - my patient record
router.get('/me', async (req, res) => {
  const patient = await Patient.findById(req.user.patient);
  if (!patient) return res.status(404).json({ message: 'Patient profile not found' });
  res.json(patient);
});

// PUT /api/portal/me  - update my contact / medical details (not my patient ID)
const EDITABLE = ['name', 'age', 'gender', 'phone', 'bloodGroup', 'address', 'allergies', 'conditions', 'emergencyName', 'emergencyPhone'];
router.put('/me', async (req, res) => {
  const patient = await Patient.findById(req.user.patient);
  for (const key of EDITABLE) {
    if (key in req.body) patient.set(key, req.body[key] === '' || req.body[key] === null ? undefined : req.body[key]);
  }
  await patient.save();
  if (req.body.name && req.body.name !== req.user.name) {
    req.user.name = patient.name;
    await req.user.save();
  }
  res.json(patient);
});

// GET /api/portal/appointments  - my appointments
router.get('/appointments', async (req, res) => {
  res.json(await Appointment.find({ patient: req.user.patient }).populate(DOCTOR).sort({ date: -1, time: -1 }));
});

// POST /api/portal/appointments  - book an appointment for myself
router.post('/appointments', async (req, res) => {
  const { doctor, date, time, reason, type } = req.body;
  if (!doctor || !date || !time) {
    return res.status(400).json({ message: 'Doctor, date and time are required' });
  }
  if (date < todayStr() || (date === todayStr() && time <= nowTime())) {
    return res.status(400).json({ message: 'You cannot book a time in the past' });
  }
  const sameDay = await Appointment.exists({ patient: req.user.patient, doctor, date, status: { $in: ['Scheduled', 'Checked-in'] } });
  if (sameDay) return res.status(409).json({ message: 'You already have an appointment with this doctor on that day' });

  await checkSlot({ doctor, date, time, status: 'Scheduled' }, null); // 400 / 409 if not possible

  const appt = await Appointment.create({
    patient: req.user.patient,
    doctor,
    date,
    time,
    reason,
    type: ['Consultation', 'Follow-up', 'Check-up'].includes(type) ? type : 'Consultation',
    status: 'Scheduled',
  });
  res.status(201).json(await appt.populate(DOCTOR));
});

// PUT /api/portal/appointments/:id/cancel
router.put('/appointments/:id/cancel', async (req, res) => {
  const appt = await Appointment.findOne({ _id: req.params.id, patient: req.user.patient });
  if (!appt) return res.status(404).json({ message: 'Appointment not found' });
  if (appt.status !== 'Scheduled') return res.status(400).json({ message: 'Only scheduled appointments can be cancelled' });
  appt.status = 'Cancelled';
  await appt.save();
  res.json({ message: 'Appointment cancelled' });
});

// GET /api/portal/bills  - my invoices
router.get('/bills', async (req, res) => {
  res.json(
    await Bill.find({ patient: req.user.patient })
      .populate('patient')
      .populate({ path: 'appointment', select: 'date time type doctor', populate: { path: 'doctor', select: 'name qualification specialization', populate: { path: 'specialization', select: 'name' } } })
      .sort({ createdAt: -1 })
  );
});

module.exports = router;
