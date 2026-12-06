import { useState } from 'react';
import { api } from '../api';
import Icon from '../components/Icon.jsx';
import Brand from '../components/Brand.jsx';
import { ErrorNote, FieldInput, validate } from '../components/ui.jsx';

const DEMO = [
  { role: 'Patient', email: 'patient@hospital.com', password: 'patient123' },
  { role: 'Admin', email: 'admin@hospital.com', password: 'admin123' },
  { role: 'Doctor', email: 'doctor@hospital.com', password: 'doctor123' },
  { role: 'Reception', email: 'reception@hospital.com', password: 'staff123' },
];

const REGISTER_FIELDS = [
  { name: 'name', label: 'Full name', required: true, span: 2, autoComplete: 'name' },
  { name: 'phone', label: 'Mobile number', required: true, pattern: '^\\d{10}$', message: 'Enter a 10 digit mobile number', inputMode: 'numeric' },
  { name: 'age', label: 'Age', type: 'number', required: true, min: 0, max: 120 },
  { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'], required: true },
  { name: 'bloodGroup', label: 'Blood group', type: 'select', options: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], placeholder: 'Not sure' },
];

// props: mode 'login' | 'register', onLogin(user, token)
export default function Login({ mode, onLogin }) {
  const isLogin = mode !== 'register';
  const [form, setForm] = useState({ email: '', password: '', name: '', phone: '', age: '', gender: '', bloodGroup: '' });
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const fields = [
      { name: 'email', label: 'Email', required: true, pattern: '^\\S+@\\S+\\.\\S+$', message: 'Enter a valid email address' },
      { name: 'password', label: 'Password', required: true, minLength: isLogin ? 0 : 6 },
      ...(isLogin ? [] : REGISTER_FIELDS),
    ];
    const errs = validate(fields, form);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    try {
      setBusy(true);
      const body = isLogin ? { email: form.email, password: form.password } : { ...form, age: Number(form.age) };
      const data = await api(`/auth/${isLogin ? 'login' : 'register'}`, { method: 'POST', body });
      onLogin(data.user, data.token);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <section className="auth-art">
        <Brand />
        <div>
          <h2>Appointments, records and bills for MediCare Hospital.</h2>
          <p>Patients book visits and see their prescriptions. Doctors and the front desk run the day from here.</p>
        </div>
        <dl className="notice-board">
          <div>
            <dt>Outpatient clinics</dt>
            <dd style={{ margin: 0 }}>
              <b>Mon to Sat, 9:00 AM to 5:00 PM</b>
              <br />
              <span>Closed for lunch 1:00 to 2:00 PM. Some clinics open on Sunday.</span>
            </dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd style={{ margin: 0 }}>Ghodbunder Road, Thane West 400601</dd>
          </div>
          <div className="urgent">
            <dt>
              <span>Emergency</span>
            </dt>
            <dd style={{ margin: 0 }}>
              <b>1800-123-4567</b>
              <br />
              <span style={{ fontWeight: 400 }}>Casualty and ambulance, 24 hours</span>
            </dd>
          </div>
        </dl>
      </section>

      <section className="auth-form-wrap">
        <div className="auth-form">
          <a className="back-link" href="#/">
            <Icon name="arrowLeft" size={16} /> Back to website
          </a>
          <h1>{isLogin ? 'Sign in' : 'Register as a patient'}</h1>
          <p className="muted">{isLogin ? 'Patients and hospital staff use the same sign-in.' : 'You can book a visit as soon as your account is ready.'}</p>

          <ErrorNote>{error}</ErrorNote>

          <form onSubmit={submit} noValidate>
            {!isLogin && <FieldInput field={REGISTER_FIELDS[0]} value={form.name} error={errors.name} onChange={(v) => set('name', v)} />}
            <FieldInput
              field={{ name: 'email', label: 'Email address', type: 'email', autoComplete: 'email', placeholder: 'you@example.com' }}
              value={form.email}
              error={errors.email}
              onChange={(v) => set('email', v)}
            />
            <div className="field">
              <label htmlFor="f-password">Password</label>
              <div className="pw-wrap">
                <input
                  id="f-password"
                  type={showPw ? 'text' : 'password'}
                  value={form.password}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  aria-invalid={Boolean(errors.password)}
                  onChange={(e) => set('password', e.target.value)}
                />
                <button type="button" className="icon-btn" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Hide password' : 'Show password'}>
                  <Icon name={showPw ? 'x' : 'eye'} size={17} />
                </button>
              </div>
              {errors.password && <span className="field-error">{errors.password}</span>}
            </div>
            {!isLogin && (
              <div className="form-grid">
                {REGISTER_FIELDS.slice(1).map((f) => (
                  <FieldInput key={f.name} field={f} value={form[f.name]} error={errors[f.name]} onChange={(v) => set(f.name, v)} />
                ))}
              </div>
            )}
            <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>
              {busy ? 'Please wait...' : isLogin ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <p className="auth-switch">
            {isLogin ? 'New patient? ' : 'Already registered? '}
            <a href={isLogin ? '#/register' : '#/login'}>{isLogin ? 'Create an account' : 'Sign in'}</a>
          </p>

          {isLogin && (
            <div className="demo-box">
              <h2>Demo accounts</h2>
              <p>Sample logins for the lab demo. Choose one to fill in the form.</p>
              <div className="demo-list">
                {DEMO.map((d) => (
                  <button
                    key={d.role}
                    type="button"
                    onClick={() => {
                      setForm((f) => ({ ...f, email: d.email, password: d.password }));
                      setErrors({});
                      setError('');
                    }}
                  >
                    <b>{d.role}</b>
                    <span>{d.email}</span>
                    <em>Use</em>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
