import { useMemo, useState } from 'react';
import useFetch from '../../lib/useFetch';
import { addDays, fmtDate, fmtDay, fmtTime, matches, todayStr, weekday } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { Avatar, Badge, EmptyState, ErrorNote, PageHeader, Pager, SearchInput, Segmented, Skeleton, useFeedback, usePager } from '../../components/ui.jsx';
import { AppointmentDetails, AppointmentForm, ConsultModal, PrescriptionModal, SLOTS, STATUSES } from './appointmentParts.jsx';
import { BillForm } from './billingParts.jsx';

const RANGES = [
  { value: 'today', label: 'Today' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
  { value: 'all', label: 'All' },
];

export default function Appointments({ user }) {
  const { data: appts, loading, error, reload } = useFetch('/appointments', []);
  const doctors = useFetch('/doctors', []);
  const { toast } = useFeedback();
  const isDoctor = user.role === 'doctor';

  const [view, setView] = useState('list');
  const [range, setRange] = useState('today');
  const [status, setStatus] = useState('all');
  const [doctor, setDoctor] = useState('');
  const [q, setQ] = useState('');
  const [day, setDay] = useState(todayStr()); // board view date
  const [modal, setModal] = useState(null);

  const today = todayStr();
  const close = () => setModal(null);
  const changed = (msg) => {
    if (msg) toast(msg);
    close();
    reload();
  };

  // 1. date range + doctor + search, 2. counts per status, 3. status filter
  const base = useMemo(
    () =>
      appts.filter((a) => {
        if (range === 'today' && a.date !== today) return false;
        if (range === 'upcoming' && a.date <= today) return false;
        if (range === 'past' && a.date >= today) return false;
        if (doctor && a.doctor?._id !== doctor) return false;
        return matches(a, q, ['patient.name', 'patient.code', 'patient.phone', 'doctor.name', 'reason']);
      }),
    [appts, range, doctor, q, today]
  );
  const counts = Object.fromEntries(STATUSES.map((s) => [s, base.filter((a) => a.status === s).length]));
  const rows = useMemo(() => {
    const list = status === 'all' ? base : base.filter((a) => a.status === status);
    // upcoming / today: soonest first; past / all: newest first
    const asc = range === 'today' || range === 'upcoming';
    return [...list].sort((a, b) => (asc ? 1 : -1) * (a.date + a.time).localeCompare(b.date + b.time));
  }, [base, status, range]);
  const pager = usePager(rows, 12);

  const action = (kind, appt) => setModal({ kind, appt });

  return (
    <>
      <PageHeader title={isDoctor ? 'My schedule' : 'Appointments'} subtitle="Book, check in, consult and follow up on every visit">
        <Segmented
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: 'list', label: 'List', icon: 'list' },
            { value: 'board', label: 'Day board', icon: 'columns' },
          ]}
        />
        <button className="btn btn-primary" onClick={() => setModal({ kind: 'new' })}>
          <Icon name="plus" size={17} /> New appointment
        </button>
      </PageHeader>

      <ErrorNote onRetry={reload}>{error}</ErrorNote>

      {view === 'list' ? (
        <div className="card table-card">
          <div className="toolbar">
            <Segmented label="Date range" value={range} onChange={setRange} options={RANGES} />
            {!isDoctor && (
              <select value={doctor} onChange={(e) => setDoctor(e.target.value)} aria-label="Filter by doctor">
                <option value="">All doctors</option>
                {doctors.data.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
            <div className="grow" />
            <SearchInput value={q} onChange={setQ} placeholder="Search patient, ID, doctor..." />
          </div>
          <div className="toolbar" style={{ paddingTop: 10, paddingBottom: 10 }}>
            <Segmented
              label="Status"
              value={status}
              onChange={setStatus}
              options={[{ value: 'all', label: 'All', count: base.length }, ...STATUSES.map((s) => ({ value: s, label: s, count: counts[s] }))]}
            />
          </div>

          {loading && !appts.length ? (
            <Skeleton rows={8} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="No appointments found"
              text={q || status !== 'all' || doctor ? 'Try clearing the filters or search.' : 'Nothing booked for this period yet.'}
              action={
                <button className="btn btn-primary" onClick={() => setModal({ kind: 'new' })}>
                  <Icon name="plus" size={16} /> New appointment
                </button>
              }
            />
          ) : (
            <>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>When</th>
                      <th>Patient</th>
                      {!isDoctor && <th>Doctor</th>}
                      <th>Type / reason</th>
                      <th>Status</th>
                      <th className="right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pager.pageItems.map((a) => (
                      <tr key={a._id} className="clickable" onClick={() => action('details', a)}>
                        <td>
                          <div className="cell-main">
                            <div>
                              <strong className="mono">{fmtTime(a.time)}</strong>
                              <span className="cell-sub">{fmtDay(a.date)}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="cell-main">
                            <Avatar name={a.patient?.name} size="sm" />
                            <div>
                              <strong>{a.patient?.name || 'Deleted patient'}</strong>
                              <span className="cell-sub">
                                {a.patient?.code}, {a.patient?.age}y {a.patient?.gender?.[0]}
                              </span>
                            </div>
                          </div>
                        </td>
                        {!isDoctor && (
                          <td>
                            <div className="cell-main">
                              <div>
                                <strong>{a.doctor?.name}</strong>
                                <span className="cell-sub">{a.doctor?.specialization?.name}</span>
                              </div>
                            </div>
                          </td>
                        )}
                        <td>
                          <div className="cell-main">
                            <div>
                              <span>{a.type}</span>
                              <span className="cell-sub" style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {a.diagnosis || a.reason || '-'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <Badge>{a.status}</Badge>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <div className="row-actions">
                            {['Scheduled', 'Checked-in'].includes(a.status) && ['doctor', 'admin'].includes(user.role) && (
                              <button className="btn btn-soft btn-sm" onClick={() => action('consult', a)}>
                                Consult
                              </button>
                            )}
                            {a.status === 'Completed' && (
                              <button className="icon-btn" title="Prescription" aria-label="View prescription" onClick={() => action('rx', a)}>
                                <Icon name="printer" size={17} />
                              </button>
                            )}
                            <button className="icon-btn" title="Details" aria-label="Details" onClick={() => action('details', a)}>
                              <Icon name="more" size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pager pager={pager} />
            </>
          )}
        </div>
      ) : (
        <DayBoard
          appts={appts}
          doctors={isDoctor ? doctors.data.filter((d) => d._id === user.doctor) : doctors.data.filter((d) => d.active)}
          day={day}
          setDay={setDay}
          onOpen={(a) => action('details', a)}
          onEmpty={(doc, time) => setModal({ kind: 'new', preset: { doctor: doc._id, date: day, time } })}
        />
      )}

      {modal?.kind === 'new' && <AppointmentForm user={user} preset={modal.preset} onClose={close} onSaved={() => changed('Appointment booked')} />}
      {modal?.kind === 'edit' && <AppointmentForm user={user} appt={modal.appt} onClose={close} onSaved={() => changed('Appointment updated')} />}
      {modal?.kind === 'details' && <AppointmentDetails appt={modal.appt} user={user} onClose={close} onChanged={() => changed()} onAction={action} />}
      {modal?.kind === 'consult' && <ConsultModal appt={modal.appt} onClose={close} onSaved={() => changed()} />}
      {modal?.kind === 'rx' && <PrescriptionModal appt={modal.appt} onClose={close} />}
      {modal?.kind === 'bill' && <BillForm preset={{ appointment: modal.appt }} onClose={close} onSaved={() => changed('Invoice created')} />}
    </>
  );
}

// Doctors as columns, time slots as rows, for one day
function DayBoard({ appts, doctors, day, setDay, onOpen, onEmpty }) {
  const [dept, setDept] = useState('');
  const depts = [...new Map(doctors.map((d) => [d.specialization?._id, d.specialization])).values()].filter(Boolean);
  const cols = doctors.filter((d) => !dept || d.specialization?._id === dept);
  const dayAppts = appts.filter((a) => a.date === day && !['Cancelled'].includes(a.status));
  const at = (docId, time) => dayAppts.find((a) => a.doctor?._id === docId && a.time === time);
  const past = (time) => day < todayStr() || (day === todayStr() && time <= new Date().toTimeString().slice(0, 5));

  return (
    <div className="card table-card">
      <div className="toolbar">
        <button className="icon-btn bordered" aria-label="Previous day" onClick={() => setDay(addDays(day, -1))}>
          <Icon name="chevronLeft" size={17} />
        </button>
        <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Board date" />
        <button className="icon-btn bordered" aria-label="Next day" onClick={() => setDay(addDays(day, 1))}>
          <Icon name="chevronRight" size={17} />
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => setDay(todayStr())}>
          Today
        </button>
        <strong style={{ marginLeft: 6 }}>{fmtDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}</strong>
        <div className="grow" />
        <span className="small muted">{dayAppts.length} booked</span>
        {depts.length > 1 && (
          <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Filter by department">
            <option value="">All departments</option>
            {depts.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {cols.length === 0 ? (
        <EmptyState icon="stethoscope" title="No doctors to show" />
      ) : (
        <div className="board-wrap">
          <div className="board" style={{ gridTemplateColumns: `84px repeat(${cols.length}, minmax(170px, 1fr))` }}>
            <div className="board-cell board-head" />
            {cols.map((d) => (
              <div key={d._id} className="board-cell board-head">
                <Avatar name={d.name} size="xs" />
                <div>
                  {d.name}
                  <span>{d.availableDays?.includes(weekday(day)) ? d.specialization?.name : 'Off today'}</span>
                </div>
              </div>
            ))}
            {SLOTS.map((time) => (
              <div key={time} style={{ display: 'contents' }}>
                <div className="board-cell board-time">{fmtTime(time)}</div>
                {cols.map((d) => {
                  const a = at(d._id, time);
                  const off = !d.availableDays?.includes(weekday(day));
                  return (
                    <div key={d._id} className="board-cell">
                      {a ? (
                        <button className={`appt-chip st-${a.status.toLowerCase()}`} onClick={() => onOpen(a)}>
                          <strong>{a.patient?.name}</strong>
                          <span>
                            {a.status}, {a.type}
                          </span>
                        </button>
                      ) : off ? (
                        <div className="board-off" title="Doctor not available" />
                      ) : past(time) ? null : (
                        <button className="board-slot" onClick={() => onEmpty(d, time)} aria-label={`Book ${d.name} at ${fmtTime(time)}`}>
                          + Book
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
