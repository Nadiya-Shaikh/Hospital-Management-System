import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Icon, { DEPT_ICONS } from './Icon.jsx';
import { initials } from '../lib/format';

/* ------------------------------------------------------------------ */
/* Feedback: toasts + confirm dialog, available everywhere via hooks   */
/* ------------------------------------------------------------------ */
const FeedbackContext = createContext(null);

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);

  const toast = useCallback((text, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, text, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  // const ok = await confirm({ title, message, confirmText, danger })
  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), []);
  const close = (answer) => {
    dialog?.resolve(answer);
    setDialog(null);
  };

  return (
    <FeedbackContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <Icon name={t.type === 'error' ? 'alert' : 'checkCircle'} size={18} />
            <span>{t.text}</span>
            <button className="icon-btn sm" aria-label="Dismiss" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}>
              <Icon name="x" size={14} />
            </button>
          </div>
        ))}
      </div>
      {dialog && (
        <Modal title={dialog.title} onClose={() => close(false)} size="sm">
          <div className="confirm">
            <div className={`confirm-icon ${dialog.danger ? 'danger' : ''}`}>
              <Icon name={dialog.danger ? 'alert' : 'info'} size={22} />
            </div>
            <p>{dialog.message}</p>
          </div>
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => close(false)}>
              {dialog.cancelText || 'Cancel'}
            </button>
            <button className={`btn ${dialog.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)} autoFocus>
              {dialog.confirmText || 'Confirm'}
            </button>
          </div>
        </Modal>
      )}
    </FeedbackContext.Provider>
  );
}

export const useFeedback = () => useContext(FeedbackContext);

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */
export function Modal({ title, subtitle, onClose, children, size = 'md', footer }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose; // always call the latest onClose without re-running the effect

  // runs once when the modal opens: focus the first field, Esc closes, page behind stops scrolling
  useEffect(() => {
    // Esc closes only the top-most modal (a modal can open another one, e.g. "register patient")
    const onKey = (e) => {
      const all = document.querySelectorAll('.modal');
      if (e.key === 'Escape' && all[all.length - 1] === ref.current) closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('no-scroll');
    const first = ref.current?.querySelector('input:not([type=checkbox]), select, textarea, button:not(.modal-close)');
    first?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      if (!document.querySelector('.overlay ~ .overlay, .overlay .overlay')) document.body.classList.remove('no-scroll');
    };
  }, []);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
          <button className="icon-btn modal-close" aria-label="Close" onClick={onClose}>
            <Icon name="x" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-actions">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Small display pieces                                                */
/* ------------------------------------------------------------------ */
const AVATAR_TONES = ['teal', 'blue', 'violet', 'amber', 'rose', 'green'];
export function Avatar({ name = '', size = 'md', tone }) {
  const t = tone || AVATAR_TONES[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_TONES.length];
  return (
    <span className={`avatar avatar-${size} tone-${t}`} aria-hidden="true">
      {initials(name) || '?'}
    </span>
  );
}

const STATUS_TONE = {
  Scheduled: 'blue',
  'Checked-in': 'amber',
  Completed: 'green',
  Cancelled: 'gray',
  'No-show': 'red',
  Pending: 'amber',
  Paid: 'green',
  Active: 'green',
  Inactive: 'gray',
};
export function Badge({ children, tone, dot = true }) {
  const t = tone || STATUS_TONE[children] || 'gray';
  return (
    <span className={`badge badge-${t}`}>
      {dot && <span className="badge-dot" />}
      {children}
    </span>
  );
}

export function Spinner({ label = 'Loading' }) {
  return (
    <div className="spinner-wrap" role="status">
      <span className="spinner" />
      <span className="muted">{label}...</span>
    </div>
  );
}

export function Skeleton({ rows = 5 }) {
  return (
    <div className="skeleton" aria-hidden="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton-row" style={{ width: `${92 - (i % 3) * 14}%` }} />
      ))}
    </div>
  );
}

export function EmptyState({ icon = 'search', title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={30} strokeWidth={1.5} />
      </div>
      <strong>{title}</strong>
      {text && <p className="muted">{text}</p>}
      {action}
    </div>
  );
}

export function ErrorNote({ children, onRetry }) {
  if (!children) return null;
  return (
    <div className="notice notice-error" role="alert">
      <Icon name="alert" />
      <span>{children}</span>
      {onRetry && (
        <button className="btn btn-sm btn-ghost" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

// KPI tile. props: label, value, icon, tone, hint, trend (+/- number in %)
// one key figure; sits inside a <div className="figures"> row
export function StatCard({ label, value, hint, trend, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`stat-card ${onClick ? 'clickable' : ''}`} onClick={onClick}>
      <div className="stat-body">
        <span className="stat-label">{label}</span>
        <span className="stat-value">{value}</span>
        {(hint || trend !== undefined) && (
          <span className="stat-hint">
            {trend !== undefined && trend !== null && (
              <span className={`trend ${trend >= 0 ? 'up' : 'down'}`}>
                <Icon name={trend >= 0 ? 'trendUp' : 'trendDown'} size={14} />
                {Math.abs(trend)}%
              </span>
            )}
            {hint}
          </span>
        )}
      </div>
    </Tag>
  );
}

export function PageHeader({ title, subtitle, children, back }) {
  return (
    <div className="page-header">
      <div>
        {back && (
          <a className="back-link" href={back.href}>
            <Icon name="arrowLeft" size={16} /> {back.label}
          </a>
        )}
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </div>
  );
}

// segmented control / tabs. options: [{ value, label, count? }]
export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.icon && <Icon name={o.icon} size={15} />}
          {o.label}
          {o.count !== undefined && <span className="seg-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search...' }) {
  return (
    <label className="search">
      <Icon name="search" size={16} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && (
        <button type="button" className="icon-btn sm" aria-label="Clear search" onClick={() => onChange('')}>
          <Icon name="x" size={14} />
        </button>
      )}
    </label>
  );
}

// client side pagination: returns { page, setPage, pageItems, pages }
export function usePager(items, size = 10) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(items.length / size));
  useEffect(() => {
    if (page > pages) setPage(1);
  }, [page, pages]);
  return { page, setPage, pages, pageItems: items.slice((page - 1) * size, page * size), size, total: items.length };
}

export function Pager({ pager }) {
  const { page, setPage, pages, size, total } = pager;
  if (total <= size) return null;
  return (
    <div className="pager">
      <span className="muted small">
        Showing {(page - 1) * size + 1}-{Math.min(page * size, total)} of {total}
      </span>
      <div className="pager-btns">
        <button className="icon-btn" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Previous page">
          <Icon name="chevronLeft" size={16} />
        </button>
        <span className="small">
          {page} / {pages}
        </span>
        <button className="icon-btn" disabled={page === pages} onClick={() => setPage(page + 1)} aria-label="Next page">
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
    </div>
  );
}

export function InfoRow({ icon, label, children }) {
  return (
    <div className="info-row">
      {icon && <Icon name={icon} size={16} />}
      <span className="muted">{label}</span>
      <strong>{children || '-'}</strong>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Config driven form (used for patients, doctors, departments, staff) */
/* ------------------------------------------------------------------ */
// field: { name, label, type, required, pattern, message, min, max, options, span, placeholder, help }
//   type: text | email | number | password | date | select | textarea | days | toggle | icon
export function validate(fields, form) {
  const errors = {};
  for (const f of fields) {
    if (f.hidden?.(form) || f.type === 'section') continue;
    const v = form[f.name];
    const empty = v === '' || v === undefined || v === null || (Array.isArray(v) && v.length === 0);
    if ((typeof f.required === 'function' ? f.required(form) : f.required) && empty) {
      errors[f.name] = `${f.label} is required`;
    } else if (!empty && f.pattern && !new RegExp(f.pattern).test(v)) {
      errors[f.name] = f.message || `${f.label} is invalid`;
    } else if (!empty && f.type === 'number') {
      const n = Number(v);
      if (Number.isNaN(n)) errors[f.name] = `${f.label} must be a number`;
      else if (f.min !== undefined && n < f.min) errors[f.name] = `${f.label} must be at least ${f.min}`;
      else if (f.max !== undefined && n > f.max) errors[f.name] = `${f.label} must be at most ${f.max}`;
    } else if (!empty && f.minLength && String(v).length < f.minLength) {
      errors[f.name] = `${f.label} must be at least ${f.minLength} characters`;
    }
  }
  return errors;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function FieldInput({ field: f, value, onChange, error }) {
  const id = `f-${f.name}`;
  const common = { id, 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-err` : undefined };
  let input;
  if (f.type === 'select') {
    const opts = (f.options || []).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
    input = (
      <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">{f.placeholder || 'Select...'}</option>
        {opts.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  } else if (f.type === 'textarea') {
    input = <textarea {...common} rows={f.rows || 3} value={value ?? ''} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
  } else if (f.type === 'days') {
    const list = value || [];
    input = (
      <div className="chip-select" role="group" aria-labelledby={`${id}-label`}>
        {DAYS.map((d) => (
          <button
            type="button"
            key={d}
            className={list.includes(d) ? 'on' : ''}
            aria-pressed={list.includes(d)}
            onClick={() => onChange(list.includes(d) ? list.filter((x) => x !== d) : DAYS.filter((x) => list.includes(x) || x === d))}
          >
            {d}
          </button>
        ))}
      </div>
    );
  } else if (f.type === 'icon') {
    input = (
      <div className="icon-select" role="radiogroup" aria-labelledby={`${id}-label`}>
        {DEPT_ICONS.map((k) => (
          <button type="button" key={k} role="radio" aria-checked={value === k} aria-label={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>
            <Icon name={k} size={20} />
          </button>
        ))}
      </div>
    );
  } else if (f.type === 'toggle') {
    input = (
      <label className="switch">
        <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
        <span className="switch-track" />
        <span>{value ? f.on || 'Yes' : f.off || 'No'}</span>
      </label>
    );
  } else {
    input = (
      <input
        {...common}
        type={f.type || 'text'}
        value={value ?? ''}
        min={f.min}
        max={f.max}
        placeholder={f.placeholder}
        inputMode={f.inputMode}
        autoComplete={f.autoComplete || 'off'}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  const required = typeof f.required === 'function' ? f.required({}) : f.required;
  return (
    <div className={`field ${f.span === 2 ? 'span-2' : ''}`}>
      <label htmlFor={id} id={`${id}-label`}>
        {f.label}
        {required && <span className="req"> *</span>}
      </label>
      {input}
      {error ? (
        <span className="field-error" id={`${id}-err`}>
          {error}
        </span>
      ) : (
        f.help && <span className="field-help">{f.help}</span>
      )}
    </div>
  );
}

// Modal with a generated form. props: title, fields, initial, onSubmit(values) (may throw), onClose
export function FormModal({ title, subtitle, fields, initial, onSubmit, onClose, submitText = 'Save', size = 'md' }) {
  const [form, setForm] = useState(() => {
    const start = {};
    fields.forEach((f) => {
      const v = initial?.[f.name];
      start[f.name] = v && typeof v === 'object' && !Array.isArray(v) ? v._id : (v ?? f.default ?? (f.type === 'days' ? [] : ''));
    });
    return start;
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(fields, form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const values = {};
    fields.forEach((f) => {
      if (f.hidden?.(form) || f.type === 'section') return;
      const v = form[f.name];
      values[f.name] = f.type === 'number' && v !== '' ? Number(v) : v === '' ? null : v;
    });
    try {
      setBusy(true);
      setServerError('');
      await onSubmit(values);
    } catch (err) {
      setServerError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose} size={size}>
      <form onSubmit={submit} noValidate>
        <ErrorNote>{serverError}</ErrorNote>
        <div className="form-grid">
          {fields
            .filter((f) => !f.hidden?.(form))
            .map((f) =>
              f.type === 'section' ? (
                <div key={f.name} className="form-section">
                  {f.label}
                </div>
              ) : (
              <FieldInput
                key={f.name}
                field={f}
                value={form[f.name]}
                error={errors[f.name]}
                onChange={(v) => {
                  setForm((s) => ({ ...s, [f.name]: v }));
                  setErrors((s) => ({ ...s, [f.name]: undefined }));
                }}
              />
              )
            )}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving...' : submitText}
          </button>
        </div>
      </form>
    </Modal>
  );
}
