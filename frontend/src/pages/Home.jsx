import { useState } from 'react';
import useFetch from '../lib/useFetch';
import { go } from '../lib/useRoute';
import { addDays, fmtDay, money, todayStr, weekday } from '../lib/format';
import Icon from '../components/Icon.jsx';
import Brand from '../components/Brand.jsx';
import { Avatar, ErrorNote } from '../components/ui.jsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// save the choice so the booking page can continue after login
const startBooking = (sel = {}) => {
  sessionStorage.setItem('draft', JSON.stringify(sel));
  go('login');
};

const scrollTo = (id) => (e) => {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView();
};

// next day (from tomorrow, within a week) a doctor consults on
const nextDay = (d) => {
  for (let i = 1; i <= 7; i++) {
    const day = addDays(todayStr(), i);
    if (d.availableDays?.includes(weekday(day))) return day;
  }
  return null;
};

// Public website. props: theme, onTheme()
export default function Home({ theme, onTheme }) {
  const specs = useFetch('/public/specializations', []);
  const doctors = useFetch('/public/doctors', []);
  const stats = useFetch('/public/stats', {});
  const [sel, setSel] = useState({ specialization: '', doctor: '', date: '' });
  const [deptFilter, setDeptFilter] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState('');

  const today = todayStr();
  const docsIn = (id) => doctors.data.filter((d) => !id || d.specialization?._id === id);
  const shownDoctors = docsIn(deptFilter);
  const inToday = (d) => d.availableDays?.includes(weekday(today));
  // the lobby board: doctors consulting today first, then the rest
  const board = [...doctors.data].sort((a, b) => inToday(b) - inToday(a) || (a.specialization?.name || '').localeCompare(b.specialization?.name || ''));
  const onDuty = board.filter(inToday).length;
  const boardRows = showAll ? board : board.slice(0, 8);
  const sundayDepts = [...new Set(doctors.data.filter((d) => d.availableDays?.includes('Sun')).map((d) => d.specialization?.name))].filter(Boolean);

  const book = () => {
    if (!sel.doctor) return setError('Choose a doctor to see their free times');
    setError('');
    startBooking(sel);
  };

  return (
    <div className="site">
      <div className="topstrip">
        <div className="wrap-w">
          <span>
            <Icon name="clock" size={15} /> Outpatient clinics Mon to Sat, 9:00 AM to 5:00 PM
          </span>
          <span>
            <Icon name="pin" size={15} /> Ghodbunder Road, Thane West
          </span>
          <span className="emergency">
            Emergency, 24 hours <b>1800-123-4567</b>
          </span>
        </div>
      </div>

      <nav className="site-nav">
        <div className="wrap-w">
          <Brand />
          <div className="site-links">
            <a href="#opd" onClick={scrollTo('opd')}>Today's clinics</a>
            <a href="#departments" onClick={scrollTo('departments')}>Departments</a>
            <a href="#doctors" onClick={scrollTo('doctors')}>Doctors</a>
            <a href="#visiting" onClick={scrollTo('visiting')}>Visiting</a>
          </div>
          <div className="nav-actions">
            <button className="icon-btn bordered" onClick={onTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            <a className="btn btn-ghost" href="#/login">
              Sign in
            </a>
            <button className="btn btn-primary" onClick={() => startBooking()}>
              Book a visit
            </button>
          </div>
        </div>
      </nav>

      <header className="hero">
        <div className="wrap-w">
          <div>
            <h1>See a specialist at MediCare without waiting in the queue.</h1>
            <p className="hero-lead">
              Book an outpatient visit online, choose the exact time, and walk in when it is your turn. Your prescriptions and bills stay in your
              patient account.
            </p>
            <div className="hero-cta">
              <button className="btn btn-primary btn-lg" onClick={() => startBooking()}>
                Book a visit
              </button>
              <a className="btn btn-ghost btn-lg" href="#/register">
                Register as a new patient
              </a>
            </div>
          </div>
          <div className="hero-facts">
            <div>
              <span>Doctors</span>
              <b>{stats.data.doctors ?? '-'}</b>
            </div>
            <div>
              <span>Departments</span>
              <b>{stats.data.departments ?? '-'}</b>
            </div>
            <div>
              <span>Consultations so far</span>
              <b>{stats.data.completed ?? '-'}</b>
            </div>
          </div>
        </div>
      </header>

      <section className="opd" id="opd">
        <div className="wrap-w">
          <div className="opd-head">
            <h2>Today in the OPD</h2>
            <p>
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}.{' '}
              {doctors.data.length ? `${onDuty} of ${doctors.data.length} doctors consulting.` : ''}
            </p>
          </div>
          <ErrorNote>{doctors.error}</ErrorNote>
          <div className="opd-board" role="table" aria-label="Doctors consulting today">
            <div className="opd-row head" role="row">
              <span className="dept">Department</span>
              <span>Doctor</span>
              <span>Hours today</span>
              <span className="fee">Fee</span>
              <span />
            </div>
            {boardRows.map((d) => {
              const on = inToday(d);
              const next = on ? null : nextDay(d);
              return (
                <div key={d._id} className={`opd-row ${on ? '' : 'off'}`} role="row">
                  <span className="dept">{d.specialization?.name}</span>
                  <span className="doc">
                    {d.name}
                    <small>{d.qualification}</small>
                  </span>
                  <span className="hrs">{on ? '9:00 AM to 4:30 PM' : next ? `Back ${fmtDay(next).toLowerCase() === 'tomorrow' ? 'tomorrow' : weekday(next)}` : 'Not consulting'}</span>
                  <span className="fee">{money(d.fee)}</span>
                  <span className="go">
                    <button className="btn btn-sm" onClick={() => startBooking({ specialization: d.specialization?._id, doctor: d._id })}>
                      Book
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
          {board.length > 8 && (
            <button className="opd-more" onClick={() => setShowAll((s) => !s)}>
              {showAll ? 'Show fewer' : `Show all ${board.length} doctors`}
            </button>
          )}

          <div className="booker" id="book">
            <h3>Find a time</h3>
            <div className="field">
              <label htmlFor="b-dept">Department</label>
              <select id="b-dept" value={sel.specialization} onChange={(e) => setSel({ ...sel, specialization: e.target.value, doctor: '' })}>
                <option value="">Any department</option>
                {specs.data.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="b-doc">Doctor</label>
              <select
                id="b-doc"
                value={sel.doctor}
                onChange={(e) => {
                  setSel({ ...sel, doctor: e.target.value });
                  setError('');
                }}
              >
                <option value="">Choose a doctor</option>
                {docsIn(sel.specialization).map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}, {d.specialization?.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="b-date">Preferred date</label>
              <input id="b-date" type="date" min={today} value={sel.date} onChange={(e) => setSel({ ...sel, date: e.target.value })} />
            </div>
            <button className="btn btn-primary btn-lg" onClick={book}>
              See free times
            </button>
            {error && <div className="notice notice-error booker-error">{error}</div>}
          </div>
        </div>
      </section>

      <section className="section" id="departments">
        <div className="wrap-w">
          <div className="section-head">
            <div>
              <h2>Departments</h2>
              <p>
                {specs.data.length || 'Our'} outpatient departments. Choose one to see the doctors who work there.
              </p>
            </div>
          </div>
          <ErrorNote>{specs.error}</ErrorNote>
          <div className="directory">
            {specs.data.map((s) => {
              const n = docsIn(s._id).length;
              return (
                <button
                  key={s._id}
                  className="dir-row"
                  onClick={() => {
                    setDeptFilter(s._id);
                    document.getElementById('doctors')?.scrollIntoView();
                  }}
                >
                  <Icon name={s.icon} size={24} />
                  <span>
                    <strong>{s.name}</strong>
                    <p>{s.description}</p>
                  </span>
                  <em>
                    {n} doctor{n === 1 ? '' : 's'} <Icon name="arrowRight" size={14} />
                  </em>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section" id="doctors">
        <div className="wrap-w">
          <div className="section-head">
            <div>
              <h2>Doctors</h2>
              <p>Consulting days, fees and experience for every doctor. Book straight into a free slot.</p>
            </div>
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} aria-label="Filter doctors by department" style={{ width: 240 }}>
              <option value="">All departments</option>
              {specs.data.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="cards">
            {shownDoctors.map((d) => (
              <article key={d._id} className="card doc-card">
                <div className="doc-head">
                  <Avatar name={d.name} size="lg" />
                  <div>
                    <strong>{d.name}</strong>
                    <span className="muted">{d.specialization?.name}</span>
                    <span className="small faint">{d.qualification}</span>
                  </div>
                </div>
                <div className="doc-meta">
                  <div>
                    <span>Experience</span>
                    <b>{d.experience} years</b>
                  </div>
                  <div>
                    <span>Fee</span>
                    <b>{money(d.fee)}</b>
                  </div>
                  <div>
                    <span>Today</span>
                    <b style={{ color: inToday(d) ? 'var(--green)' : 'var(--text-3)' }}>{inToday(d) ? 'In' : 'Off'}</b>
                  </div>
                </div>
                <div className="day-dots" aria-label={`Consults on ${d.availableDays?.join(', ')}`}>
                  {DAYS.map((day) => (
                    <span key={day} className={d.availableDays?.includes(day) ? 'on' : ''}>
                      {day.slice(0, 2)}
                    </span>
                  ))}
                </div>
                <button className="btn btn-ghost" onClick={() => startBooking({ specialization: d.specialization?._id, doctor: d._id })}>
                  Book with {d.name.replace(/^Dr\.\s*/, 'Dr ').split(' ').slice(0, 2).join(' ')}
                </button>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="visiting">
        <div className="wrap-w">
          <div className="section-head">
            <div>
              <h2>Before you visit</h2>
              <p>Arrive ten minutes before your time so the front desk can check you in.</p>
            </div>
          </div>
          <div className="visit-grid">
            <div>
              <h3>Clinic hours</h3>
              <ul>
                <li>
                  <b>Mon to Sat</b>, 9:00 AM to 5:00 PM
                </li>
                <li>Closed for lunch 1:00 to 2:00 PM</li>
                {sundayDepts.length > 0 && <li>{sundayDepts.join(', ')} also open on Sunday</li>}
              </ul>
            </div>
            <div>
              <h3>What to bring</h3>
              <ul>
                <li>A photo ID</li>
                <li>Earlier prescriptions and test reports</li>
                <li>The medicines you take now, or a list of them</li>
              </ul>
            </div>
            <div>
              <h3>Getting here</h3>
              <ul>
                <li>Ghodbunder Road, Thane West 400601</li>
                <li>
                  Reception <b>+91 22 4000 1234</b>
                </li>
                <li>care@medicare.hospital</li>
              </ul>
            </div>
            <div className="urgent">
              <h3>
                <Icon name="siren" size={20} /> Emergency
              </h3>
              <span className="num">1800-123-4567</span>
              <ul>
                <li>Casualty and ambulance, 24 hours, every day. No appointment needed.</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="wrap-w">
          <div className="footer-grid">
            <div>
              <Brand />
              <p style={{ maxWidth: 300 }}>A multi-speciality hospital in Thane West, with outpatient clinics six days a week and a 24 hour emergency department.</p>
            </div>
            <div>
              <h4>Departments</h4>
              <ul>
                {specs.data.slice(0, 5).map((s) => (
                  <li key={s._id}>{s.name}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4>Patients</h4>
              <ul>
                <li>
                  <a href="#/login">Sign in</a>
                </li>
                <li>
                  <a href="#/register">Register</a>
                </li>
                <li>
                  <a href="#/login" onClick={(e) => { e.preventDefault(); startBooking(); }}>
                    Book a visit
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4>Contact</h4>
              <ul>
                <li>Ghodbunder Road, Thane West 400601</li>
                <li>Reception +91 22 4000 1234</li>
                <li>Emergency 1800-123-4567</li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} MediCare Hospital & Research Centre</span>
            <span>Web Technology Lab mini project. Sample data, not a real hospital.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
