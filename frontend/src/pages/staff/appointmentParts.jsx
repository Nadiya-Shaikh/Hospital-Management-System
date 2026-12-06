import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { printArea } from '../../lib/print';
import { addDays, fmtDate, fmtDay, fmtTime, matches, money, todayStr, weekday } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import SlotPicker from '../../components/SlotPicker.jsx';
import { Avatar, Badge, ErrorNote, FormModal, Modal, Spinner, useFeedback } from '../../components/ui.jsx';
import { PATIENT_FIELDS } from './patientFields.js';
import DocSheet, { DocBox } from '../../components/DocSheet.jsx';

export const TYPES = ['Consultation', 'Follow-up', 'Check-up', 'Emergency'];
export const STATUSES = ['Scheduled', 'Checked-in', 'Completed', 'Cancelled', 'No-show'];

// same slots as the server (09:00 - 16:30, lunch closed)
export const SLOTS = [];
for (let m = 9 * 60; m < 17 * 60; m += 30) {
  if (m >= 13 * 60 && m < 14 * 60) continue;
  SLOTS.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
}

const canConsult = (user) => ['doctor', 'admin'].includes(user.role);

/* ------------------------------------------------------------------ */
/* New / edit appointment                                              */
/* ------------------------------------------------------------------ */
const REASONS = ['Fever', 'Cough & cold', 'Headache', 'Body pain', 'Stomach ache', 'Routine check-up', 'Review reports', 'BP / sugar review'];
const TYPE_ICON = { Consultation: 'stethoscope', 'Follow-up': 'refresh', 'Check-up': 'clipboard', Emergency: 'siren' };
const OPEN = ['Scheduled', 'Checked-in'];

// first date from today (within a week) the doctor consults on
const nextWorkingDay = (doc) => {
  for (let i = 0; i < 7; i++) {
    const d = addDays(todayStr(), i);
    if (!doc.availableDays?.length || doc.availableDays.includes(weekday(d))) return d;
  }
  return null;
};

// one numbered block of the booking form
function Step({ n, title, done, children, aside }) {
  return (
    <section className="book-step">
      <div className="book-step-head">
        <span className={`step-num ${done ? 'done' : ''}`}>{done ? <Icon name="check" size={14} /> : n}</span>
        <h3>{title}</h3>
        <div className="grow" />
        {aside}
      </div>
      {children}
    </section>
  );
}

// Search box + keyboard-friendly results list. props: patients, onPick(patient), onRegister(query)
function PatientSearch({ patients, loading, onPick, onRegister }) {
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const list = patients.filter((p) => matches(p, q, ['name', 'code', 'phone'])).slice(0, 6);

  const onKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHi((h) => Math.min(h + 1, list.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHi((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault(); // don't submit the booking form
      if (list[hi]) onPick(list[hi]);
    }
  };

  return (
    <div className="stack" style={{ gap: 10 }}>
      <label className="search">
        <Icon name="search" size={16} />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setHi(0);
          }}
          onKeyDown={onKey}
          placeholder="Search by name, patient ID or mobile..."
          aria-label="Search patients"
          role="combobox"
          aria-expanded="true"
          aria-controls="patient-results"
        />
      </label>
      {loading && !patients.length ? (
        <Spinner label="Loading patients" />
      ) : (
        <div className="pick-list" id="patient-results" role="listbox" aria-label="Patients">
          {list.map((p, i) => (
            <button type="button" key={p._id} role="option" aria-selected={i === hi} className={`pick-row ${i === hi ? 'hi' : ''}`} onMouseEnter={() => setHi(i)} onClick={() => onPick(p)}>
              <Avatar name={p.name} size="sm" />
              <div className="grow">
                <strong>{p.name}</strong>
                <span className="cell-sub">
                  {p.code}, {p.age} y, {p.gender}, {p.phone}
                </span>
              </div>
              {p.allergies && <span className="tag tag-danger">Allergy</span>}
              <Icon name="chevronRight" size={16} className="faint" />
            </button>
          ))}
          {list.length === 0 && <p className="muted small" style={{ padding: '10px 12px' }}>No patient matches "{q}".</p>}
        </div>
      )}
      <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => onRegister(q)}>
        <Icon name="userPlus" size={16} /> Register a new patient
      </button>
    </div>
  );
}

// props: appt (edit) or preset { patient, doctor, date, time }, user, onClose, onSaved(appt)
export function AppointmentForm({ appt, preset = {}, user, onClose, onSaved }) {
  const patients = useFetch('/patients', []);
  const doctors = useFetch('/doctors', []);
  const { toast } = useFeedback();
  const isDoctor = user.role === 'doctor';
  const [form, setForm] = useState({
    patient: appt?.patient?._id || preset.patient || '',
    doctor: appt?.doctor?._id || preset.doctor || (isDoctor ? user.doctor : ''),
    date: appt?.date || preset.date || '',
    time: appt?.time || preset.time || '',
    type: appt?.type || 'Consultation',
    reason: appt?.reason || '',
    status: appt?.status || 'Scheduled',
  });
  const [dept, setDept] = useState('');
  const [registering, setRegistering] = useState(null); // initial values for the new-patient form
  const [history, setHistory] = useState([]); // the chosen patient's other appointments
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const doctor = doctors.data.find((d) => d._id === form.doctor);
  const patient = patients.data.find((p) => p._id === form.patient) || (appt?.patient?._id === form.patient ? appt.patient : null);
  const keep = useMemo(() => (appt ? { date: appt.date, time: appt.time } : undefined), [appt]);

  const bookable = doctors.data.filter((d) => d.active || d._id === form.doctor);
  const depts = [...new Map(bookable.map((d) => [d.specialization?._id, d.specialization])).values()].filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  const shownDoctors = bookable.filter((d) => !dept || d.specialization?._id === dept);

  // load the patient's other visits: warns about clashes and offers a quick follow-up
  useEffect(() => {
    if (!form.patient) return setHistory([]);
    let ignore = false;
    api(`/appointments?patient=${form.patient}`)
      .then((list) => !ignore && setHistory(list.filter((a) => a._id !== appt?._id)))
      .catch(() => !ignore && setHistory([]));
    return () => {
      ignore = true;
    };
  }, [form.patient, appt?._id]);

  const today = todayStr();
  const upcoming = history.filter((a) => OPEN.includes(a.status) && a.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const lastVisit = history.filter((a) => a.status === 'Completed').sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))[0];
  const sameDay = form.date ? upcoming.filter((a) => a.date === form.date) : [];
  const clash = sameDay.find((a) => a.time === form.time);

  const pickDoctor = (id) => setForm((f) => ({ ...f, doctor: id, time: '', date: f.date && f.doctor === id ? f.date : '' }));
  const followUp = () => {
    const doc = doctors.data.find((d) => d._id === lastVisit.doctor?._id);
    setForm((f) => ({ ...f, type: 'Follow-up', reason: f.reason || `Follow-up: ${lastVisit.diagnosis || lastVisit.reason || 'previous visit'}`, ...(doc?.active && !isDoctor ? { doctor: doc._id, date: '', time: '' } : {}) }));
  };

  const registerPatient = async (values) => {
    const p = await api('/patients', { method: 'POST', body: values });
    patients.setData((list) => [p, ...list]);
    set('patient', p._id);
    setRegistering(null);
    toast(`${p.name} registered as ${p.code}`);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.patient) return setError('Please choose a patient');
    if (!form.doctor) return setError('Please choose a doctor');
    if (!form.date || !form.time) return setError('Please pick a date and a time slot');
    if (clash) return setError(`${patient?.name} already has an appointment at ${fmtTime(form.time)} on this day`);
    try {
      setBusy(true);
      setError('');
      const saved = await api(appt ? `/appointments/${appt._id}` : '/appointments', { method: appt ? 'PUT' : 'POST', body: form });
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const steps = [!!patient, !!doctor, !!(form.date && form.time)];
  const ready = steps.every(Boolean) && !clash;

  return (
    <Modal title={appt ? 'Edit appointment' : 'New appointment'} subtitle={appt ? `${appt.patient?.name}, ${appt.patient?.code}` : 'Choose the patient, the doctor and a free time'} onClose={onClose} size="xl">
      <form onSubmit={submit} noValidate className="book-layout">
        <div className="book-main">
          <ErrorNote>{patients.error || doctors.error}</ErrorNote>

          {/* 1. Patient */}
          <Step
            n={1}
            title="Patient"
            done={steps[0]}
            aside={
              patient && !appt ? (
                <button type="button" className="link-btn small" onClick={() => set('patient', '')}>
                  Change
                </button>
              ) : null
            }
          >
            {patient ? (
              <div className="stack" style={{ gap: 10 }}>
                <div className="picked">
                  <Avatar name={patient.name} />
                  <div className="grow">
                    <strong>{patient.name}</strong>
                    <span className="cell-sub">
                      {patient.code}, {patient.age} y, {patient.gender}, {patient.phone}
                    </span>
                  </div>
                  {patient.bloodGroup && <span className="tag">{patient.bloodGroup}</span>}
                  {patient.allergies && <span className="tag tag-danger">Allergy: {patient.allergies}</span>}
                </div>
                {upcoming.length > 0 && (
                  <div className={`notice ${sameDay.length ? 'notice-warn' : 'notice-info'}`} style={{ marginBottom: 0 }}>
                    <Icon name={sameDay.length ? 'alert' : 'info'} />
                    <span>
                      {sameDay.length
                        ? `Already booked on this day: ${sameDay.map((a) => `${fmtTime(a.time)} with ${a.doctor?.name}`).join(', ')}.`
                        : `Next visit: ${fmtDay(upcoming[0].date)}, ${fmtTime(upcoming[0].time)} with ${upcoming[0].doctor?.name}${upcoming.length > 1 ? ` (+${upcoming.length - 1} more)` : ''}.`}
                    </span>
                  </div>
                )}
                {lastVisit && !appt && (
                  <div className="last-visit">
                    <Icon name="clipboard" size={16} className="faint" />
                    <span className="grow small">
                      Last visit <b>{fmtDate(lastVisit.date)}</b> with {lastVisit.doctor?.name}
                      {lastVisit.diagnosis && <>, {lastVisit.diagnosis}</>}
                    </span>
                    {form.type !== 'Follow-up' && (
                      <button type="button" className="btn btn-soft btn-sm" onClick={followUp}>
                        Book follow-up
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <PatientSearch
                patients={patients.data}
                loading={patients.loading}
                onPick={(p) => set('patient', p._id)}
                onRegister={(q) => setRegistering(/^\d+$/.test(q) ? { phone: q } : q && !/^PT-/i.test(q) ? { name: q } : {})}
              />
            )}
          </Step>

          {/* 2. Doctor */}
          <Step n={2} title="Doctor" done={steps[1]}>
            {isDoctor ? (
              doctor && <DoctorCard d={doctor} on />
            ) : doctors.loading && !doctors.data.length ? (
              <Spinner label="Loading doctors" />
            ) : (
              <div className="stack" style={{ gap: 12 }}>
                <div className="chip-select" role="group" aria-label="Filter by department">
                  <button type="button" className={!dept ? 'on' : ''} onClick={() => setDept('')}>
                    All
                  </button>
                  {depts.map((s) => (
                    <button type="button" key={s._id} className={dept === s._id ? 'on' : ''} onClick={() => setDept(s._id)}>
                      {s.name}
                    </button>
                  ))}
                </div>
                <div className="doc-pick-grid">
                  {shownDoctors.map((d) => (
                    <DoctorCard key={d._id} d={d} on={form.doctor === d._id} onClick={() => pickDoctor(d._id)} />
                  ))}
                </div>
              </div>
            )}
          </Step>

          {/* 3. Date & time */}
          <Step n={3} title="Date & time" done={steps[2]}>
            <SlotPicker doctor={doctor} date={form.date} time={form.time} keep={keep} onDate={(d) => set('date', d)} onTime={(t) => set('time', t)} />
          </Step>

          {/* 4. Visit details */}
          <Step n={4} title="Visit details" done={!!form.reason}>
            <div className="stack" style={{ gap: 14 }}>
              <div className="field">
                <span className="label">Visit type</span>
                <div className="type-pick" role="radiogroup" aria-label="Visit type">
                  {TYPES.map((t) => (
                    <button type="button" key={t} role="radio" aria-checked={form.type === t} className={`type-opt ${form.type === t ? 'on' : ''} ${t === 'Emergency' ? 'urgent' : ''}`} onClick={() => set('type', t)}>
                      <Icon name={TYPE_ICON[t]} size={18} />
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label htmlFor="ap-reason">Reason / symptoms</label>
                <input id="ap-reason" value={form.reason} onChange={(e) => set('reason', e.target.value)} placeholder="What brings the patient in?" maxLength={200} />
                <div className="chip-select" style={{ marginTop: 4 }}>
                  {REASONS.map((r) => (
                    <button type="button" key={r} className={form.reason === r ? 'on' : ''} onClick={() => set('reason', form.reason === r ? '' : r)}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              {appt && (
                <div className="field" style={{ maxWidth: 260 }}>
                  <label htmlFor="ap-status">Status</label>
                  <select id="ap-status" value={form.status} onChange={(e) => set('status', e.target.value)}>
                    {STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </Step>
        </div>

        {/* live summary */}
        <aside className="book-aside">
          <div className="book-summary">
            <h3>Booking summary</h3>
            <div className="summary-line">
              <span>Patient</span>
              <strong>{patient ? patient.name : <em className="faint">Not chosen</em>}</strong>
            </div>
            <div className="summary-line">
              <span>Doctor</span>
              <strong>{doctor ? doctor.name : <em className="faint">Not chosen</em>}</strong>
            </div>
            {doctor && (
              <div className="summary-line">
                <span>Department</span>
                <strong>{doctor.specialization?.name}</strong>
              </div>
            )}
            <div className="summary-line">
              <span>When</span>
              <strong>{form.date ? `${fmtDay(form.date)}${form.time ? `, ${fmtTime(form.time)}` : ''}` : <em className="faint">Not chosen</em>}</strong>
            </div>
            <div className="summary-line">
              <span>Visit</span>
              <strong>{form.type}</strong>
            </div>
            <div className="summary-total">
              <span>Consultation fee</span>
              <strong>{doctor ? money(doctor.fee) : '-'}</strong>
            </div>
            <p className="field-help">Collected at billing after the visit.</p>
          </div>
          <ErrorNote>{error}</ErrorNote>
          <button type="submit" className="btn btn-primary btn-block" disabled={busy || !ready}>
            <Icon name="check" size={17} />
            {busy ? 'Saving...' : appt ? 'Save changes' : 'Book appointment'}
          </button>
          {!ready && (
            <p className="field-help" style={{ textAlign: 'center' }}>
              {clash ? 'Pick another time: the patient is busy then.' : `Complete step ${steps.indexOf(false) + 1} to continue.`}
            </p>
          )}
          <button type="button" className="btn btn-ghost btn-block" onClick={onClose}>
            Cancel
          </button>
        </aside>
      </form>

      {registering &&
        createPortal(
          <FormModal
            title="Register new patient"
            subtitle="A patient ID is generated automatically"
            fields={PATIENT_FIELDS}
            initial={registering}
            onSubmit={registerPatient}
            onClose={() => setRegistering(null)}
            submitText="Register & select"
          />,
          document.body
        )}
    </Modal>
  );
}

function DoctorCard({ d, on, onClick }) {
  const next = nextWorkingDay(d);
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag type={onClick ? 'button' : undefined} className={`doc-pick ${on ? 'on' : ''}`} aria-pressed={onClick ? on : undefined} onClick={onClick}>
      <Avatar name={d.name} size="sm" />
      <div className="grow">
        <strong>{d.name}</strong>
        <span className="cell-sub">{d.specialization?.name}</span>
        <span className="doc-pick-meta">
          {money(d.fee)}, {next === todayStr() ? <b className="ok">Available today</b> : next === addDays(todayStr(), 1) ? 'Available tomorrow' : next ? `Next: ${fmtDay(next)}` : 'Not available'}
        </span>
      </div>
      {on && <Icon name="checkCircle" size={18} className="doc-pick-check" />}
    </Tag>
  );
}

/* ------------------------------------------------------------------ */
/* Consultation: vitals, diagnosis, prescription                       */
/* ------------------------------------------------------------------ */
const COMMON_MEDS = ['Paracetamol 650 mg', 'Pantoprazole 40 mg', 'Cetirizine 10 mg', 'Amoxicillin 500 mg', 'Ibuprofen 400 mg', 'ORS sachet', 'Vitamin D3 60K'];
const FREQ = ['1-0-1', '1-1-1', '1-0-0', '0-0-1', '0-1-0', 'SOS'];
const emptyMed = { name: '', dosage: '', frequency: '1-0-1', duration: '5 days' };

// props: appt, onClose, onSaved(appt)
export function ConsultModal({ appt, onClose, onSaved }) {
  const { toast } = useFeedback();
  const [v, setV] = useState({ bp: '', pulse: '', temperature: '', weight: '', spo2: '', ...(appt.vitals || {}) });
  const [form, setForm] = useState({
    symptoms: appt.symptoms || appt.reason || '',
    diagnosis: appt.diagnosis || '',
    advice: appt.advice || '',
    followUp: appt.followUp || '',
  });
  const [meds, setMeds] = useState(appt.medicines?.length ? appt.medicines : [{ ...emptyMed }]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const p = appt.patient || {};

  const setMed = (i, k, val) => setMeds((m) => m.map((x, j) => (j === i ? { ...x, [k]: val } : x)));
  const addMed = (name = '') => {
    const [n, ...dose] = name.split(' ');
    const med = name ? { ...emptyMed, name: n, dosage: dose.join(' ') } : { ...emptyMed };
    setMeds((m) => (m.length === 1 && !m[0].name ? [med] : [...m, med]));
  };

  const save = async (complete) => {
    if (complete && !form.diagnosis.trim()) return setError('Please enter a diagnosis before completing the consultation');
    const vitals = {};
    for (const [k, val] of Object.entries(v)) {
      if (val === '' || val === null || val === undefined) continue;
      vitals[k] = k === 'bp' ? val : Number(val);
    }
    if (vitals.bp && !/^\d{2,3}\/\d{2,3}$/.test(vitals.bp)) return setError('Blood pressure should look like 120/80');
    try {
      setBusy(true);
      setError('');
      const saved = await api(`/appointments/${appt._id}`, {
        method: 'PUT',
        body: {
          vitals,
          ...form,
          medicines: meds.filter((m) => m.name.trim()),
          status: complete ? 'Completed' : appt.status === 'Scheduled' ? 'Checked-in' : appt.status,
        },
      });
      toast(complete ? 'Consultation completed' : 'Consultation notes saved');
      onSaved(saved);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const VITALS = [
    ['bp', 'Blood pressure', 'mmHg', '120/80', 'text'],
    ['pulse', 'Pulse', 'bpm', '72', 'number'],
    ['temperature', 'Temperature', '°F', '98.6', 'number'],
    ['weight', 'Weight', 'kg', '60', 'number'],
    ['spo2', 'SpO₂', '%', '98', 'number'],
  ];

  return (
    <Modal title="Consultation" subtitle={`${fmtDay(appt.date)}, ${fmtTime(appt.time)}, ${appt.type}`} onClose={onClose} size="xl">
      <ErrorNote>{error}</ErrorNote>
      <div className="consult-patient">
        <Avatar name={p.name} size="lg" />
        <div>
          <strong style={{ fontSize: 16 }}>{p.name}</strong>
          <span className="muted small">
            {p.code}, {p.age} yrs, {p.gender} {p.bloodGroup && `, ${p.bloodGroup}`}, {p.phone}
          </span>
        </div>
        {p.allergies && (
          <div className="alert-box">
            <Icon name="alert" />
            <div>
              <strong>Allergies</strong>
              {p.allergies}
            </div>
          </div>
        )}
        <a className="btn btn-ghost btn-sm" href={`#/patients/${p._id}`} onClick={onClose}>
          Full history
        </a>
      </div>

      <div className="consult-section" style={{ marginTop: 0 }}>
        <h3>
          <Icon name="activity" size={17} /> Vitals
        </h3>
        <div className="vitals-grid">
          {VITALS.map(([k, label, unit, ph, type]) => (
            <div className="field" key={k}>
              <label htmlFor={`v-${k}`}>
                {label} <span className="faint">({unit})</span>
              </label>
              <input id={`v-${k}`} type={type} placeholder={ph} value={v[k] ?? ''} step="any" onChange={(e) => setV({ ...v, [k]: e.target.value })} />
            </div>
          ))}
        </div>
      </div>

      <div className="consult-section form-grid">
        <div className="field">
          <label htmlFor="c-sym">Symptoms / complaints</label>
          <textarea id="c-sym" rows={3} value={form.symptoms} onChange={(e) => setForm({ ...form, symptoms: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="c-dx">
            Diagnosis <span className="req">*</span>
          </label>
          <textarea id="c-dx" rows={3} value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} />
        </div>
      </div>

      <div className="consult-section">
        <h3>
          <Icon name="pill" size={17} /> Prescription
        </h3>
        <div className="med-rows">
          <div className="med-row med-head">
            <span>Medicine</span>
            <span>Dosage</span>
            <span>Frequency</span>
            <span>Duration</span>
            <span />
          </div>
          {meds.map((m, i) => (
            <div className="med-row" key={i}>
              <input aria-label="Medicine name" placeholder="Medicine name" value={m.name} onChange={(e) => setMed(i, 'name', e.target.value)} />
              <input aria-label="Dosage" placeholder="500 mg" value={m.dosage || ''} onChange={(e) => setMed(i, 'dosage', e.target.value)} />
              <input aria-label="Frequency" list="freq-list" value={m.frequency || ''} onChange={(e) => setMed(i, 'frequency', e.target.value)} />
              <input aria-label="Duration" placeholder="5 days" value={m.duration || ''} onChange={(e) => setMed(i, 'duration', e.target.value)} />
              <button type="button" className="icon-btn danger" aria-label="Remove medicine" onClick={() => setMeds((x) => (x.length === 1 ? [{ ...emptyMed }] : x.filter((_, j) => j !== i)))}>
                <Icon name="trash" size={16} />
              </button>
            </div>
          ))}
          <datalist id="freq-list">
            {FREQ.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </div>
        <div className="row wrap" style={{ marginTop: 10 }}>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => addMed()}>
            <Icon name="plus" size={15} /> Add medicine
          </button>
          <div className="suggest" style={{ marginTop: 0 }}>
            {COMMON_MEDS.map((m) => (
              <button type="button" key={m} onClick={() => addMed(m)}>
                + {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="consult-section form-grid">
        <div className="field">
          <label htmlFor="c-adv">Advice / instructions</label>
          <textarea id="c-adv" rows={2} value={form.advice} onChange={(e) => setForm({ ...form, advice: e.target.value })} placeholder="Diet, rest, tests advised..." />
        </div>
        <div className="field">
          <label htmlFor="c-fu">Follow-up date</label>
          <input id="c-fu" type="date" min={todayStr()} value={form.followUp} onChange={(e) => setForm({ ...form, followUp: e.target.value })} />
          <div className="suggest">
            {[7, 14, 30].map((n) => (
              <button type="button" key={n} onClick={() => setForm({ ...form, followUp: addDays(todayStr(), n) })}>
                In {n} days
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-ghost" disabled={busy} onClick={() => save(false)}>
          Save draft
        </button>
        <button className="btn btn-primary" disabled={busy} onClick={() => save(true)}>
          <Icon name="checkCircle" size={17} /> Complete consultation
        </button>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Printable prescription                                              */
/* ------------------------------------------------------------------ */
// "1-0-1" -> "Morning and night" (doses: morning - afternoon - night)
const FREQ_WORDS = { SOS: 'Only when needed' };
const whenToTake = (f = '') => {
  if (FREQ_WORDS[f]) return FREQ_WORDS[f];
  const parts = f.split('-');
  if (parts.length !== 3) return '';
  const times = ['morning', 'afternoon', 'night'].filter((_, i) => Number(parts[i]) > 0);
  if (!times.length) return '';
  const text = times.length === 1 ? times[0] : `${times.slice(0, -1).join(', ')} and ${times[times.length - 1]}`;
  return text[0].toUpperCase() + text.slice(1);
};

export function Prescription({ appt }) {
  const p = appt.patient || {};
  const d = appt.doctor || {};
  const v = appt.vitals || {};
  const vitals = [
    ['Blood pressure', v.bp && `${v.bp} mmHg`],
    ['Pulse', v.pulse && `${v.pulse} bpm`],
    ['Temperature', v.temperature && `${v.temperature} °F`],
    ['Weight', v.weight && `${v.weight} kg`],
    ['SpO₂', v.spo2 && `${v.spo2}%`],
  ].filter(([, val]) => val);
  return (
    <DocSheet
      title="Prescription"
      meta={[
        ['Date', fmtDate(appt.date)],
        ['Time', fmtTime(appt.time)],
        ['Ref.', `RX-${String(appt._id || '').slice(-6).toUpperCase()}`],
      ]}
      note="Take medicines only as prescribed. Bring this prescription and any test reports to your next visit."
    >
      <div className="doc-cols">
        <DocBox
          title="Patient"
          rows={[
            ['Name', <strong key="n">{p.name}</strong>],
            ['Patient ID', p.code],
            ['Age, sex', p.age ? `${p.age} years${p.gender ? `, ${p.gender}` : ''}` : p.gender],
            ['Blood group', p.bloodGroup],
            ['Allergies', p.allergies && <strong key="a" className="doc-alert">{p.allergies}</strong>],
          ]}
        />
        <DocBox
          title="Consulting doctor"
          rows={[
            ['Doctor', <strong key="d">{d.name}</strong>],
            ['Qualification', d.qualification],
            ['Department', d.specialization?.name],
            ['Visit type', appt.type],
          ]}
        />
      </div>

      {vitals.length > 0 && (
        <table className="doc-vitals">
          <thead>
            <tr>
              {vitals.map(([k]) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {vitals.map(([k, val]) => (
                <td key={k}>{val}</td>
              ))}
            </tr>
          </tbody>
        </table>
      )}

      <div className="doc-cols doc-notes">
        <div>
          <h2>Complaints</h2>
          <p>{appt.symptoms || appt.reason || '-'}</p>
        </div>
        <div>
          <h2>Diagnosis</h2>
          <p>
            <strong>{appt.diagnosis || '-'}</strong>
          </p>
        </div>
      </div>

      <div className="doc-rx">
        <span className="rx-symbol" aria-label="Prescription">
          ℞
        </span>
        {appt.medicines?.length ? (
          <table className="doc-table">
            <thead>
              <tr>
                <th style={{ width: '10mm' }}>No.</th>
                <th>Medicine</th>
                <th>Dose</th>
                <th>When to take</th>
                <th>For</th>
              </tr>
            </thead>
            <tbody>
              {appt.medicines.map((m, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>
                    <strong>{m.name}</strong>
                  </td>
                  <td>{m.dosage}</td>
                  <td>
                    {m.frequency}
                    {whenToTake(m.frequency) && <span className="doc-sub">{whenToTake(m.frequency)}</span>}
                  </td>
                  <td>{m.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="doc-empty">No medicines prescribed.</p>
        )}
      </div>

      {(appt.advice || appt.followUp) && (
        <div className="doc-cols doc-notes">
          <div>
            <h2>Advice</h2>
            <p>{appt.advice || '-'}</p>
          </div>
          <div>
            <h2>Next visit</h2>
            <p>{appt.followUp ? <strong>{fmtDate(appt.followUp, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong> : 'Only if needed'}</p>
          </div>
        </div>
      )}

      <div className="doc-sign at-end">
        <span />
        <div>
          <i />
          <strong>{d.name}</strong>
          <span>{d.qualification}</span>
        </div>
      </div>
    </DocSheet>
  );
}

// props: appt, onClose
export function PrescriptionModal({ appt, onClose }) {
  return (
    <Modal
      title="Prescription"
      subtitle="A4 page. Use Print, then choose Save as PDF to download it."
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          <button className="btn btn-primary" onClick={() => printArea(`Prescription ${appt.patient?.name || ''} ${appt.date}`.trim())}>
            <Icon name="printer" size={17} /> Print or save PDF
          </button>
        </>
      }
    >
      <Prescription appt={appt} />
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Details modal with every action for one appointment                 */
/* ------------------------------------------------------------------ */
// props: appt, user, onClose, onChanged(), onAction(kind, appt)  kind: edit | consult | rx | bill
export function AppointmentDetails({ appt, user, onClose, onChanged, onAction }) {
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);
  const p = appt.patient || {};
  const d = appt.doctor || {};

  const setStatus = async (status, ask) => {
    if (ask && !(await confirm(ask))) return;
    try {
      setBusy(true);
      await api(`/appointments/${appt._id}`, { method: 'PUT', body: { status } });
      toast(`Marked as ${status.toLowerCase()}`);
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!(await confirm({ title: 'Delete appointment?', message: 'This permanently removes the appointment record.', confirmText: 'Delete', danger: true }))) return;
    try {
      await api(`/appointments/${appt._id}`, { method: 'DELETE' });
      toast('Appointment deleted');
      onChanged();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const active = ['Scheduled', 'Checked-in'].includes(appt.status);
  return (
    <Modal title="Appointment details" onClose={onClose} size="md">
      <div className="consult-patient">
        <Avatar name={p.name} size="lg" />
        <div>
          <strong style={{ fontSize: 16 }}>{p.name}</strong>
          <span className="muted small">
            {p.code}, {p.age} yrs, {p.gender}, {p.phone}
          </span>
        </div>
        <Badge>{appt.status}</Badge>
      </div>
      <div className="info-list">
        <div className="info-row">
          <Icon name="calendar" size={16} />
          <span className="muted">When</span>
          <strong>
            {fmtDate(appt.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} at {fmtTime(appt.time)}
          </strong>
        </div>
        <div className="info-row">
          <Icon name="stethoscope" size={16} />
          <span className="muted">Doctor</span>
          <strong>
            {d.name}, {d.specialization?.name}
          </strong>
        </div>
        <div className="info-row">
          <Icon name="clipboard" size={16} />
          <span className="muted">Visit type</span>
          <strong>{appt.type}</strong>
        </div>
        <div className="info-row">
          <Icon name="info" size={16} />
          <span className="muted">Reason</span>
          <strong>{appt.reason || '-'}</strong>
        </div>
        {appt.diagnosis && (
          <div className="info-row">
            <Icon name="activity" size={16} />
            <span className="muted">Diagnosis</span>
            <strong>{appt.diagnosis}</strong>
          </div>
        )}
        {p.allergies && (
          <div className="info-row">
            <Icon name="alert" size={16} />
            <span className="muted">Allergies</span>
            <strong style={{ color: 'var(--red)' }}>{p.allergies}</strong>
          </div>
        )}
      </div>

      <div className="modal-actions" style={{ justifyContent: 'flex-start' }}>
        {appt.status === 'Scheduled' && (
          <button className="btn btn-soft" disabled={busy} onClick={() => setStatus('Checked-in')}>
            <Icon name="login" size={16} /> Check in
          </button>
        )}
        {active && canConsult(user) && (
          <button className="btn btn-primary" onClick={() => onAction('consult', appt)}>
            <Icon name="stethoscope" size={16} /> {appt.diagnosis ? 'Continue consultation' : 'Start consultation'}
          </button>
        )}
        {appt.status === 'Completed' && (
          <button className="btn btn-soft" onClick={() => onAction('rx', appt)}>
            <Icon name="printer" size={16} /> Prescription
          </button>
        )}
        {appt.status === 'Completed' && canConsult(user) && (
          <button className="btn btn-ghost" onClick={() => onAction('consult', appt)}>
            <Icon name="edit" size={16} /> Edit notes
          </button>
        )}
        {appt.status === 'Completed' && user.role !== 'doctor' && (
          <button className="btn btn-ghost" onClick={() => onAction('bill', appt)}>
            <Icon name="receipt" size={16} /> Create bill
          </button>
        )}
        {active && (
          <button className="btn btn-ghost" onClick={() => onAction('edit', appt)}>
            <Icon name="calendar" size={16} /> Reschedule
          </button>
        )}
        {appt.status === 'Scheduled' && appt.date <= todayStr() && (
          <button className="btn btn-ghost" disabled={busy} onClick={() => setStatus('No-show', { title: 'Mark as no-show?', message: 'The patient did not arrive for this appointment.', confirmText: 'Mark no-show' })}>
            No-show
          </button>
        )}
        {active && (
          <button
            className="btn btn-danger-ghost"
            disabled={busy}
            onClick={() => setStatus('Cancelled', { title: 'Cancel appointment?', message: `Cancel ${p.name}'s appointment with ${d.name}? The slot will become free again.`, confirmText: 'Cancel appointment', danger: true })}
          >
            Cancel visit
          </button>
        )}
        {user.role === 'admin' && (
          <button className="btn btn-danger-ghost" onClick={remove}>
            <Icon name="trash" size={16} /> Delete
          </button>
        )}
      </div>
    </Modal>
  );
}

// Loads one appointment by id and shows the prescription (used from patient history)
export function PrescriptionById({ id, onClose }) {
  const { data, error } = useFetch(`/appointments/${id}`);
  if (error) return <Modal title="Prescription" onClose={onClose}><ErrorNote>{error}</ErrorNote></Modal>;
  if (!data) return <Modal title="Prescription" onClose={onClose}><Spinner /></Modal>;
  return <PrescriptionModal appt={data} onClose={onClose} />;
}
