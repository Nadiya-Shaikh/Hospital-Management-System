import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { fmtDate, fmtDay, fmtTime, todayStr } from '../../lib/format';
import { printArea } from '../../lib/print';
import Icon from '../../components/Icon.jsx';
import { ErrorNote, FieldInput, FormModal, PageHeader, Skeleton, useFeedback, validate } from '../../components/ui.jsx';
import { PATIENT_FIELDS } from '../staff/patientFields.js';

const field = (name, extra = {}) => ({ ...PATIENT_FIELDS.find((f) => f.name === name), ...extra });

// The form in three parts. The login email is fixed; everything else the patient keeps up to date.
const SECTIONS = [
  {
    key: 'personal',
    title: 'Personal details',
    text: 'Used by the front desk to find your record and contact you.',
    fields: [field('name'), field('age'), field('gender'), field('phone', { help: 'We send appointment reminders to this number' }), field('address', { span: 2 })],
  },
  {
    key: 'medical',
    title: 'Medical information',
    text: 'Your doctor reads this before every consultation and before prescribing medicines.',
    fields: [
      field('bloodGroup'),
      field('allergies', { help: 'Medicines or foods. Write "None" if you have no known allergies.' }),
      field('conditions', { help: 'Long-term illnesses, e.g. diabetes, high blood pressure, asthma' }),
    ],
  },
  {
    key: 'emergency',
    title: 'Emergency contact',
    text: 'The person we call if you are admitted or cannot speak for yourself.',
    fields: [field('emergencyName', { label: 'Name and relation', placeholder: 'e.g. Priya Mehta (wife)' }), field('emergencyPhone', { label: 'Their mobile number' })],
  },
];
const FIELDS = SECTIONS.flatMap((s) => s.fields);
const toForm = (data) => Object.fromEntries(FIELDS.map((f) => [f.name, data?.[f.name] ?? '']));

// what a complete hospital record needs, in the order we ask for it
const CHECKS = [
  ['bloodGroup', 'Add your blood group'],
  ['allergies', 'Tell us about allergies (or write "None")'],
  ['emergencyName', 'Add an emergency contact'],
  ['emergencyPhone', "Add your emergency contact's number"],
  ['address', 'Add your address'],
];

export default function Profile({ user, onNameChange }) {
  const { data, setData, loading, error, reload } = useFetch('/portal/me');
  const appts = useFetch('/portal/appointments', []);
  const { toast } = useFeedback();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);

  useEffect(() => {
    if (data) setForm(toForm(data));
  }, [data]);

  const saved = useMemo(() => toForm(data), [data]);
  const dirty = form && FIELDS.some((f) => String(form[f.name] ?? '') !== String(saved[f.name] ?? ''));

  // warn before closing the tab with unsaved edits
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  if (loading || !form)
    return (
      <div className="card">
        <Skeleton rows={8} />
      </div>
    );

  const set = (name, v) => {
    setForm((s) => ({ ...s, [name]: v }));
    setErrors((s) => ({ ...s, [name]: undefined }));
  };

  const save = async (e) => {
    e?.preventDefault();
    const errs = validate(FIELDS, form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`f-${Object.keys(errs)[0]}`)?.focus();
      return toast('Please correct the highlighted fields', 'error');
    }
    try {
      setBusy(true);
      const updated = await api('/portal/me', { method: 'PUT', body: { ...form, age: Number(form.age) } });
      setData(updated);
      toast('Your details are saved');
      if (updated.name !== data.name) {
        onNameChange(updated.name);
        const u = JSON.parse(localStorage.getItem('user') || '{}');
        localStorage.setItem('user', JSON.stringify({ ...u, name: updated.name }));
      }
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const today = todayStr();
  const list = appts.data;
  const completed = list.filter((a) => a.status === 'Completed');
  const next = list.filter((a) => ['Scheduled', 'Checked-in'].includes(a.status) && a.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  const last = completed[0]; // the API sends newest first
  const missing = CHECKS.filter(([k]) => !data[k]);
  const done = CHECKS.length - missing.length;

  return (
    <>
      <PageHeader title="My profile" subtitle="The details MediCare keeps about you. Keep them current so the front desk and your doctor have the right information." />

      <div className="profile-layout">
        <aside className="stack profile-side">
          {/* the OPD card: what the hospital hands a patient at registration */}
          <div>
            <article className="opd-card print-area" aria-label="Your MediCare patient card">
              <header>
                <span className="sheet-mark" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" />
                  </svg>
                </span>
                <div>
                  <strong>MediCare Hospital</strong>
                  <span>Outpatient card</span>
                </div>
              </header>
              <div className="opd-card-body">
                <div className="opd-card-name">{data.name}</div>
                <div className="opd-card-id">
                  <span>Patient ID</span>
                  <b>{data.code}</b>
                </div>
                <dl>
                  <div>
                    <dt>Age, sex</dt>
                    <dd>
                      {data.age}, {data.gender}
                    </dd>
                  </div>
                  <div>
                    <dt>Blood group</dt>
                    <dd>{data.bloodGroup || '-'}</dd>
                  </div>
                  <div>
                    <dt>Mobile</dt>
                    <dd>{data.phone}</dd>
                  </div>
                  <div>
                    <dt>Emergency</dt>
                    <dd>{data.emergencyPhone || '-'}</dd>
                  </div>
                </dl>
              </div>
              <footer className={data.allergies && !/^none$/i.test(data.allergies.trim()) ? 'allergy' : ''}>
                {data.allergies && !/^none$/i.test(data.allergies.trim()) ? `Allergic to: ${data.allergies}` : data.allergies ? 'No known allergies' : 'Allergies not recorded'}
              </footer>
            </article>
            <div className="opd-card-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => printArea(`MediCare card ${data.code}`)}>
                <Icon name="printer" size={16} /> Print card
              </button>
              <span className="small faint">Show it at the front desk on every visit.</span>
            </div>
          </div>

          <section className="card">
            <div className="card-head">
              <h2>Your record</h2>
            </div>
            <div className="card-body" style={{ paddingTop: 8 }}>
              <dl className="record-list">
                <div>
                  <dt>Next visit</dt>
                  <dd>
                    {next ? (
                      <a href="#/appointments">
                        {fmtDay(next.date)}, {fmtTime(next.time)}
                        <span>{next.doctor?.name}</span>
                      </a>
                    ) : (
                      <a href="#/book">Book a visit</a>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Last visit</dt>
                  <dd>
                    {last ? (
                      <>
                        {fmtDate(last.date)}
                        <span>{last.doctor?.name}</span>
                      </>
                    ) : (
                      'None yet'
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Visits</dt>
                  <dd>{completed.length} completed</dd>
                </div>
                <div>
                  <dt>Registered</dt>
                  <dd>{fmtDate(data.createdAt)}</dd>
                </div>
              </dl>
            </div>
          </section>

          {missing.length > 0 && (
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Complete your record</h2>
                  <p className="muted">
                    {done} of {CHECKS.length} done
                  </p>
                </div>
              </div>
              <div className="card-body" style={{ paddingTop: 12 }}>
                <div className="progress" aria-hidden="true">
                  <span style={{ width: `${(done / CHECKS.length) * 100}%` }} />
                </div>
                <ul className="todo-list">
                  {missing.map(([k, label]) => (
                    <li key={k}>
                      <button type="button" className="link-btn" onClick={() => document.getElementById(`f-${k}`)?.focus()}>
                        {label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </aside>

        <div className="stack">
          <form onSubmit={save} noValidate className="stack">
            {SECTIONS.map((s) => (
              <section key={s.key} className="card profile-section">
                <div className="profile-section-head">
                  <h2>{s.title}</h2>
                  <p className="muted">{s.text}</p>
                </div>
                <div className="form-grid">
                  {s.fields.map((f) => (
                    <FieldInput key={f.name} field={f} value={form[f.name]} error={errors[f.name]} onChange={(v) => set(f.name, v)} />
                  ))}
                </div>
              </section>
            ))}

            <div className={`save-bar ${dirty ? 'on' : ''}`} role="status">
              <span>{dirty ? 'You have unsaved changes' : 'All changes saved'}</span>
              {dirty && (
                <button type="button" className="btn btn-ghost" onClick={() => (setForm(saved), setErrors({}))}>
                  Discard
                </button>
              )}
              <button className="btn btn-primary" type="submit" disabled={busy || !dirty}>
                {busy ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>

          <section className="card profile-section">
            <div className="profile-section-head">
              <h2>Sign-in</h2>
              <p className="muted">Your login email cannot be changed here. Ask the front desk if it is wrong.</p>
            </div>
            <dl className="record-list">
              <div>
                <dt>Email</dt>
                <dd>{user?.email}</dd>
              </div>
              <div>
                <dt>Password</dt>
                <dd>
                  <button className="btn btn-ghost btn-sm" onClick={() => setPwOpen(true)}>
                    <Icon name="key" size={16} /> Change password
                  </button>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      {pwOpen && (
        <FormModal
          title="Change password"
          size="sm"
          fields={[
            { name: 'currentPassword', label: 'Current password', type: 'password', required: true, span: 2 },
            { name: 'newPassword', label: 'New password', type: 'password', required: true, minLength: 6, span: 2, help: 'At least 6 characters' },
          ]}
          submitText="Update password"
          onClose={() => setPwOpen(false)}
          onSubmit={async (v) => {
            await api('/auth/password', { method: 'PUT', body: v });
            setPwOpen(false);
            toast('Password changed');
          }}
        />
      )}
    </>
  );
}
