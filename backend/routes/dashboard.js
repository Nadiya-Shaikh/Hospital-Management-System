const express = require('express');
const { protect, requireRole } = require('../middleware/auth');
const { STAFF } = require('../models/User');
const Patient = require('../models/Patient');
const Doctor = require('../models/Doctor');
const Specialization = require('../models/Specialization');
const Appointment = require('../models/Appointment');
const Bill = require('../models/Bill');
const { todayStr, addDays } = require('./slots');

const router = express.Router();

const PATIENT = { path: 'patient', select: 'name code age gender phone bloodGroup allergies' };
const DOCTOR = { path: 'doctor', select: 'name fee qualification specialization', populate: { path: 'specialization', select: 'name' } };
const monthKey = (d) => new Date(d).toLocaleDateString('en-CA').slice(0, 7); // YYYY-MM

// GET /api/dashboard/stats  - staff only. A doctor only sees numbers for their own appointments.
router.get('/stats', protect, requireRole(...STAFF), async (req, res) => {
  const today = todayStr();
  const isDoctor = req.user.role === 'doctor';
  const canSeeMoney = ['admin', 'receptionist'].includes(req.user.role);
  const scope = isDoctor ? { doctor: req.user.doctor } : {};
  const from = addDays(today, -13);

  const [patients, doctors, departments, recent, todays, upcoming, recentPatients, bills] = await Promise.all([
    isDoctor ? Appointment.distinct('patient', scope).then((a) => a.length) : Patient.countDocuments(),
    Doctor.countDocuments({ active: true }),
    Specialization.countDocuments(),
    Appointment.find({ ...scope, date: { $gte: from, $lte: today } })
      .select('date status doctor')
      .populate({ path: 'doctor', select: 'specialization', populate: { path: 'specialization', select: 'name' } })
      .lean(),
    Appointment.find({ ...scope, date: today }).populate(PATIENT).populate(DOCTOR).sort({ time: 1 }),
    Appointment.find({ ...scope, date: { $gt: today }, status: 'Scheduled' })
      .populate(PATIENT)
      .populate(DOCTOR)
      .sort({ date: 1, time: 1 })
      .limit(6),
    isDoctor ? [] : Patient.find().sort({ createdAt: -1 }).limit(5),
    canSeeMoney ? Bill.find({ status: { $ne: 'Cancelled' } }).select('total status paidAt').lean() : [],
  ]);

  // today's appointments by status
  const count = (s) => todays.filter((a) => a.status === s).length;
  const todayStats = {
    total: todays.filter((a) => !['Cancelled', 'No-show'].includes(a.status)).length,
    scheduled: count('Scheduled'),
    waiting: count('Checked-in'),
    completed: count('Completed'),
    cancelled: count('Cancelled') + count('No-show'),
  };

  // last 14 days: booked vs completed per day
  const trend = [];
  for (let i = 13; i >= 0; i--) {
    const date = addDays(today, -i);
    const day = recent.filter((a) => a.date === date);
    trend.push({
      date,
      total: day.filter((a) => a.status !== 'Cancelled').length,
      completed: day.filter((a) => a.status === 'Completed').length,
    });
  }

  // last 14 days by department
  const deptMap = {};
  recent
    .filter((a) => a.status !== 'Cancelled')
    .forEach((a) => {
      const name = a.doctor?.specialization?.name || 'Other';
      deptMap[name] = (deptMap[name] || 0) + 1;
    });
  const byDepartment = Object.entries(deptMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // money (admin and reception only)
  let revenue = null;
  if (canSeeMoney) {
    const paid = bills.filter((b) => b.status === 'Paid');
    const pending = bills.filter((b) => b.status === 'Pending');
    const thisMonth = monthKey(new Date());
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = monthKey(d);
      months.push({ month: key, total: paid.filter((b) => monthKey(b.paidAt) === key).reduce((s, b) => s + b.total, 0) });
    }
    revenue = {
      collected: paid.reduce((s, b) => s + b.total, 0),
      pending: pending.reduce((s, b) => s + b.total, 0),
      pendingCount: pending.length,
      thisMonth: months.find((m) => m.month === thisMonth)?.total || 0,
      lastMonth: months[months.length - 2]?.total || 0,
      months,
    };
  }

  res.json({ patients, doctors, departments, today: todayStats, trend, byDepartment, todays, upcoming, recentPatients, revenue });
});

module.exports = router;
