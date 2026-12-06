const mongoose = require('mongoose');

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true },
    gender: { type: String, enum: ['Male', 'Female', 'Other'] },
    qualification: { type: String, trim: true }, // e.g. MBBS, MD (Cardiology)
    phone: { type: String, required: [true, 'Phone is required'], match: [/^\d{10}$/, 'Phone must be 10 digits'] },
    email: { type: String, trim: true, lowercase: true, match: [/^\S+@\S+\.\S+$/, 'Email is invalid'] },
    experience: { type: Number, min: [0, 'Experience cannot be negative'], default: 0 },
    fee: { type: Number, required: [true, 'Fee is required'], min: [0, 'Fee cannot be negative'] },
    specialization: { type: mongoose.Schema.Types.ObjectId, ref: 'Specialization', required: [true, 'Specialization is required'] },
    availableDays: {
      type: [{ type: String, enum: DAYS }],
      default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    },
    bio: { type: String, trim: true },
    active: { type: Boolean, default: true }, // inactive doctors are hidden from online booking
  },
  { timestamps: true }
);

module.exports = mongoose.model('Doctor', doctorSchema);
module.exports.DAYS = DAYS;
