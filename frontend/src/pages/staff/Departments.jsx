import { useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import Icon from '../../components/Icon.jsx';
import { Avatar, EmptyState, ErrorNote, FormModal, PageHeader, Skeleton, useFeedback } from '../../components/ui.jsx';

const FIELDS = [
  { name: 'name', label: 'Department name', required: true, span: 2 },
  { name: 'description', label: 'Description', type: 'textarea', span: 2, rows: 2 },
  { name: 'icon', label: 'Icon', type: 'icon', span: 2, default: 'stethoscope' },
];

export default function Departments({ user }) {
  const { data, loading, error, reload } = useFetch('/specializations', []);
  const doctors = useFetch('/doctors', []);
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState(null);
  const isAdmin = user.role === 'admin';

  const save = async (values) => {
    await api(editing._id ? `/specializations/${editing._id}` : '/specializations', { method: editing._id ? 'PUT' : 'POST', body: values });
    toast(editing._id ? 'Department updated' : 'Department added');
    setEditing(null);
    reload();
  };

  const remove = async (s) => {
    if (!(await confirm({ title: 'Delete department?', message: `Delete ${s.name}? Departments that still have doctors cannot be deleted.`, confirmText: 'Delete', danger: true }))) return;
    try {
      await api(`/specializations/${s._id}`, { method: 'DELETE' });
      toast('Department deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Departments" subtitle="Specialities offered by the hospital">
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setEditing({})}>
            <Icon name="plus" size={17} /> Add department
          </button>
        )}
      </PageHeader>
      <ErrorNote onRetry={reload}>{error}</ErrorNote>
      {loading && !data.length ? (
        <div className="card">
          <Skeleton rows={6} />
        </div>
      ) : data.length === 0 ? (
        <div className="card">
          <EmptyState icon="layers" title="No departments yet" />
        </div>
      ) : (
        <div className="cards">
          {data.map((s) => {
            const docs = doctors.data.filter((d) => d.specialization?._id === s._id);
            return (
              <article key={s._id} className="card dept-card">
                <div className="row-between">
                  <span className="dept-icon">
                    <Icon name={s.icon} size={24} />
                  </span>
                  {isAdmin && (
                    <div className="row" style={{ gap: 2 }}>
                      <button className="icon-btn" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>
                        <Icon name="edit" size={16} />
                      </button>
                      <button className="icon-btn danger" aria-label={`Delete ${s.name}`} onClick={() => remove(s)}>
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  )}
                </div>
                <h3>{s.name}</h3>
                <p className="muted">{s.description || 'No description'}</p>
                <div className="dept-foot">
                  <div className="avatar-stack">
                    {docs.slice(0, 4).map((d) => (
                      <Avatar key={d._id} name={d.name} size="xs" />
                    ))}
                  </div>
                  <span className="small muted">
                    {docs.length} doctor{docs.length === 1 ? '' : 's'}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {editing && (
        <FormModal
          title={editing._id ? `Edit ${editing.name}` : 'Add department'}
          fields={FIELDS}
          initial={editing}
          onSubmit={save}
          onClose={() => setEditing(null)}
          submitText={editing._id ? 'Save changes' : 'Add department'}
        />
      )}
    </>
  );
}
