const express = require('express');
const { protect, requireRole } = require('../middleware/auth');
const { STAFF } = require('../models/User');
const Patient = require('../models/Patient');
const Appointment = require('../models/Appointment');
const Bill = require('../models/Bill');

const router = express.Router();

// GET /api/records/patients/:id  - full medical file: details, every visit and every bill
router.get('/patients/:id', protect, requireRole(...STAFF), async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  if (!patient) return res.status(404).json({ message: 'Patient not found' });

  const [appointments, bills] = await Promise.all([
    Appointment.find({ patient: patient._id })
      .populate({ path: 'doctor', select: 'name qualification specialization', populate: { path: 'specialization', select: 'name' } })
      .sort({ date: -1, time: -1 }),
    req.user.role === 'doctor' ? [] : Bill.find({ patient: patient._id }).sort({ createdAt: -1 }),
  ]);
  res.json({ patient, appointments, bills });
});

module.exports = router;
