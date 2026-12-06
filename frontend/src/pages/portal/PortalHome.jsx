import { useState } from 'react';
import useFetch from '../../lib/useFetch';
import { fmtDate, fmtDay, fmtTime, greeting, money, nowTime, todayStr } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { Avatar, Badge, EmptyState, ErrorNote, Skeleton, StatCard } from '../../components/ui.jsx';
import { PrescriptionModal } from '../staff/appointmentParts.jsx';

export default function PortalHome({ user }) {
  const appts = useFetch('/portal/appointments', []);
  const bills = useFetch('/portal/bills', []);
  const me = useFetch('/portal/me');
  const [rx, setRx] = useState(null);

  if (appts.loading && !appts.data.length) return <div className="card"><Skeleton rows={8} /></div>;

  const t = todayStr();
  const upcoming = appts.data
    .filter((a) => ['Scheduled', 'Checked-in'].includes(a.status) && (a.date > t || (a.date === t && (a.time >= nowTime() || a.status === 'Checked-in'))))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const next = upcoming[0];
  const visits = appts.data.filter((a) => a.status === 'Completed');
  const lastVisit = visits[0];
  const dues = bills.data.filter((b) => b.status === 'Pending');

  return (
    <>
      <section className="welcome">
        <div>
          <h1>
            {greeting()}, {user.name.split(' ')[0]}
          </h1>
          <p>{next ? `Your next visit is ${fmtDay(next.date).toLowerCase()} at ${fmtTime(next.time)} with ${next.doctor?.name}.` : 'You have no upcoming appointments.'}</p>
        </div>
        <div className="welcome-actions">
          <a className="btn btn-primary" href="#/book">
            <Icon name="calendarPlus" size={17} /> Book appointment
          </a>
          {me.data && <span className="tag" style={{ height: 40, padding: '0 12px', fontSize: 14.5 }}>Patient ID&nbsp;<b className="mono">{me.data.code}</b></span>}
        </div>
      </section>

      <ErrorNote onRetry={appts.reload}>{appts.error}</ErrorNote>

      <div className="figures">
        <StatCard label="Upcoming visits" value={upcoming.length} onClick={() => (window.location.hash = '#/appointments')} />
        <StatCard label="Completed visits" value={visits.length} hint={lastVisit ? `Last on ${fmtDate(lastVisit.date)}` : undefined} />
        <StatCard
          label="Amount due"
          value={money(dues.reduce((s, b) => s + b.total, 0))}
          hint={dues.length ? `${dues.length} unpaid bill${dues.length === 1 ? '' : 's'}` : 'All bills paid'}
          onClick={() => (window.location.hash = '#/bills')}
        />
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-head">
            <h2>Next appointment</h2>
            <a className="link-btn small" href="#/appointments">
              All appointments
            </a>
          </div>
          {next ? (
            <div className="next-appt">
              <div className="next-date">
                <small>{new Date(`${next.date}T00:00:00`).toLocaleDateString('en-IN', { month: 'short' })}</small>
                <b>{new Date(`${next.date}T00:00:00`).getDate()}</b>
                <small>{new Date(`${next.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' })}</small>
              </div>
              <div>
                <strong style={{ fontSize: 16 }}>{next.doctor?.name}</strong>
                <span className="muted">
                  {next.doctor?.specialization?.name}, {next.type}
                </span>
                <span className="row" style={{ gap: 6, fontWeight: 600 }}>
                  <Icon name="clock" size={15} /> {fmtTime(next.time)}
                </span>
              </div>
              <Badge>{next.status}</Badge>
            </div>
          ) : (
            <EmptyState icon="calendar" title="Nothing booked" text="Choose a department and doctor to book your next visit." action={<a className="btn btn-primary" href="#/book">Book now</a>} />
          )}
          {upcoming.length > 1 && (
            <div className="card-foot small muted">
              + {upcoming.length - 1} more upcoming visit{upcoming.length > 2 ? 's' : ''}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Latest prescription</h2>
          </div>
          {lastVisit ? (
            <div className="card-body">
              <div className="row" style={{ marginBottom: 12 }}>
                <Avatar name={lastVisit.doctor?.name} size="md" />
                <div style={{ flex: 1 }}>
                  <strong>{lastVisit.doctor?.name}</strong>
                  <div className="cell-sub">{fmtDate(lastVisit.date)}, {lastVisit.doctor?.specialization?.name}</div>
                </div>
                <button className="btn btn-soft btn-sm" onClick={() => setRx({ ...lastVisit, patient: me.data })}>
                  <Icon name="printer" size={15} /> View
                </button>
              </div>
              <p style={{ marginBottom: 10 }}>
                <span className="muted">Diagnosis:</span> <strong>{lastVisit.diagnosis || '-'}</strong>
              </p>
              {lastVisit.medicines?.length ? (
                <ul className="med-list">
                  {lastVisit.medicines.map((m, i) => (
                    <li key={i}>
                      <Icon name="pill" size={14} /> <strong>{m.name}</strong> {m.dosage}<span className="faint">, {m.frequency}, {m.duration}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted small">No medicines were prescribed.</p>
              )}
            </div>
          ) : (
            <EmptyState icon="clipboard" title="No prescriptions yet" text="After your consultation, the doctor's prescription will appear here." />
          )}
        </div>
      </div>

      {rx && <PrescriptionModal appt={rx} onClose={() => setRx(null)} />}
    </>
  );
}
