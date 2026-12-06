const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const Bill = require('../models/Bill');
const User = require('../models/User');

// Delete rules: refuse to delete a record that other records still point to,
// so the database never ends up with broken references.
const conflict = (message) => {
  const err = new Error(message);
  err.status = 409;
  return err;
};

exports.specialization = async (id) => {
  const n = await Doctor.countDocuments({ specialization: id });
  if (n) throw conflict(`Cannot delete: ${n} doctor(s) belong to this department`);
};

exports.doctor = async (id) => {
  const n = await Appointment.countDocuments({ doctor: id });
  if (n) throw conflict(`Cannot delete: this doctor has ${n} appointment(s). Mark the doctor inactive instead.`);
  if (await User.exists({ doctor: id })) throw conflict('Cannot delete: this doctor has a login account');
};

exports.patient = async (id) => {
  const n = await Appointment.countDocuments({ patient: id });
  if (n) throw conflict(`Cannot delete: this patient has ${n} appointment(s)`);
  if (await Bill.exists({ patient: id })) throw conflict('Cannot delete: this patient has bills');
  if (await User.exists({ patient: id })) throw conflict('Cannot delete: this patient has a login account');
};

exports.appointment = async (id) => {
  const n = await Bill.countDocuments({ appointment: id });
  if (n) throw conflict(`Cannot delete: ${n} bill(s) are linked to this appointment`);
};
