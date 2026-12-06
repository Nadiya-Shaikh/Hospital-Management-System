import { useMemo, useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { go } from '../../lib/useRoute';
import { fmtDate, matches } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { Avatar, EmptyState, ErrorNote, FormModal, PageHeader, Pager, SearchInput, Skeleton, StatCard, useFeedback, usePager } from '../../components/ui.jsx';
import { BLOOD, PATIENT_FIELDS } from './patientFields.js';

export default function Patients({ user }) {
  const { data, loading, error, reload } = useFetch('/patients', []);
  const { toast, confirm } = useFeedback();
  const [q, setQ] = useState('');
  const [gender, setGender] = useState('');
  const [blood, setBlood] = useState('');
  const [sort, setSort] = useState('new');
  const [editing, setEditing] = useState(null); // null | {} (new) | patient

  const rows = useMemo(() => {
    const list = data.filter(
      (p) => (!gender || p.gender === gender) && (!blood || p.bloodGroup === blood) && matches(p, q, ['name', 'code', 'phone', 'email', 'address'])
    );
    const by = {
      new: (a, b) => b.createdAt.localeCompare(a.createdAt),
      name: (a, b) => a.name.localeCompare(b.name),
      age: (a, b) => b.age - a.age,
    }[sort];
    return [...list].sort(by);
  }, [data, q, gender, blood, sort]);
  const pager = usePager(rows, 12);

  const monthStart = new Date().toLocaleDateString('en-CA').slice(0, 7);
  const newThisMonth = data.filter((p) => p.createdAt?.slice(0, 7) === monthStart).length;
  const withAlerts = data.filter((p) => p.allergies || p.conditions).length;

  const save = async (values) => {
    const saved = await api(editing._id ? `/patients/${editing._id}` : '/patients', { method: editing._id ? 'PUT' : 'POST', body: values });
    toast(editing._id ? 'Patient updated' : `Patient registered with ID ${saved.code}`);
    setEditing(null);
    reload();
  };

  const remove = async (p) => {
    if (!(await confirm({ title: 'Delete patient?', message: `Delete ${p.name} (${p.code})? This cannot be undone.`, confirmText: 'Delete', danger: true }))) return;
    try {
      await api(`/patients/${p._id}`, { method: 'DELETE' });
      toast('Patient deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Patients" subtitle="Registered patients and their medical files">
        <button className="btn btn-primary" onClick={() => setEditing({})}>
          <Icon name="userPlus" size={17} /> Register patient
        </button>
      </PageHeader>

      <div className="figures">
        <StatCard label="Total patients" value={data.length} />
        <StatCard label="New this month" value={newThisMonth} />
        <StatCard label="With allergies / conditions" value={withAlerts} />
      </div>

      <ErrorNote onRetry={reload}>{error}</ErrorNote>

      <div className="card table-card">
        <div className="toolbar">
          <SearchInput value={q} onChange={setQ} placeholder="Search name, ID, phone..." />
          <select value={gender} onChange={(e) => setGender(e.target.value)} aria-label="Filter by gender">
            <option value="">All genders</option>
            <option>Male</option>
            <option>Female</option>
            <option>Other</option>
          </select>
          <select value={blood} onChange={(e) => setBlood(e.target.value)} aria-label="Filter by blood group">
            <option value="">All blood groups</option>
            {BLOOD.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
          <div className="grow" />
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            <option value="new">Newest first</option>
            <option value="name">Name A-Z</option>
            <option value="age">Oldest age first</option>
          </select>
        </div>

        {loading && !data.length ? (
          <Skeleton rows={8} />
        ) : rows.length === 0 ? (
          <EmptyState icon="users" title="No patients found" text={q ? 'Try a different search.' : 'Register the first patient to get started.'} />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Age / gender</th>
                    <th>Contact</th>
                    <th>Blood</th>
                    <th>Medical alerts</th>
                    <th>Registered</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((p) => (
                    <tr key={p._id} className="clickable" onClick={() => go(`patients/${p._id}`)}>
                      <td>
                        <div className="cell-main">
                          <Avatar name={p.name} size="sm" />
                          <div>
                            <strong>{p.name}</strong>
                            <span className="cell-sub mono">{p.code}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        {p.age} yrs, {p.gender}
                      </td>
                      <td>
                        <div className="cell-main">
                          <div>
                            <span className="mono">{p.phone}</span>
                            <span className="cell-sub">{p.email || '-'}</span>
                          </div>
                        </div>
                      </td>
                      <td>{p.bloodGroup ? <span className="tag">{p.bloodGroup}</span> : <span className="faint">-</span>}</td>
                      <td>
                        <div className="row wrap" style={{ gap: 4 }}>
                          {p.allergies && <span className="tag tag-danger">Allergy: {p.allergies}</span>}
                          {p.conditions && <span className="tag">{p.conditions}</span>}
                          {!p.allergies && !p.conditions && <span className="faint">None</span>}
                        </div>
                      </td>
                      <td className="nowrap">{fmtDate(p.createdAt)}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="row-actions">
                          <button className="icon-btn" title="Open file" aria-label="Open patient file" onClick={() => go(`patients/${p._id}`)}>
                            <Icon name="eye" size={17} />
                          </button>
                          <button className="icon-btn" title="Edit" aria-label="Edit patient" onClick={() => setEditing(p)}>
                            <Icon name="edit" size={17} />
                          </button>
                          {user.role === 'admin' && (
                            <button className="icon-btn danger" title="Delete" aria-label="Delete patient" onClick={() => remove(p)}>
                              <Icon name="trash" size={17} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager pager={pager} />
          </>
        )}
      </div>

      {editing && (
        <FormModal
          title={editing._id ? `Edit ${editing.name}` : 'Register new patient'}
          subtitle={editing._id ? editing.code : 'A patient ID is generated automatically'}
          fields={PATIENT_FIELDS}
          initial={editing}
          onSubmit={save}
          onClose={() => setEditing(null)}
          submitText={editing._id ? 'Save changes' : 'Register patient'}
        />
      )}
    </>
  );
}
