const mongoose = require('mongoose');
const Counter = require('./Counter');

const patientSchema = new mongoose.Schema(
  {
    code: { type: String, unique: true }, // hospital patient ID, e.g. PT-1001 (auto generated)
    name: { type: String, required: [true, 'Name is required'], trim: true },
    age: { type: Number, required: [true, 'Age is required'], min: [0, 'Age cannot be negative'], max: [120, 'Age is too high'] },
    gender: { type: String, required: [true, 'Gender is required'], enum: ['Male', 'Female', 'Other'] },
    phone: { type: String, required: [true, 'Phone is required'], match: [/^\d{10}$/, 'Phone must be 10 digits'] },
    email: { type: String, trim: true, lowercase: true, match: [/^\S+@\S+\.\S+$/, 'Email is invalid'] },
    bloodGroup: { type: String, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] },
    address: { type: String, trim: true },
    allergies: { type: String, trim: true },
    conditions: { type: String, trim: true }, // chronic conditions, e.g. Diabetes
    emergencyName: { type: String, trim: true },
    emergencyPhone: { type: String, match: [/^\d{10}$/, 'Emergency phone must be 10 digits'] },
  },
  { timestamps: true }
);

patientSchema.pre('validate', async function () {
  if (this.isNew && !this.code) this.code = `PT-${1000 + (await Counter.next('patient'))}`;
});

module.exports = mongoose.model('Patient', patientSchema);
