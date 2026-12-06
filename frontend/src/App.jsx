import { useEffect, useState } from 'react';
import { api } from './api';
import useRoute, { go } from './lib/useRoute';
import { FeedbackProvider } from './components/ui.jsx';
import Shell from './components/Shell.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/staff/Dashboard.jsx';
import Appointments from './pages/staff/Appointments.jsx';
import Patients from './pages/staff/Patients.jsx';
import PatientProfile from './pages/staff/PatientProfile.jsx';
import Doctors from './pages/staff/Doctors.jsx';
import Departments from './pages/staff/Departments.jsx';
import Billing from './pages/staff/Billing.jsx';
import Staff from './pages/staff/Staff.jsx';
import PortalHome from './pages/portal/PortalHome.jsx';
import Book from './pages/portal/Book.jsx';
import MyAppointments from './pages/portal/MyAppointments.jsx';
import MyBills from './pages/portal/MyBills.jsx';
import Profile from './pages/portal/Profile.jsx';

// which pages each role can open (the server enforces the same rules)
const STAFF_NAV = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Overview', roles: ['admin', 'receptionist', 'doctor'] },
  { key: 'appointments', label: 'Appointments', icon: 'calendar', group: 'Clinical', roles: ['admin', 'receptionist', 'doctor'] },
  { key: 'patients', label: 'Patients', icon: 'users', group: 'Clinical', roles: ['admin', 'receptionist', 'doctor'] },
  { key: 'doctors', label: 'Doctors', icon: 'stethoscope', group: 'Hospital', roles: ['admin', 'receptionist'] },
  { key: 'departments', label: 'Departments', icon: 'layers', group: 'Hospital', roles: ['admin', 'receptionist'] },
  { key: 'billing', label: 'Billing', icon: 'receipt', group: 'Finance', roles: ['admin', 'receptionist'] },
  { key: 'staff', label: 'Staff accounts', icon: 'shield', group: 'Administration', roles: ['admin'] },
];

const PATIENT_NAV = [
  { key: 'home', label: 'Overview', icon: 'dashboard' },
  { key: 'book', label: 'Book appointment', icon: 'calendarPlus' },
  { key: 'appointments', label: 'My appointments', icon: 'calendar' },
  { key: 'bills', label: 'Bills & payments', icon: 'receipt' },
  { key: 'profile', label: 'My profile', icon: 'user' },
];

// read the saved login safely (a corrupted value must not crash the whole app)
const savedUser = () => {
  try {
    return localStorage.getItem('token') ? JSON.parse(localStorage.getItem('user') || 'null') : null;
  } catch {
    return null;
  }
};

const initialTheme = () =>
  localStorage.getItem('theme') || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

export default function App() {
  const [user, setUser] = useState(savedUser);
  const [theme, setTheme] = useState(initialTheme);
  const [page, param] = useRoute();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  // refresh the saved user from the server once (name / role may have changed)
  useEffect(() => {
    if (!user) return;
    api('/auth/me')
      .then((u) => {
        localStorage.setItem('user', JSON.stringify(u));
        setUser(u);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // api.js fires this when the server says the token is invalid or expired
  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      go('login');
    };
    window.addEventListener('auth-expired', onExpired);
    return () => window.removeEventListener('auth-expired', onExpired);
  }, []);

  const handleLogin = (u, token) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(u));
    setUser(u);
    const draft = sessionStorage.getItem('draft');
    go(u.role === 'patient' ? (draft ? 'book' : 'home') : 'dashboard');
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('draft');
    setUser(null);
    go('');
  };

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  let content;
  if (!user) {
    // 1. visitor: public website, login and registration
    content =
      page === 'login' || page === 'register' ? (
        <Login mode={page} onLogin={handleLogin} />
      ) : (
        <Home theme={theme} onTheme={toggleTheme} />
      );
  } else if (user.role === 'patient') {
    // 2. patient portal
    const active = PATIENT_NAV.some((n) => n.key === page) ? page : 'home';
    const pages = {
      home: <PortalHome user={user} />,
      book: <Book />,
      appointments: <MyAppointments />,
      bills: <MyBills />,
      profile: <Profile user={user} onNameChange={(name) => setUser((u) => ({ ...u, name }))} />,
    };
    content = (
      <Shell nav={PATIENT_NAV} active={active} user={user} theme={theme} onTheme={toggleTheme} onLogout={logout}>
        {pages[active]}
      </Shell>
    );
  } else {
    // 3. hospital staff
    const nav = STAFF_NAV.filter((n) => n.roles.includes(user.role));
    const active = nav.some((n) => n.key === page) ? page : 'dashboard';
    const pages = {
      dashboard: <Dashboard user={user} />,
      appointments: <Appointments user={user} />,
      patients: param ? <PatientProfile id={param} user={user} /> : <Patients user={user} />,
      doctors: <Doctors user={user} />,
      departments: <Departments user={user} />,
      billing: <Billing user={user} />,
      staff: <Staff user={user} />,
    };
    content = (
      <Shell nav={nav} active={active} user={user} theme={theme} onTheme={toggleTheme} onLogout={logout}>
        {/* key makes React remount the page, so every page starts with fresh state */}
        <div key={`${active}/${param || ''}`} className="stack">
          {pages[active]}
        </div>
      </Shell>
    );
  }

  return <FeedbackProvider>{content}</FeedbackProvider>;
}
