import { useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { printArea } from '../../lib/print';
import { amountInWords, fmtDate, fmtDateTime, fmtTime, money } from '../../lib/format';
import DocSheet, { DocBox } from '../../components/DocSheet.jsx';
import Icon from '../../components/Icon.jsx';
import { ErrorNote, Modal, useFeedback } from '../../components/ui.jsx';

export const METHODS = [
  ['Cash', 'wallet'],
  ['UPI', 'phone'],
  ['Card', 'receipt'],
  ['Insurance', 'shield'],
];
const QUICK_ITEMS = [['Consultation', 500], ['ECG', 300], ['Blood test (CBC)', 350], ['X-ray', 600], ['Dressing', 150], ['Injection', 100], ['Nebulisation', 200]];

const calc = (items, discount, taxRate) => {
  const subtotal = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const tax = Math.round(((subtotal - (Number(discount) || 0)) * (Number(taxRate) || 0)) ) / 100;
  return { subtotal, tax, total: subtotal - (Number(discount) || 0) + tax };
};

/* ------------------------------------------------------------------ */
/* Create / edit invoice                                               */
/* ------------------------------------------------------------------ */
// props: bill (edit) or preset { appointment (populated) }, onClose, onSaved(bill)
export function BillForm({ bill, preset = {}, onClose, onSaved }) {
  const patients = useFetch(bill || preset.appointment ? null : '/patients', []);
  const pa = preset.appointment;
  const [patient, setPatient] = useState(bill?.patient?._id || pa?.patient?._id || '');
  const appts = useFetch(patient ? `/appointments?patient=${patient}&status=Completed` : null, []);
  const [appointment, setAppointment] = useState(bill?.appointment?._id || pa?._id || '');
  const [items, setItems] = useState(
    bill?.items?.length
      ? bill.items
      : pa
        ? [{ description: `Consultation - ${pa.doctor?.name}`, amount: pa.doctor?.fee || 0 }]
        : [{ description: 'Consultation', amount: '' }]
  );
  const [discount, setDiscount] = useState(bill?.discount ?? 0);
  const [taxRate, setTaxRate] = useState(bill?.taxRate ?? 0);
  const [status, setStatus] = useState(bill?.status || 'Pending');
  const [method, setMethod] = useState(bill?.paymentMethod || 'Cash');
  const [notes, setNotes] = useState(bill?.notes || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const t = calc(items, discount, taxRate);
  const setItem = (i, k, v) => setItems((x) => x.map((it, j) => (j === i ? { ...it, [k]: v } : it)));

  const pickAppointment = (id) => {
    setAppointment(id);
    const a = appts.data.find((x) => x._id === id);
    if (a && !bill) setItems([{ description: `Consultation - ${a.doctor?.name}`, amount: a.doctor?.fee || 0 }]);
  };

  const submit = async (e) => {
    e.preventDefault();
    const clean = items.filter((i) => i.description.trim() || i.amount !== '');
    if (!patient) return setError('Please choose a patient');
    if (!clean.length) return setError('Add at least one bill item');
    if (clean.some((i) => !i.description.trim() || i.amount === '' || Number(i.amount) < 0)) return setError('Every item needs a description and a valid amount');
    if (Number(discount) > t.subtotal) return setError('Discount cannot be more than the subtotal');
    try {
      setBusy(true);
      setError('');
      const body = {
        patient,
        appointment: appointment || null,
        items: clean.map((i) => ({ description: i.description.trim(), amount: Number(i.amount) })),
        discount: Number(discount) || 0,
        taxRate: Number(taxRate) || 0,
        status,
        paymentMethod: status === 'Paid' ? method : null,
        notes,
      };
      const saved = await api(bill ? `/bills/${bill._id}` : '/bills', { method: bill ? 'PUT' : 'POST', body });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const patientName = bill?.patient?.name || pa?.patient?.name;
  return (
    <Modal title={bill ? `Edit invoice ${bill.invoiceNo}` : 'New invoice'} subtitle="Totals are calculated automatically" onClose={onClose} size="lg">
      <form onSubmit={submit} noValidate>
        <ErrorNote>{error || patients.error}</ErrorNote>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="b-patient">
              Patient <span className="req">*</span>
            </label>
            {patientName ? (
              <input id="b-patient" value={patientName} disabled />
            ) : (
              <select id="b-patient" value={patient} onChange={(e) => { setPatient(e.target.value); setAppointment(''); }}>
                <option value="">Select patient</option>
                {patients.data.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}, {p.code}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="field">
            <label htmlFor="b-appt">Linked visit</label>
            {pa ? (
              <input id="b-appt" value={`${fmtDate(pa.date)} ${fmtTime(pa.time)} - ${pa.doctor?.name}`} disabled />
            ) : (
              <select id="b-appt" value={appointment} onChange={(e) => pickAppointment(e.target.value)} disabled={!patient}>
                <option value="">No visit (pharmacy / lab only)</option>
                {appts.data.map((a) => (
                  <option key={a._id} value={a._id}>
                    {fmtDate(a.date)} {fmtTime(a.time)} - {a.doctor?.name}
                  </option>
                ))}
                {bill?.appointment && !appts.data.some((a) => a._id === bill.appointment._id) && (
                  <option value={bill.appointment._id}>
                    {fmtDate(bill.appointment.date)} - {bill.appointment.doctor?.name}
                  </option>
                )}
              </select>
            )}
          </div>
        </div>

        <div className="consult-section">
          <h3>
            <Icon name="list" size={17} /> Items
          </h3>
          <div className="item-rows">
            {items.map((it, i) => (
              <div className="item-row" key={i}>
                <input aria-label="Description" placeholder="Description" value={it.description} onChange={(e) => setItem(i, 'description', e.target.value)} />
                <input aria-label="Amount" type="number" min="0" placeholder="Amount (₹)" value={it.amount} onChange={(e) => setItem(i, 'amount', e.target.value)} />
                <button type="button" className="icon-btn danger" aria-label="Remove item" onClick={() => setItems((x) => (x.length === 1 ? [{ description: '', amount: '' }] : x.filter((_, j) => j !== i)))}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))}
          </div>
          <div className="row wrap" style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setItems((x) => [...x, { description: '', amount: '' }])}>
              <Icon name="plus" size={15} /> Add item
            </button>
            <div className="suggest" style={{ marginTop: 0 }}>
              {QUICK_ITEMS.map(([d, a]) => (
                <button type="button" key={d} onClick={() => setItems((x) => [...x.filter((i) => i.description || i.amount !== ''), { description: d, amount: a }])}>
                  + {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="consult-section grid-2" style={{ alignItems: 'start' }}>
          <div className="stack" style={{ gap: 14 }}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="b-disc">Discount (₹)</label>
                <input id="b-disc" type="number" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="b-tax">Tax (%)</label>
                <input id="b-tax" type="number" min="0" max="100" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <span className="label">Payment status</span>
              <div className="chip-select">
                {['Pending', 'Paid'].map((s) => (
                  <button type="button" key={s} className={status === s ? 'on' : ''} aria-pressed={status === s} onClick={() => setStatus(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
            {status === 'Paid' && (
              <div className="field">
                <span className="label">Payment method</span>
                <div className="chip-select">
                  {METHODS.map(([m]) => (
                    <button type="button" key={m} className={method === m ? 'on' : ''} aria-pressed={method === m} onClick={() => setMethod(m)}>
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="field">
              <label htmlFor="b-notes">Notes</label>
              <input id="b-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
            </div>
          </div>
          <div className="totals">
            <div>
              <span className="muted">Subtotal</span>
              <span>{money(t.subtotal)}</span>
            </div>
            <div>
              <span className="muted">Discount</span>
              <span>- {money(discount)}</span>
            </div>
            <div>
              <span className="muted">Tax ({Number(taxRate) || 0}%)</span>
              <span>{money(t.tax)}</span>
            </div>
            <div className="grand">
              <span>Total</span>
              <span>{money(t.total)}</span>
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <Icon name="check" size={17} /> {busy ? 'Saving...' : bill ? 'Save invoice' : 'Create invoice'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Collect payment                                                     */
/* ------------------------------------------------------------------ */
export function PayModal({ bill, onClose, onSaved }) {
  const { toast } = useFeedback();
  const [method, setMethod] = useState('UPI');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pay = async () => {
    try {
      setBusy(true);
      const saved = await api(`/bills/${bill._id}`, { method: 'PUT', body: { status: 'Paid', paymentMethod: method } });
      toast(`Payment of ${money(bill.total)} recorded`);
      onSaved(saved);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Record payment" subtitle={`${bill.invoiceNo}, ${bill.patient?.name}`} onClose={onClose} size="sm">
      <ErrorNote>{error}</ErrorNote>
      <div className="totals" style={{ width: '100%', marginBottom: 18 }}>
        <div className="grand" style={{ borderTop: 0, paddingTop: 0 }}>
          <span>Amount due</span>
          <span>{money(bill.total)}</span>
        </div>
      </div>
      <span className="label">Payment method</span>
      <div className="pay-methods" style={{ marginTop: 8 }}>
        {METHODS.map(([m, icon]) => (
          <button key={m} type="button" className={method === m ? 'on' : ''} aria-pressed={method === m} onClick={() => setMethod(m)}>
            <Icon name={icon} size={20} />
            {m}
          </button>
        ))}
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-primary" onClick={pay} disabled={busy}>
          <Icon name="checkCircle" size={17} /> {busy ? 'Saving...' : 'Mark as paid'}
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Printable invoice                                                   */
/* ------------------------------------------------------------------ */
export function Invoice({ bill }) {
  const p = bill.patient || {};
  const a = bill.appointment;
  const paid = bill.status === 'Paid';
  const cancelled = bill.status === 'Cancelled';
  return (
    <DocSheet
      title="Invoice"
      meta={[
        ['Invoice no.', bill.invoiceNo],
        ['Date', fmtDate(bill.createdAt)],
        ['Status', paid ? 'Paid' : cancelled ? 'Cancelled' : 'Payment due'],
      ]}
      note="Please keep this invoice for your records and insurance claims. This is a computer-generated invoice and does not need a signature."
    >
      <div className="doc-cols">
        <DocBox
          title="Billed to"
          rows={[
            ['Patient', <strong key="n">{p.name}</strong>],
            ['Patient ID', p.code],
            ['Age, sex', p.age ? `${p.age} years${p.gender ? `, ${p.gender}` : ''}` : p.gender],
            ['Mobile', p.phone],
            ['Address', p.address],
          ]}
        />
        <DocBox
          title="Visit"
          rows={
            a
              ? [
                  ['Doctor', <strong key="d">{a.doctor?.name}</strong>],
                  ['Department', a.doctor?.specialization?.name],
                  ['Date', `${fmtDate(a.date)}, ${fmtTime(a.time)}`],
                  ['Visit type', a.type],
                ]
              : [['Visit', 'Not linked to an appointment']]
          }
        />
      </div>

      <table className="doc-table">
        <thead>
          <tr>
            <th style={{ width: '10mm' }}>No.</th>
            <th>Description</th>
            <th className="right" style={{ width: '38mm' }}>
              Amount (₹)
            </th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((it, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{it.description}</td>
              <td className="right num">{plain(it.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="doc-sum">
        <div className="doc-words">
          <span>Amount in words</span>
          <strong>{amountInWords(bill.total)}</strong>
          {paid && (
            <p>
              Received by {bill.paymentMethod} on {fmtDateTime(bill.paidAt)}.
            </p>
          )}
          {!paid && !cancelled && <p>Payable at the billing counter.</p>}
          {bill.notes && (
            <p>
              <b>Note:</b> {bill.notes}
            </p>
          )}
        </div>
        <table className="doc-totals">
          <tbody>
            <tr>
              <th>Subtotal</th>
              <td className="num">{money(bill.subtotal)}</td>
            </tr>
            {bill.discount > 0 && (
              <tr>
                <th>Discount</th>
                <td className="num">- {money(bill.discount)}</td>
              </tr>
            )}
            {bill.taxRate > 0 && (
              <tr>
                <th>Tax at {bill.taxRate}%</th>
                <td className="num">{money(bill.tax)}</td>
              </tr>
            )}
            <tr className="grand">
              <th>Total</th>
              <td className="num">{money(bill.total)}</td>
            </tr>
            <tr>
              <th>{paid ? 'Paid' : 'Balance due'}</th>
              <td className="num">{money(cancelled ? 0 : bill.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="doc-sign">
        <span className={`stamp ${paid ? 'paid' : cancelled ? 'void' : 'pending'}`}>{paid ? 'Paid' : cancelled ? 'Cancelled' : 'Due'}</span>
        <div>
          <i />
          <span>Billing department</span>
        </div>
      </div>
    </DocSheet>
  );
}

// amount without the ₹ sign, for the items column whose heading already says ₹
const plain = (n) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// props: bill, onClose, onPay() optional (shows "Record payment" for pending bills)
export function InvoiceModal({ bill, onClose, onPay }) {
  return (
    <Modal
      title={`Invoice ${bill.invoiceNo}`}
      subtitle="A4 page. Use Print, then choose Save as PDF to download it."
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          {onPay && bill.status === 'Pending' && (
            <button className="btn btn-soft" onClick={onPay}>
              <Icon name="wallet" size={17} /> Record payment
            </button>
          )}
          <button className="btn btn-primary" onClick={() => printArea(`${bill.invoiceNo} ${bill.patient?.name || ''}`.trim())}>
            <Icon name="printer" size={17} /> Print or save PDF
          </button>
        </>
      }
    >
      <Invoice bill={bill} />
    </Modal>
  );
}
