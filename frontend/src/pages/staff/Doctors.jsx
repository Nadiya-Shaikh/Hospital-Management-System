import { useMemo, useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { matches, money } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { Avatar, EmptyState, ErrorNote, FormModal, PageHeader, SearchInput, Segmented, Skeleton, useFeedback } from '../../components/ui.jsx';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const phone = { pattern: '^\\d{10}$', message: 'Phone must be exactly 10 digits', inputMode: 'numeric' };

const doctorFields = (specs) => [
  { name: 's1', type: 'section', label: 'Profile' },
  { name: 'name', label: 'Doctor name', required: true, placeholder: 'Dr. Full Name' },
  { name: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'] },
  { name: 'qualification', label: 'Qualification', placeholder: 'MBBS, MD (Medicine)', span: 2 },
  { name: 'specialization', label: 'Department', type: 'select', required: true, options: specs.map((s) => ({ value: s._id, label: s.name })) },
  { name: 'experience', label: 'Experience (years)', type: 'number', min: 0, max: 60 },
  { name: 'phone', label: 'Phone', required: true, ...phone },
  { name: 'email', label: 'Email', type: 'email', pattern: '^\\S+@\\S+\\.\\S+$', message: 'Enter a valid email' },
  { name: 's2', type: 'section', label: 'Consultation' },
  { name: 'fee', label: 'Consultation fee (₹)', type: 'number', required: true, min: 0 },
  { name: 'active', label: 'Accepting appointments', type: 'toggle', on: 'Active', off: 'Inactive', default: true },
  { name: 'availableDays', label: 'Consulting days', type: 'days', required: true, span: 2, default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] },
  { name: 'bio', label: 'Short bio', type: 'textarea', span: 2, rows: 2 },
];

export default function Doctors({ user }) {
  const { data, loading, error, reload } = useFetch('/doctors', []);
  const specs = useFetch('/specializations', []);
  const { toast, confirm } = useFeedback();
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [state, setState] = useState('all');
  const [editing, setEditing] = useState(null);
  const isAdmin = user.role === 'admin';

  const rows = useMemo(
    () =>
      data.filter(
        (d) =>
          (!dept || d.specialization?._id === dept) &&
          (state === 'all' || (state === 'active') === d.active) &&
          matches(d, q, ['name', 'qualification', 'specialization.name', 'phone'])
      ),
    [data, q, dept, state]
  );

  const save = async (values) => {
    await api(editing._id ? `/doctors/${editing._id}` : '/doctors', { method: editing._id ? 'PUT' : 'POST', body: values });
    toast(editing._id ? 'Doctor updated' : 'Doctor added');
    setEditing(null);
    reload();
  };

  const remove = async (d) => {
    if (!(await confirm({ title: 'Delete doctor?', message: `Delete ${d.name}? Doctors with appointments cannot be deleted - mark them inactive instead.`, confirmText: 'Delete', danger: true }))) return;
    try {
      await api(`/doctors/${d._id}`, { method: 'DELETE' });
      toast('Doctor deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Doctors" subtitle={`${data.filter((d) => d.active).length} active doctors across ${specs.data.length} departments`}>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setEditing({})}>
            <Icon name="plus" size={17} /> Add doctor
          </button>
        )}
      </PageHeader>
      <ErrorNote onRetry={reload}>{error}</ErrorNote>

      <div className="card">
        <div className="toolbar" style={{ borderBottom: 0 }}>
          <SearchInput value={q} onChange={setQ} placeholder="Search doctors..." />
          <select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Filter by department">
            <option value="">All departments</option>
            {specs.data.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
          <div className="grow" />
          <Segmented
            label="Status"
            value={state}
            onChange={setState}
            options={[
              { value: 'all', label: 'All' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
        </div>
      </div>

      {loading && !data.length ? (
        <div className="card">
          <Skeleton rows={6} />
        </div>
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState icon="stethoscope" title="No doctors found" text="Try another search or department." />
        </div>
      ) : (
        <div className="cards">
          {rows.map((d) => (
            <article key={d._id} className={`card doc-card ${d.active ? '' : 'inactive'}`}>
              <div className="doc-head">
                <Avatar name={d.name} size="lg" />
                <div>
                  <strong>{d.name}</strong>
                  <span className="small muted">{d.qualification || '-'}</span>
                  <div className="row" style={{ gap: 6, marginTop: 4 }}>
                    <span className="badge badge-teal">{d.specialization?.name}</span>
                    {!d.active && <span className="badge badge-gray">Inactive</span>}
                  </div>
                </div>
              </div>
              <div className="doc-meta">
                <div>
                  <span>Experience</span>
                  <b>{d.experience} yrs</b>
                </div>
                <div>
                  <span>Fee</span>
                  <b>{money(d.fee)}</b>
                </div>
                <div>
                  <span>Phone</span>
                  <b className="small">{d.phone}</b>
                </div>
              </div>
              <div className="day-dots" aria-label={`Consults on ${d.availableDays?.join(', ')}`}>
                {DAYS.map((day) => (
                  <span key={day} className={d.availableDays?.includes(day) ? 'on' : ''}>
                    {day.slice(0, 2)}
                  </span>
                ))}
              </div>
              {d.bio && <p className="small muted">{d.bio}</p>}
              {isAdmin && (
                <div className="doc-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => setEditing(d)}>
                    <Icon name="edit" size={15} /> Edit
                  </button>
                  <button className="icon-btn danger bordered" aria-label={`Delete ${d.name}`} onClick={() => remove(d)}>
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {editing && (
        <FormModal
          title={editing._id ? `Edit ${editing.name}` : 'Add doctor'}
          fields={doctorFields(specs.data)}
          initial={editing}
          onSubmit={save}
          onClose={() => setEditing(null)}
          size="lg"
          submitText={editing._id ? 'Save changes' : 'Add doctor'}
        />
      )}
    </>
  );
}
