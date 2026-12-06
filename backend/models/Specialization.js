const mongoose = require('mongoose');

const specializationSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Department name is required'], unique: true, trim: true },
    description: { type: String, trim: true },
    icon: { type: String, trim: true, default: 'stethoscope' }, // icon key used by the frontend
  },
  { timestamps: true }
);

module.exports = mongoose.model('Specialization', specializationSchema);
