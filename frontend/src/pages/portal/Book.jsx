import { useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { fmtDate, fmtTime, money } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import SlotPicker from '../../components/SlotPicker.jsx';
import { Avatar, ErrorNote, PageHeader, Skeleton } from '../../components/ui.jsx';


const readDraft = () => {
  try {
    return JSON.parse(sessionStorage.getItem('draft') || '{}');
  } catch {
    return {};
  }
};

// Step-by-step booking: department -> doctor -> date & time -> confirm
export default function Book() {
  const specs = useFetch('/public/specializations', []);
  const doctors = useFetch('/public/doctors', []);
  const [draft] = useState(readDraft);
  const [form, setForm] = useState({
    specialization: draft.specialization || '',
    doctor: draft.doctor || '',
    date: draft.date || '',
    time: '',
    type: 'Consultation',
    reason: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState(null);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const doctor = doctors.data.find((d) => d._id === form.doctor);
  const dept = specs.data.find((s) => s._id === (form.specialization || doctor?.specialization?._id));
  const list = doctors.data.filter((d) => !form.specialization || d.specialization?._id === form.specialization);
  const step = !doctor ? (form.specialization ? 2 : 1) : !form.time ? 3 : 4;

  const confirm = async () => {
    if (!doctor || !form.date || !form.time) return setError('Please choose a doctor, date and time slot');
    try {
      setBusy(true);
      setError('');
      const appt = await api('/portal/appointments', {
        method: 'POST',
        body: { doctor: form.doctor, date: form.date, time: form.time, reason: form.reason, type: form.type },
      });
      sessionStorage.removeItem('draft');
      setBooked(appt);
    } catch (e) {
      setError(e.message);
      set({ time: '' }); // the slot may have just been taken - let them pick again
    } finally {
      setBusy(false);
    }
  };

  if (booked)
    return (
      <div className="card" style={{ maxWidth: 560, margin: '20px auto', textAlign: 'center' }}>
        <div className="card-body" style={{ padding: 36 }}>
          <div style={{ color: 'var(--green)', display: 'grid', placeItems: 'center', marginBottom: 12 }}>
            <Icon name="checkCircle" size={32} />
          </div>
          <h1>Appointment confirmed</h1>
          <p className="muted" style={{ marginTop: 6 }}>
            Please arrive 10 minutes early with any previous reports.
          </p>
          <div className="totals" style={{ width: '100%', margin: '22px 0', textAlign: 'left' }}>
            <div>
              <span className="muted">Doctor</span>
              <strong>{booked.doctor?.name}</strong>
            </div>
            <div>
              <span className="muted">Department</span>
              <span>{booked.doctor?.specialization?.name}</span>
            </div>
            <div>
              <span className="muted">Date</span>
              <span>{fmtDate(booked.date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
            </div>
            <div>
              <span className="muted">Time</span>
              <strong>{fmtTime(booked.time)}</strong>
            </div>
            <div className="grand">
              <span>Consultation fee</span>
              <span>{money(booked.doctor?.fee)}</span>
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <a className="btn btn-ghost" href="#/home">
              Back to overview
            </a>
            <a className="btn btn-primary" href="#/appointments">
              My appointments
            </a>
          </div>
        </div>
      </div>
    );

  const STEPS = ['Department', 'Doctor', 'Date & time', 'Confirm'];
  return (
    <>
      <PageHeader title="Book an appointment" subtitle="Live availability - pick any free slot in the next two weeks" />
      <div className="wizard-steps">
        {STEPS.map((s, i) => (
          <div key={s} className={`wizard-step ${i + 1 < step ? 'done' : ''} ${i + 1 === step ? 'current' : ''}`}>
            <span>{i + 1 < step ? <Icon name="check" size={13} strokeWidth={3} /> : i + 1}</span>
            {s}
          </div>
        ))}
      </div>
      <ErrorNote>{error || specs.error || doctors.error}</ErrorNote>

      <div className="grid-main">
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2>1. Choose a department</h2>
              {form.specialization && (
                <button className="link-btn small" onClick={() => set({ specialization: '', doctor: '', date: '', time: '' })}>
                  Show all
                </button>
              )}
            </div>
            <div className="card-body">
              {specs.loading ? (
                <Skeleton rows={3} />
              ) : (
                <div className="chip-select">
                  {specs.data.map((s) => (
                    <button
                      type="button"
                      key={s._id}
                      className={form.specialization === s._id ? 'on' : ''}
                      aria-pressed={form.specialization === s._id}
                      onClick={() => set({ specialization: s._id, doctor: doctor?.specialization?._id === s._id ? form.doctor : '', time: '' })}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>2. Choose your doctor</h2>
              <span className="small muted">{list.length} available</span>
            </div>
            <div className="card-body">
              <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
                {list.map((d) => (
                  <button
                    key={d._id}
                    type="button"
                    className={`card pick-card ${form.doctor === d._id ? 'on' : ''}`}
                    aria-pressed={form.doctor === d._id}
                    onClick={() => set({ doctor: d._id, specialization: d.specialization?._id, time: '' })}
                  >
                    <Avatar name={d.name} size="md" />
                    <div>
                      <strong>{d.name}</strong>
                      <span className="cell-sub">{d.specialization?.name}, {d.experience} yrs</span>
                      <span className="small" style={{ fontWeight: 650 }}>
                        {money(d.fee)}<span className="faint">, {d.availableDays?.join(', ')}</span>
                      </span>
                    </div>
                    {form.doctor === d._id && <Icon name="checkCircle" size={20} className="faint" />}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>3. Pick a date & time</h2>
            </div>
            <div className="card-body">
              <SlotPicker doctor={doctor} date={form.date} time={form.time} onDate={(date) => set({ date })} onTime={(time) => set({ time })} />
            </div>
          </div>
        </div>

        <div className="card summary-card">
          <div className="card-head">
            <h2>Booking summary</h2>
          </div>
          <div className="card-body">
            {doctor && (
              <div className="row" style={{ marginBottom: 14 }}>
                <Avatar name={doctor.name} size="lg" />
                <div>
                  <strong>{doctor.name}</strong>
                  <div className="cell-sub">{doctor.qualification}</div>
                </div>
              </div>
            )}
            <div className="summary-line">
              <span>Department</span>
              <strong>{dept?.name || '-'}</strong>
            </div>
            <div className="summary-line">
              <span>Date</span>
              <strong>{form.date ? fmtDate(form.date, { weekday: 'short', day: 'numeric', month: 'short' }) : '-'}</strong>
            </div>
            <div className="summary-line">
              <span>Time</span>
              <strong>{form.time ? fmtTime(form.time) : '-'}</strong>
            </div>
            <div className="summary-line">
              <span>Consultation fee</span>
              <strong>{doctor ? money(doctor.fee) : '-'}</strong>
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="bk-type">Visit type</label>
              <select id="bk-type" value={form.type} onChange={(e) => set({ type: e.target.value })}>
                <option>Consultation</option>
                <option>Follow-up</option>
                <option>Check-up</option>
              </select>
            </div>
            <div className="field" style={{ marginTop: 12 }}>
              <label htmlFor="bk-reason">Reason for visit</label>
              <textarea id="bk-reason" rows={2} value={form.reason} placeholder="Describe your symptoms (optional)" onChange={(e) => set({ reason: e.target.value })} />
            </div>
            <button className="btn btn-primary btn-lg btn-block" style={{ marginTop: 16 }} disabled={busy || step < 4} onClick={confirm}>
              <Icon name="check" size={18} /> {busy ? 'Booking...' : 'Confirm appointment'}
            </button>
            <p className="small faint" style={{ marginTop: 10, textAlign: 'center' }}>
              Pay at the hospital after your visit.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
