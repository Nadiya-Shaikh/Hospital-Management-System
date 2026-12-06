const mongoose = require('mongoose');

const ROLES = ['admin', 'doctor', 'receptionist', 'patient'];
const STAFF = ['admin', 'doctor', 'receptionist'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Email is invalid'],
    },
    password: { type: String, required: true, minlength: 6 },
    // patient = public user who books online; the others are hospital staff
    role: { type: String, enum: ROLES, default: 'patient' },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' }, // only for role patient
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' }, // only for role doctor
    active: { type: Boolean, default: true },
    lastLogin: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
module.exports.STAFF = STAFF;
