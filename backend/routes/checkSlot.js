const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');
const { SLOTS, weekday } = require('./slots');

const fail = (status, message) => Object.assign(new Error(message), { status });

// Business rules for a booking:
//  - the time must be one of the hospital's slots
//  - the doctor must be active and work on that weekday
//  - one doctor cannot have two active appointments at the same date and time
//  - one patient cannot be in two places at once (same date and time, any doctor)
module.exports = async function checkSlot(body, id) {
  const { doctor, patient, date, time, status } = body;
  if (!doctor || !date || !time || ['Cancelled', 'No-show'].includes(status)) return;

  if (!SLOTS.includes(time)) throw fail(400, 'Please choose a valid time slot');
  const doc = await Doctor.findById(doctor);
  if (!doc) throw fail(404, 'Doctor not found');
  if (!id && !doc.active) throw fail(400, `${doc.name} is not taking appointments right now`);
  if (doc.availableDays?.length && !doc.availableDays.includes(weekday(date))) {
    throw fail(400, `${doc.name} is not available on ${weekday(date)}`);
  }

  const filter = { doctor, date, time, status: { $in: Appointment.ACTIVE } };
  if (id) filter._id = { $ne: id };
  if (await Appointment.exists(filter)) {
    throw fail(409, 'This doctor already has an appointment at that date and time');
  }

  if (patient) {
    const clash = { patient, date, time, status: { $in: Appointment.ACTIVE } };
    if (id) clash._id = { $ne: id };
    if (await Appointment.exists(clash)) {
      throw fail(409, 'This patient already has another appointment at that date and time');
    }
  }
};
