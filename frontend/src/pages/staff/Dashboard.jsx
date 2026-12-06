import { useState } from 'react';
import useFetch from '../../lib/useFetch';
import { go } from '../../lib/useRoute';
import { compactMoney, fmtDay, fmtTime, greeting, money, nowTime } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { AreaChart, BarChart, RankBars, SplitBar } from '../../components/charts.jsx';
import { Avatar, Badge, EmptyState, ErrorNote, Skeleton, StatCard } from '../../components/ui.jsx';
import { AppointmentDetails, AppointmentForm, ConsultModal, PrescriptionModal } from './appointmentParts.jsx';
import { BillForm } from './billingParts.jsx';
import { useFeedback } from '../../components/ui.jsx';

export default function Dashboard({ user }) {
  const { data, loading, error, reload } = useFetch('/dashboard/stats');
  const [modal, setModal] = useState(null); // { kind, appt }
  const { toast } = useFeedback();
  const isDoctor = user.role === 'doctor';
  const close = () => setModal(null);
  const changed = () => {
    close();
    reload();
  };

  if (error) return <ErrorNote onRetry={reload}>{error}</ErrorNote>;
  if (loading && !data)
    return (
      <div className="card">
        <Skeleton rows={8} />
      </div>
    );

  const { today, trend, byDepartment, todays, upcoming, recentPatients, revenue } = data;
  const now = nowTime();
  const queue = todays.filter((a) => !['Cancelled', 'No-show'].includes(a.status));
  const nextUp = queue.find((a) => a.status !== 'Completed');

  return (
    <>
      <section className="welcome">
        <div>
          <h1>
            {greeting()}, {isDoctor ? user.name : user.name.split(' ')[0]}
          </h1>
          <p>
            {today.total
              ? `${today.total} visit${today.total === 1 ? '' : 's'} booked today. ${today.completed} seen, ${today.waiting} in the waiting room, ${today.scheduled} still to arrive.`
              : 'Nothing is booked for today yet.'}
            {nextUp && (
              <>
                {' '}
                Next is <b>{nextUp.patient?.name}</b> at {fmtTime(nextUp.time)}.
              </>
            )}
          </p>
        </div>
        <div className="welcome-actions">
          <button className="btn btn-primary" onClick={() => setModal({ kind: 'new' })}>
            <Icon name="calendarPlus" size={17} /> New appointment
          </button>
          <a className="btn btn-ghost" href="#/appointments">
            <Icon name="columns" size={17} /> Today's schedule
          </a>
        </div>
      </section>

      <div className="figures">
        <StatCard label="Today's appointments" value={today.total} hint={`${today.completed} completed`} onClick={() => go('appointments')} />
        <StatCard label="In waiting room" value={today.waiting} hint={`${today.scheduled} yet to arrive`} />
        {revenue ? (
          <>
            <StatCard label="Revenue, month to date" value={compactMoney(revenue.thisMonth)} hint={`Last month ${compactMoney(revenue.lastMonth)}`} onClick={() => go('billing')} />
            <StatCard label="Pending dues" value={compactMoney(revenue.pending)} hint={`${revenue.pendingCount} unpaid invoices`} onClick={() => go('billing')} />
          </>
        ) : (
          <>
            <StatCard label={isDoctor ? 'My patients' : 'Registered patients'} value={data.patients} onClick={() => go('patients')} />
            <StatCard label="Completed today" value={today.completed} hint={`${today.cancelled} cancelled / no-show`} />
          </>
        )}
      </div>

      <div className="grid-main">
        <div className="card">
          <div className="card-head">
            <div>
              <h2>Visits per day, last 14 days</h2>
              <p className="muted">Cancelled visits are not counted</p>
            </div>
            <span className="muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
              <b style={{ color: 'var(--text)', fontSize: 20 }}>{trend.reduce((s, d) => s + d.total, 0)}</b> in total
            </span>
          </div>
          <div className="card-body">
            <BarChart
              title="Appointments per day"
              height={348}
              data={trend.map((d) => ({
                label: new Date(`${d.date}T00:00:00`).getDate(),
                value: d.total,
                tip: fmtDay(d.date),
                sub: `${d.completed} completed`,
              }))}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h2>Today at a glance</h2>
              <p className="muted">Where every visit booked for today stands</p>
            </div>
          </div>
          <div className="card-body">
            <SplitBar
              parts={[
                { label: 'Scheduled', value: today.scheduled, tone: 'blue' },
                { label: 'Waiting', value: today.waiting, tone: 'amber' },
                { label: 'Completed', value: today.completed, tone: 'green' },
                { label: 'Cancelled', value: today.cancelled, tone: 'gray' },
              ]}
            />
            <div className="divider" />
            <h3 style={{ marginBottom: 12 }}>Busiest departments (14 days)</h3>
            {byDepartment.length ? <RankBars data={byDepartment} limit={5} /> : <p className="muted">No visits yet.</p>}
          </div>
        </div>
      </div>

      <div className="grid-main">
        <div className="card">
          <div className="card-head">
            <div>
              <h2>{isDoctor ? 'My patients today' : "Today's queue"}</h2>
              <p className="muted">{queue.length} visits, click a row for actions</p>
            </div>
            <a className="btn btn-ghost btn-sm" href="#/appointments">
              View all <Icon name="arrowRight" size={15} />
            </a>
          </div>
          <div className="card-body" style={{ padding: '12px 0 4px' }}>
            {queue.length === 0 ? (
              <EmptyState icon="calendar" title="No visits today" text="Appointments booked for today will show up here." />
            ) : (
              <div className="list">
                {queue.map((a) => (
                  <div key={a._id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => setModal({ kind: 'details', appt: a })}>
                    <div className={`time-pill ${a === nextUp ? 'now' : ''}`}>
                      {fmtTime(a.time).split(' ')[0]}
                      <small>{fmtTime(a.time).split(' ')[1]}</small>
                    </div>
                    <Avatar name={a.patient?.name} size="sm" />
                    <div className="grow">
                      <strong>{a.patient?.name}</strong>
                      <span className="cell-sub">
                        {isDoctor ? `${a.patient?.age} yrs, ${a.patient?.gender}, ${a.reason || a.type}` : `${a.doctor?.name}, ${a.doctor?.specialization?.name}`}
                      </span>
                    </div>
                    {a.time < now && a.status === 'Scheduled' && <span className="tag">Late</span>}
                    <Badge>{a.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="stack">
          {revenue && (
            <div className="card">
              <div className="card-head">
                <div>
                  <h2>Payments received</h2>
                  <p className="muted">Last 6 months, {money(revenue.collected)} in total</p>
                </div>
              </div>
              <div className="card-body">
                <AreaChart
                  title="Revenue per month"
                  height={200}
                  format={compactMoney}
                  data={revenue.months.map((m) => ({
                    label: new Date(`${m.month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short' }),
                    tip: new Date(`${m.month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
                    value: m.total,
                  }))}
                />
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-head">
              <h2>Upcoming</h2>
            </div>
            <div className="card-body" style={{ padding: '10px 0 4px' }}>
              {upcoming.length === 0 ? (
                <p className="muted" style={{ padding: '0 20px 16px' }}>
                  Nothing scheduled after today.
                </p>
              ) : (
                <div className="list">
                  {upcoming.map((a) => (
                    <div key={a._id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => setModal({ kind: 'details', appt: a })}>
                      <Avatar name={a.patient?.name} size="sm" />
                      <div className="grow">
                        <strong>{a.patient?.name}</strong>
                        <span className="cell-sub">{isDoctor ? a.reason || a.type : a.doctor?.name}</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <strong className="small">{fmtDay(a.date)}</strong>
                        <div className="cell-sub">{fmtTime(a.time)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {recentPatients.length > 0 && (
            <div className="card">
              <div className="card-head">
                <h2>Recently registered</h2>
                <a className="link-btn small" href="#/patients">
                  All patients
                </a>
              </div>
              <div className="card-body" style={{ padding: '10px 0 4px' }}>
                <div className="list">
                  {recentPatients.map((p) => (
                    <a key={p._id} className="list-item" href={`#/patients/${p._id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
                      <Avatar name={p.name} size="sm" />
                      <div className="grow">
                        <strong>{p.name}</strong>
                        <span className="cell-sub">
                          {p.code}, {p.age} yrs, {p.gender}
                        </span>
                      </div>
                      <Icon name="chevronRight" size={16} className="faint" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {modal?.kind === 'new' && (
        <AppointmentForm
          user={user}
          onClose={close}
          onSaved={() => {
            toast('Appointment booked');
            changed();
          }}
        />
      )}
      {modal?.kind === 'details' && (
        <AppointmentDetails appt={modal.appt} user={user} onClose={close} onChanged={changed} onAction={(kind, appt) => setModal({ kind, appt })} />
      )}
      {modal?.kind === 'edit' && (
        <AppointmentForm
          appt={modal.appt}
          user={user}
          onClose={close}
          onSaved={() => {
            toast('Appointment updated');
            changed();
          }}
        />
      )}
      {modal?.kind === 'consult' && <ConsultModal appt={modal.appt} onClose={close} onSaved={changed} />}
      {modal?.kind === 'rx' && <PrescriptionModal appt={modal.appt} onClose={close} />}
      {modal?.kind === 'bill' && (
        <BillForm
          preset={{ appointment: modal.appt }}
          onClose={close}
          onSaved={() => {
            toast('Invoice created');
            changed();
          }}
        />
      )}
    </>
  );
}
