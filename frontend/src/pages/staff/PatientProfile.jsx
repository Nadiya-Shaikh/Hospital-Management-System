import { useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { fmtDate, fmtDateTime, fmtTime, money, todayStr } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { Avatar, Badge, EmptyState, ErrorNote, FormModal, InfoRow, PageHeader, Segmented, Skeleton, useFeedback } from '../../components/ui.jsx';
import { AppointmentForm, PrescriptionModal } from './appointmentParts.jsx';
import { InvoiceModal } from './billingParts.jsx';
import { PATIENT_FIELDS } from './patientFields.js';

// Complete medical file of one patient. props: id, user
export default function PatientProfile({ id, user }) {
  const { data, loading, error, reload } = useFetch(`/records/patients/${id}`);
  const { toast } = useFeedback();
  const [tab, setTab] = useState('visits');
  const [modal, setModal] = useState(null);
  const [allVisits, setAllVisits] = useState(false); // long histories show the latest 8 first
  const close = () => setModal(null);

  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  if (loading || !data)
    return (
      <div className="card">
        <Skeleton rows={10} />
      </div>
    );

  const { patient: p, appointments, bills } = data;
  const completed = appointments.filter((a) => a.status === 'Completed');
  const upcoming = appointments.filter((a) => a.date >= todayStr() && ['Scheduled', 'Checked-in'].includes(a.status));
  const due = bills.filter((b) => b.status === 'Pending').reduce((s, b) => s + b.total, 0);
  const lastVitals = completed.find((a) => a.vitals && Object.values(a.vitals).some(Boolean))?.vitals;
  const canSeeBills = user.role !== 'doctor';

  return (
    <>
      <PageHeader title="Patient file" back={{ href: '#/patients', label: 'All patients' }}>
        <button className="btn btn-ghost" onClick={() => setModal({ kind: 'edit' })}>
          <Icon name="edit" size={17} /> Edit details
        </button>
        <button className="btn btn-primary" onClick={() => setModal({ kind: 'book' })}>
          <Icon name="calendarPlus" size={17} /> Book visit
        </button>
      </PageHeader>

      <div className="card profile-hero">
        <Avatar name={p.name} size="xl" />
        <div>
          <h1>{p.name}</h1>
          <p className="muted">
            {p.code}, {p.age} years, {p.gender}, Registered {fmtDate(p.createdAt)}
          </p>
          <div className="profile-tags">
            {p.bloodGroup && <span className="badge badge-red" style={{ gap: 4 }}><Icon name="droplet" size={13} /> {p.bloodGroup}</span>}
            {p.allergies && <span className="badge badge-red">Allergy: {p.allergies}</span>}
            {p.conditions && <span className="badge badge-amber">{p.conditions}</span>}
          </div>
        </div>
        <div className="profile-stats">
          <div>
            <b>{completed.length}</b>
            <span>Visits</span>
          </div>
          <div>
            <b>{upcoming.length}</b>
            <span>Upcoming</span>
          </div>
          {canSeeBills && (
            <div>
              <b style={{ color: due ? 'var(--red)' : undefined }}>{money(due)}</b>
              <span>Dues</span>
            </div>
          )}
        </div>
      </div>

      <div className="grid-main" style={{ gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 2fr)' }}>
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <h2>Contact</h2>
            </div>
            <div className="card-body info-list">
              <InfoRow icon="phone" label="Mobile">{p.phone}</InfoRow>
              <InfoRow icon="mail" label="Email">{p.email}</InfoRow>
              <InfoRow icon="pin" label="Address">{p.address}</InfoRow>
              <InfoRow icon="users" label="Emergency">
                {p.emergencyName ? `${p.emergencyName}${p.emergencyPhone ? `, ${p.emergencyPhone}` : ''}` : null}
              </InfoRow>
            </div>
          </div>
          <div className="card">
            <div className="card-head">
              <h2>Latest vitals</h2>
            </div>
            <div className="card-body">
              {lastVitals ? (
                <div className="vitals">
                  {lastVitals.bp && <span className="vital"><Icon name="heart" size={14} /> BP {lastVitals.bp}</span>}
                  {lastVitals.pulse && <span className="vital"><Icon name="activity" size={14} /> {lastVitals.pulse} bpm</span>}
                  {lastVitals.temperature && <span className="vital"><Icon name="thermometer" size={14} /> {lastVitals.temperature} °F</span>}
                  {lastVitals.weight && <span className="vital"><Icon name="scale" size={14} /> {lastVitals.weight} kg</span>}
                  {lastVitals.spo2 && <span className="vital"><Icon name="droplet" size={14} /> SpO₂ {lastVitals.spo2}%</span>}
                </div>
              ) : (
                <p className="muted">No vitals recorded yet.</p>
              )}
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <Segmented
              label="Patient file sections"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'visits', label: 'Visit history', count: appointments.length },
                ...(canSeeBills ? [{ value: 'bills', label: 'Bills', count: bills.length }] : []),
              ]}
            />
          </div>
          <div className="card-body">
            {tab === 'visits' ? (
              appointments.length === 0 ? (
                <EmptyState icon="calendar" title="No visits yet" text="Book the first appointment for this patient." />
              ) : (
                <div className="timeline">
                  {(allVisits ? appointments : appointments.slice(0, 8)).map((a) => (
                    <div key={a._id} className="tl-item">
                      <span className={`tl-dot st-${a.status.toLowerCase()}`} />
                      <div className="tl-card">
                        <div className="tl-head">
                          <div>
                            <strong>
                              {fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}, {fmtTime(a.time)}
                            </strong>
                            <div className="cell-sub">
                              {a.doctor?.name}, {a.doctor?.specialization?.name}, {a.type}
                            </div>
                          </div>
                          <div className="row">
                            <Badge>{a.status}</Badge>
                            {a.status === 'Completed' && (
                              <button className="icon-btn" title="Prescription" aria-label="View prescription" onClick={() => setModal({ kind: 'rx', appt: { ...a, patient: p } })}>
                                <Icon name="printer" size={16} />
                              </button>
                            )}
                          </div>
                        </div>
                        {(a.diagnosis || a.reason || a.medicines?.length > 0) && (
                          <div className="tl-body">
                            {a.reason && (
                              <span>
                                <span className="muted">Reason:</span> {a.reason}
                              </span>
                            )}
                            {a.diagnosis && (
                              <span>
                                <span className="muted">Diagnosis:</span> <strong>{a.diagnosis}</strong>
                              </span>
                            )}
                            {a.medicines?.length > 0 && (
                              <ul className="med-list">
                                {a.medicines.map((m, i) => (
                                  <li key={i}>
                                    <Icon name="pill" size={14} /> {m.name} {m.dosage}<span className="faint">, {m.frequency}, {m.duration}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {a.followUp && (
                              <span className="small muted">
                                <Icon name="calendar" size={13} /> Follow-up {fmtDate(a.followUp)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {appointments.length > 8 && (
                    <button className="btn btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setAllVisits((v) => !v)}>
                      {allVisits ? 'Show the latest 8 only' : `Show all ${appointments.length} visits`}
                    </button>
                  )}
                </div>
              )
            ) : bills.length === 0 ? (
              <EmptyState icon="receipt" title="No bills" />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Date</th>
                      <th className="right">Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bills.map((b) => (
                      <tr key={b._id} className="clickable" onClick={() => api(`/bills/${b._id}`).then((full) => setModal({ kind: 'invoice', bill: full }))}>
                        <td className="mono">
                          <strong>{b.invoiceNo}</strong>
                        </td>
                        <td>{fmtDate(b.createdAt)}</td>
                        <td className="right mono">{money(b.total)}</td>
                        <td>
                          <Badge>{b.status}</Badge>
                          {b.paidAt && <div className="cell-sub">{fmtDateTime(b.paidAt)}</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {modal?.kind === 'edit' && (
        <FormModal
          title={`Edit ${p.name}`}
          subtitle={p.code}
          fields={PATIENT_FIELDS}
          initial={p}
          onClose={close}
          onSubmit={async (values) => {
            await api(`/patients/${p._id}`, { method: 'PUT', body: values });
            toast('Patient updated');
            close();
            reload();
          }}
        />
      )}
      {modal?.kind === 'book' && (
        <AppointmentForm
          user={user}
          preset={{ patient: p._id }}
          onClose={close}
          onSaved={() => {
            toast('Appointment booked');
            close();
            reload();
          }}
        />
      )}
      {modal?.kind === 'rx' && <PrescriptionModal appt={modal.appt} onClose={close} />}
      {modal?.kind === 'invoice' && <InvoiceModal bill={modal.bill} onClose={close} />}
    </>
  );
}
