const express = require('express');
const Specialization = require('../models/Specialization');
const Doctor = require('../models/Doctor');
const Patient = require('../models/Patient');
const Appointment = require('../models/Appointment');
const { SLOTS, todayStr, nowTime, weekday } = require('./slots');

const router = express.Router();

// Public routes: anyone visiting the website can see these (no login needed)

// GET /api/public/specializations
router.get('/specializations', async (req, res) => {
  res.json(await Specialization.find().sort({ name: 1 }));
});

// GET /api/public/doctors  (only active doctors; phone and email are not exposed)
router.get('/doctors', async (req, res) => {
  res.json(
    await Doctor.find({ active: true })
      .select('name gender qualification experience fee specialization availableDays bio')
      .populate('specialization')
      .sort({ name: 1 })
  );
});

// GET /api/public/stats  - numbers for the home page
router.get('/stats', async (req, res) => {
  const [doctors, departments, patients, completed] = await Promise.all([
    Doctor.countDocuments({ active: true }),
    Specialization.countDocuments(),
    Patient.countDocuments(),
    Appointment.countDocuments({ status: 'Completed' }),
  ]);
  res.json({ doctors, departments, patients, completed });
});

// GET /api/public/slots?doctor=<id>&date=YYYY-MM-DD
//   -> { offDay, slots: [{ time, available }] }
router.get('/slots', async (req, res) => {
  const { doctor, date } = req.query;
  if (!doctor || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
    return res.status(400).json({ message: 'doctor and date (YYYY-MM-DD) are required' });
  }
  const doc = await Doctor.findById(doctor).select('availableDays active');
  if (!doc) return res.status(404).json({ message: 'Doctor not found' });

  const offDay = !doc.active || (doc.availableDays?.length > 0 && !doc.availableDays.includes(weekday(date)));
  const taken = await Appointment.find({ doctor, date, status: { $in: Appointment.ACTIVE } }).distinct('time');
  const today = todayStr();
  res.json({
    offDay,
    slots: SLOTS.map((time) => ({
      time,
      booked: taken.includes(time),
      available: !offDay && !taken.includes(time) && date >= today && !(date === today && time <= nowTime()),
    })),
  });
});

module.exports = router;
