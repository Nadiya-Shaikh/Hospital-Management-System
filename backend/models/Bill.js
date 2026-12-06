const mongoose = require('mongoose');
const Counter = require('./Counter');

const itemSchema = new mongoose.Schema(
  {
    description: { type: String, required: [true, 'Item description is required'], trim: true },
    amount: { type: Number, required: [true, 'Item amount is required'], min: [0, 'Amount cannot be negative'] },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    invoiceNo: { type: String, unique: true }, // INV-2026-0001 (auto generated)
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: [true, 'Patient is required'] },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
    items: {
      type: [itemSchema],
      validate: [(v) => v.length > 0, 'Add at least one bill item'],
    },
    discount: { type: Number, default: 0, min: [0, 'Discount cannot be negative'] },
    taxRate: { type: Number, default: 0, min: [0, 'Tax cannot be negative'], max: [100, 'Tax is too high'] }, // percent
    subtotal: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    status: { type: String, enum: ['Pending', 'Paid', 'Cancelled'], default: 'Pending' },
    paymentMethod: { type: String, enum: ['Cash', 'Card', 'UPI', 'Insurance'] },
    paidAt: Date,
    notes: { type: String, trim: true },
  },
  { timestamps: true }
);

// totals are always calculated on the server, never trusted from the client
billSchema.pre('validate', async function () {
  if (this.isNew && !this.invoiceNo) {
    const year = new Date().getFullYear();
    this.invoiceNo = `INV-${year}-${String(await Counter.next(`invoice-${year}`)).padStart(4, '0')}`;
  }
  const round = (n) => Math.round(n * 100) / 100;
  this.subtotal = round(this.items.reduce((s, i) => s + (Number(i.amount) || 0), 0));
  if (this.discount > this.subtotal) this.invalidate('discount', 'Discount cannot be more than the subtotal');
  this.tax = round(((this.subtotal - this.discount) * this.taxRate) / 100);
  this.total = round(this.subtotal - this.discount + this.tax);

  if (this.status === 'Paid') {
    if (!this.paidAt) this.paidAt = new Date();
    if (!this.paymentMethod) this.paymentMethod = 'Cash';
  } else {
    this.paidAt = undefined;
  }
});

billSchema.index({ patient: 1 });

module.exports = mongoose.model('Bill', billSchema);
