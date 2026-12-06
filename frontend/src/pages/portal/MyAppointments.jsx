import { useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { fmtDate, fmtTime, nowTime, todayStr } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { Avatar, Badge, EmptyState, ErrorNote, PageHeader, Segmented, Skeleton, useFeedback } from '../../components/ui.jsx';
import { PrescriptionModal } from '../staff/appointmentParts.jsx';

export default function MyAppointments() {
  const { data, loading, error, reload } = useFetch('/portal/appointments', []);
  const me = useFetch('/portal/me');
  const { toast, confirm } = useFeedback();
  const [tab, setTab] = useState('upcoming');
  const [rx, setRx] = useState(null);

  const t = todayStr();
  const isUpcoming = (a) => ['Scheduled', 'Checked-in'].includes(a.status) && (a.date > t || (a.date === t && (a.time >= nowTime() || a.status === 'Checked-in')));
  const groups = {
    upcoming: data.filter(isUpcoming).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    past: data.filter((a) => !isUpcoming(a) && !['Cancelled'].includes(a.status)),
    cancelled: data.filter((a) => a.status === 'Cancelled'),
  };
  const list = groups[tab];

  const cancel = async (a) => {
    if (!(await confirm({ title: 'Cancel appointment?', message: `Cancel your visit with ${a.doctor?.name} on ${fmtDate(a.date)} at ${fmtTime(a.time)}?`, confirmText: 'Yes, cancel', cancelText: 'Keep it', danger: true }))) return;
    try {
      await api(`/portal/appointments/${a._id}/cancel`, { method: 'PUT' });
      toast('Appointment cancelled');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="My appointments" subtitle="Your visits, prescriptions and follow-ups">
        <a className="btn btn-primary" href="#/book">
          <Icon name="calendarPlus" size={17} /> Book new
        </a>
      </PageHeader>
      <div>
        <Segmented
          label="Appointment groups"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: 'Upcoming', count: groups.upcoming.length },
            { value: 'past', label: 'Past visits', count: groups.past.length },
            { value: 'cancelled', label: 'Cancelled', count: groups.cancelled.length },
          ]}
        />
      </div>
      <ErrorNote onRetry={reload}>{error}</ErrorNote>
      {loading && !data.length ? (
        <div className="card">
          <Skeleton rows={6} />
        </div>
      ) : list.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="calendar"
            title={tab === 'upcoming' ? 'No upcoming appointments' : 'Nothing here yet'}
            action={tab === 'upcoming' && <a className="btn btn-primary" href="#/book">Book an appointment</a>}
          />
        </div>
      ) : (
        <div className="cards" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
          {list.map((a) => (
            <article key={a._id} className="card appt-card">
              <div className="appt-card-top">
                <Avatar name={a.doctor?.name} size="md" />
                <div>
                  <strong>{a.doctor?.name}</strong>
                  <span className="cell-sub">
                    {a.doctor?.specialization?.name}, {a.type}
                  </span>
                </div>
                <Badge>{a.status}</Badge>
              </div>
              <div className="appt-when">
                <span>
                  <Icon name="calendar" size={15} /> {fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
                <span>
                  <Icon name="clock" size={15} /> {fmtTime(a.time)}
                </span>
              </div>
              {a.reason && (
                <p className="small">
                  <span className="muted">Reason:</span> {a.reason}
                </p>
              )}
              {a.diagnosis && (
                <p className="small">
                  <span className="muted">Diagnosis:</span> <strong>{a.diagnosis}</strong>
                </p>
              )}
              {a.followUp && a.followUp >= t && (
                <div className="notice notice-info" style={{ margin: 0 }}>
                  <Icon name="info" size={16} /> <span>Follow-up advised on {fmtDate(a.followUp)}</span>
                </div>
              )}
              <div className="row" style={{ marginTop: 'auto' }}>
                {a.status === 'Completed' && (
                  <button className="btn btn-soft btn-sm" onClick={() => setRx({ ...a, patient: me.data })}>
                    <Icon name="printer" size={15} /> Prescription
                  </button>
                )}
                {a.status === 'Completed' && a.followUp && a.followUp >= t && (
                  <a className="btn btn-ghost btn-sm" href="#/book" onClick={() => sessionStorage.setItem('draft', JSON.stringify({ doctor: a.doctor?._id, specialization: a.doctor?.specialization?._id, date: a.followUp }))}>
                    Book follow-up
                  </a>
                )}
                {a.status === 'Scheduled' && (
                  <button className="btn btn-danger-ghost btn-sm" onClick={() => cancel(a)}>
                    Cancel
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {rx && <PrescriptionModal appt={rx} onClose={() => setRx(null)} />}
    </>
  );
}
