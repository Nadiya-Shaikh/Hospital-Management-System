const mongoose = require('mongoose');

const STATUSES = ['Scheduled', 'Checked-in', 'Completed', 'Cancelled', 'No-show'];
const ACTIVE = ['Scheduled', 'Checked-in', 'Completed']; // statuses that occupy a time slot

const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Medicine name is required'], trim: true },
    dosage: { type: String, trim: true }, // 500 mg
    frequency: { type: String, trim: true }, // 1-0-1
    duration: { type: String, trim: true }, // 5 days
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: [true, 'Patient is required'] },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: [true, 'Doctor is required'] },
    date: { type: String, required: [true, 'Date is required'], match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'] },
    time: { type: String, required: [true, 'Time is required'], match: [/^\d{2}:\d{2}$/, 'Time must be HH:MM'] },
    type: { type: String, enum: ['Consultation', 'Follow-up', 'Check-up', 'Emergency'], default: 'Consultation' },
    reason: { type: String, trim: true },
    status: { type: String, enum: STATUSES, default: 'Scheduled' },

    // filled in by the doctor during the consultation
    vitals: {
      bp: { type: String, trim: true }, // 120/80
      pulse: { type: Number, min: 0 },
      temperature: { type: Number, min: 0 }, // °F
      weight: { type: Number, min: 0 }, // kg
      spo2: { type: Number, min: 0, max: 100 },
    },
    symptoms: { type: String, trim: true },
    diagnosis: { type: String, trim: true },
    medicines: [medicineSchema],
    advice: { type: String, trim: true },
    followUp: { type: String, match: [/^\d{4}-\d{2}-\d{2}$/, 'Follow-up must be YYYY-MM-DD'] },
  },
  { timestamps: true }
);

// Database-level guard against double booking (also stops two people booking the same slot at once).
// Cancelled / no-show appointments are ignored, so that slot can be booked again.
appointmentSchema.index({ doctor: 1, date: 1, time: 1 }, { unique: true, partialFilterExpression: { status: { $in: ACTIVE } } });
appointmentSchema.index({ date: 1 });
appointmentSchema.index({ patient: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
module.exports.STATUSES = STATUSES;
module.exports.ACTIVE = ACTIVE;
