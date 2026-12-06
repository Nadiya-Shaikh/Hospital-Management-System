import { useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { fmtDateTime, ROLE_LABEL } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { Avatar, Badge, ErrorNote, FormModal, PageHeader, Skeleton, StatCard, useFeedback } from '../../components/ui.jsx';

const ROLE_TONE = { admin: 'violet', doctor: 'teal', receptionist: 'blue' };

export default function Staff({ user }) {
  const { data, loading, error, reload } = useFetch('/users', []);
  const doctors = useFetch('/doctors', []);
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState(null);

  const fields = [
    { name: 'name', label: 'Full name', required: true },
    { name: 'email', label: 'Login email', type: 'email', required: true, pattern: '^\\S+@\\S+\\.\\S+$', message: 'Enter a valid email' },
    {
      name: 'role',
      label: 'Role',
      type: 'select',
      required: true,
      options: [
        { value: 'receptionist', label: 'Receptionist' },
        { value: 'doctor', label: 'Doctor' },
        { value: 'admin', label: 'Administrator' },
      ],
    },
    {
      name: 'doctor',
      label: 'Linked doctor profile',
      type: 'select',
      required: true,
      hidden: (f) => f.role !== 'doctor',
      options: doctors.data.map((d) => ({ value: d._id, label: `${d.name} - ${d.specialization?.name}` })),
      help: 'The doctor will only see their own appointments',
    },
    {
      name: 'password',
      label: editing?._id ? 'Reset password' : 'Password',
      type: 'password',
      required: !editing?._id,
      minLength: 6,
      help: editing?._id ? 'Leave empty to keep the current password' : 'At least 6 characters',
    },
  ];

  const save = async (values) => {
    const body = { ...values };
    if (!body.password) delete body.password;
    if (body.role !== 'doctor') delete body.doctor;
    await api(editing._id ? `/users/${editing._id}` : '/users', { method: editing._id ? 'PUT' : 'POST', body });
    toast(editing._id ? 'Account updated' : 'Staff account created');
    setEditing(null);
    reload();
  };

  const toggle = async (u) => {
    if (u.active && !(await confirm({ title: 'Deactivate account?', message: `${u.name} will not be able to sign in until re-activated.`, confirmText: 'Deactivate', danger: true }))) return;
    try {
      await api(`/users/${u._id}`, { method: 'PUT', body: { active: !u.active } });
      toast(u.active ? 'Account deactivated' : 'Account activated');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const remove = async (u) => {
    if (!(await confirm({ title: 'Delete account?', message: `Permanently delete the login for ${u.name}?`, confirmText: 'Delete', danger: true }))) return;
    try {
      await api(`/users/${u._id}`, { method: 'DELETE' });
      toast('Account deleted');
      reload();
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  const count = (r) => data.filter((u) => u.role === r).length;
  return (
    <>
      <PageHeader title="Staff accounts" subtitle="Who can sign in to the hospital system, and what they can do">
        <button className="btn btn-primary" onClick={() => setEditing({ role: 'receptionist' })}>
          <Icon name="userPlus" size={17} /> Add staff
        </button>
      </PageHeader>
      <div className="figures">
        <StatCard label="Administrators" value={count('admin')} hint="Full access, can delete records" />
        <StatCard label="Doctors" value={count('doctor')} hint="Own schedule, consultations" />
        <StatCard label="Receptionists" value={count('receptionist')} hint="Patients, bookings, billing" />
      </div>
      <ErrorNote onRetry={reload}>{error}</ErrorNote>
      <div className="card table-card">
        {loading && !data.length ? (
          <Skeleton rows={5} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Linked doctor</th>
                  <th>Last sign in</th>
                  <th>Status</th>
                  <th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.map((u) => {
                  const self = u._id === user.id;
                  return (
                    <tr key={u._id}>
                      <td>
                        <div className="cell-main">
                          <Avatar name={u.name} size="sm" />
                          <div>
                            <strong>
                              {u.name} {self && <span className="tag">You</span>}
                            </strong>
                            <span className="cell-sub">{u.email}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Badge tone={ROLE_TONE[u.role]} dot={false}>
                          {ROLE_LABEL[u.role]}
                        </Badge>
                      </td>
                      <td>{u.doctor?.name || <span className="faint">-</span>}</td>
                      <td className="nowrap">{u.lastLogin ? fmtDateTime(u.lastLogin) : <span className="faint">Never</span>}</td>
                      <td>
                        <Badge>{u.active ? 'Active' : 'Inactive'}</Badge>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="icon-btn" aria-label="Edit account" title="Edit" onClick={() => setEditing({ ...u, doctor: u.doctor?._id })}>
                            <Icon name="edit" size={17} />
                          </button>
                          {!self && (
                            <>
                              <button className="icon-btn" aria-label={u.active ? 'Deactivate' : 'Activate'} title={u.active ? 'Deactivate' : 'Activate'} onClick={() => toggle(u)}>
                                <Icon name={u.active ? 'lock' : 'checkCircle'} size={17} />
                              </button>
                              <button className="icon-btn danger" aria-label="Delete account" title="Delete" onClick={() => remove(u)}>
                                <Icon name="trash" size={17} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editing && (
        <FormModal
          title={editing._id ? `Edit ${editing.name}` : 'Add staff account'}
          fields={fields}
          initial={{ ...editing, password: '' }}
          onSubmit={save}
          onClose={() => setEditing(null)}
          submitText={editing._id ? 'Save changes' : 'Create account'}
        />
      )}
    </>
  );
}
