const mongoose = require('mongoose');

// Atomic sequence numbers, used for readable IDs like PT-1001 and INV-2026-0001
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });

counterSchema.statics.next = async function (key) {
  const c = await this.findByIdAndUpdate(key, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return c.seq;
};

module.exports = mongoose.model('Counter', counterSchema);
