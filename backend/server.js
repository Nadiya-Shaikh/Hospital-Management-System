require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const crud = require('./routes/crud');
const checkSlot = require('./routes/checkSlot');
const guards = require('./routes/guards');
const errorHandler = require('./middleware/errorHandler');
const Patient = require('./models/Patient');
const Doctor = require('./models/Doctor');
const Specialization = require('./models/Specialization');
const Appointment = require('./models/Appointment');
const Bill = require('./models/Bill');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

const fail = (status, message) => Object.assign(new Error(message), { status });
const same = (a, b) => String(a ?? '') === String(b ?? '');

// ---------- public website + patient portal ----------
app.use('/api/auth', require('./routes/auth'));
app.use('/api/public', require('./routes/public'));
app.use('/api/portal', require('./routes/portal'));

// ---------- staff area (admin / doctor / receptionist) ----------
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/records', require('./routes/records'));
app.use('/api/users', require('./routes/users'));

app.use(
  '/api/patients',
  crud(Patient, { write: ['admin', 'receptionist', 'doctor'], beforeDelete: guards.patient, readonlyFields: ['code'] })
);

app.use(
  '/api/specializations',
  crud(Specialization, { write: ['admin'], beforeDelete: guards.specialization, sort: { name: 1 } })
);

app.use(
  '/api/doctors',
  crud(Doctor, { populate: 'specialization', write: ['admin'], beforeDelete: guards.doctor, sort: { name: 1 } })
);

app.use(
  '/api/appointments',
  crud(Appointment, {
    populate: [
      { path: 'patient', select: 'name code phone age gender bloodGroup allergies' },
      { path: 'doctor', select: 'name fee qualification specialization', populate: { path: 'specialization', select: 'name' } },
    ],
    filters: ['status', 'date', 'doctor', 'patient'],
    sort: { date: -1, time: 1 },
    // a doctor only sees and edits their own appointments
    scope: (req) => (req.user.role === 'doctor' ? { doctor: req.user.doctor } : {}),
    before: async (body, id, req, existing) => {
      if (req.user.role === 'doctor' && !same(body.doctor, req.user.doctor)) {
        throw fail(403, 'Doctors can only manage their own appointments');
      }
      // check the slot only when the booking itself changes (not when a doctor writes notes)
      const reactivated = existing && !Appointment.ACTIVE.includes(existing.status) && Appointment.ACTIVE.includes(body.status);
      const moved = !existing || reactivated || ['doctor', 'date', 'time'].some((k) => !same(existing[k], body[k]));
      if (moved) await checkSlot(body, id);
    },
    beforeDelete: guards.appointment,
  })
);

app.use(
  '/api/bills',
  crud(Bill, {
    populate: [
      { path: 'patient', select: 'name code phone address age gender' },
      { path: 'appointment', select: 'date time type doctor', populate: { path: 'doctor', select: 'name qualification specialization', populate: { path: 'specialization', select: 'name' } } },
    ],
    read: ['admin', 'receptionist'],
    write: ['admin', 'receptionist'],
    filters: ['status', 'patient'],
    readonlyFields: ['invoiceNo', 'subtotal', 'tax', 'total'],
    before: async (body) => {
      if (!body.appointment) return;
      const appt = await Appointment.findById(body.appointment).select('patient');
      if (!appt) throw fail(404, 'Appointment not found');
      if (!body.patient) body.patient = appt.patient; // bill the appointment's patient
      else if (!same(appt.patient, body.patient)) throw fail(400, 'This appointment belongs to a different patient');
    },
  })
);

app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
