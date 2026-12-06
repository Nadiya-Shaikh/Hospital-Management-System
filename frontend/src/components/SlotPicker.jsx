import { useEffect, useState } from 'react';
import { api } from '../api';
import { addDays, fmtTime, todayStr, weekday } from '../lib/format';
import Icon from './Icon.jsx';
import { Spinner } from './ui.jsx';

// Date strip + live time slots for one doctor.
// props: doctor (with availableDays), date, time, onDate(date), onTime(time),
//        keep { date, time } = the appointment's current slot when rescheduling (shown as free)
export default function SlotPicker({ doctor, date, time, onDate, onTime, keep, days = 14 }) {
  const [slots, setSlots] = useState(null);
  const [offDay, setOffDay] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  const dates = Array.from({ length: days }, (_, i) => addDays(todayStr(), i));
  if (date && !dates.includes(date) && date > todayStr()) dates.push(date);
  const works = (d) => !doctor?.availableDays?.length || doctor.availableDays.includes(weekday(d));

  // load free / booked slots whenever the doctor or date changes
  useEffect(() => {
    if (!doctor?._id || !date) {
      setSlots(null);
      return;
    }
    let ignore = false;
    setSlots(null);
    setError('');
    api(`/public/slots?doctor=${doctor._id}&date=${date}`)
      .then((d) => {
        if (ignore) return;
        setOffDay(d.offDay);
        setSlots(d.slots.map((s) => (keep && keep.date === date && keep.time === s.time ? { ...s, available: true } : s)));
      })
      .catch((e) => !ignore && setError(e.message));
    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doctor?._id, date, refresh, keep?.date, keep?.time]);

  if (!doctor) return <p className="muted">Choose a doctor first to see available dates and times.</p>;

  const groups = slots
    ? [
        ['Morning', 'sun', slots.filter((s) => s.time < '12:00')],
        ['Afternoon', 'clock', slots.filter((s) => s.time >= '12:00')],
      ]
    : [];
  const free = slots?.filter((s) => s.available).length ?? 0;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="date-strip" role="listbox" aria-label="Choose a date">
        {dates.map((d) => {
          const dt = new Date(`${d}T00:00:00`);
          return (
            <button
              type="button"
              key={d}
              role="option"
              aria-selected={d === date}
              className={`date-chip ${d === date ? 'on' : ''}`}
              disabled={!works(d)}
              title={works(d) ? undefined : `${doctor.name} does not consult on ${weekday(d)}`}
              onClick={() => {
                onDate(d);
                onTime('');
              }}
            >
              <small>{d === todayStr() ? 'Today' : weekday(d)}</small>
              <b>{dt.getDate()}</b>
              <small>{dt.toLocaleDateString('en-IN', { month: 'short' })}</small>
            </button>
          );
        })}
      </div>

      {!date ? (
        <p className="muted">Pick a date above to see the available time slots.</p>
      ) : error ? (
        <div className="notice notice-error">
          <Icon name="alert" /> <span>{error}</span>
        </div>
      ) : !slots ? (
        <Spinner label="Checking availability" />
      ) : offDay ? (
        <div className="notice notice-warn">
          <Icon name="info" /> <span>{doctor.name} is not available on this day. Please choose another date.</span>
        </div>
      ) : (
        <>
          <div className="row-between">
            <span className="small muted">
              {free} of {slots.length} slots free
            </span>
            <button type="button" className="link-btn small" onClick={() => setRefresh((r) => r + 1)}>
              <Icon name="refresh" size={13} /> Refresh
            </button>
          </div>
          <div className="slot-groups">
            {groups.map(([label, icon, list]) =>
              list.length ? (
                <div key={label}>
                  <div className="slot-group-label">
                    <Icon name={icon} size={14} /> {label}
                  </div>
                  <div className="slots" role="radiogroup" aria-label={`${label} slots`}>
                    {list.map((s) => (
                      <button
                        type="button"
                        key={s.time}
                        role="radio"
                        aria-checked={time === s.time}
                        className={`slot ${time === s.time ? 'on' : ''}`}
                        disabled={!s.available}
                        title={s.booked ? 'Already booked' : !s.available ? 'Time has passed' : undefined}
                        onClick={() => onTime(s.time)}
                      >
                        {fmtTime(s.time)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null
            )}
          </div>
          {free === 0 && (
            <div className="notice notice-warn">
              <Icon name="info" /> <span>No free slots left on this day. Try the next available date.</span>
            </div>
          )}
          <div className="slot-legend">
            <span>
              <i /> Available
            </span>
            <span>
              <i className="on" /> Selected
            </span>
            <span>
              <i className="off" /> Booked / past
            </span>
          </div>
        </>
      )}
    </div>
  );
}
