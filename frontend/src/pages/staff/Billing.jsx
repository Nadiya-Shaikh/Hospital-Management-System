import { useMemo, useState } from 'react';
import { api } from '../../api';
import useFetch from '../../lib/useFetch';
import { compactMoney, fmtDate, fmtDay, fmtTime, matches, money, todayStr } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { Avatar, Badge, EmptyState, ErrorNote, PageHeader, Pager, SearchInput, Segmented, Skeleton, StatCard, useFeedback, usePager } from '../../components/ui.jsx';
import { BillForm, InvoiceModal, PayModal } from './billingParts.jsx';

export default function Billing({ user }) {
  const { data: bills, loading, error, reload } = useFetch('/bills', []);
  const completed = useFetch('/appointments?status=Completed', []);
  const { toast, confirm } = useFeedback();
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(null);
  const [showUnbilled, setShowUnbilled] = useState(false);

  const close = () => setModal(null);
  const changed = (msg) => {
    if (msg) toast(msg);
    close();
    reload();
    completed.reload();
  };

  const month = todayStr().slice(0, 7);
  const paid = bills.filter((b) => b.status === 'Paid');
  const pending = bills.filter((b) => b.status === 'Pending');
  const sum = (list) => list.reduce((s, b) => s + b.total, 0);
  const paidMonth = paid.filter((b) => b.paidAt && new Date(b.paidAt).toLocaleDateString('en-CA').slice(0, 7) === month);
  const paidToday = paid.filter((b) => b.paidAt && new Date(b.paidAt).toLocaleDateString('en-CA') === todayStr());

  // completed visits that have no invoice yet
  const billedIds = new Set(bills.map((b) => b.appointment?._id).filter(Boolean));
  const unbilled = completed.data.filter((a) => !billedIds.has(a._id)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

  const rows = useMemo(
    () =>
      bills.filter(
        (b) => (status === 'all' || b.status === status) && matches(b, q, ['invoiceNo', 'patient.name', 'patient.code', 'appointment.doctor.name'])
      ),
    [bills, status, q]
  );
  const pager = usePager(rows, 12);

  const remove = async (b) => {
    if (!(await confirm({ title: 'Delete invoice?', message: `Delete ${b.invoiceNo} for ${b.patient?.name}?`, confirmText: 'Delete', danger: true }))) return;
    try {
      await api(`/bills/${b._id}`, { method: 'DELETE' });
      changed('Invoice deleted');
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  return (
    <>
      <PageHeader title="Billing" subtitle="Invoices, payments and outstanding dues">
        <button className="btn btn-primary" onClick={() => setModal({ kind: 'new' })}>
          <Icon name="plus" size={17} /> New invoice
        </button>
      </PageHeader>

      <div className="figures">
        <StatCard label="Collected this month" value={compactMoney(sum(paidMonth))} hint={`${paidMonth.length} payments`} />
        <StatCard label="Collected today" value={money(sum(paidToday))} hint={`${paidToday.length} payments`} />
        <StatCard label="Outstanding" value={compactMoney(sum(pending))} hint={`${pending.length} unpaid invoices`} onClick={() => setStatus('Pending')} />
        <StatCard label="Visits to bill" value={unbilled.length} hint="Completed, no invoice yet" onClick={() => setShowUnbilled(true)} />
      </div>

      {unbilled.length > 0 && (
        <div className="card">
          <div className="card-head" style={{ paddingBottom: showUnbilled ? 0 : 18 }}>
            <div className="row">
              <Icon name="alert" size={20} className="text-red" />
              <div>
                <h2>{unbilled.length} completed visits are not billed yet</h2>
                <p className="muted">Create invoices so no consultation goes uncharged.</p>
              </div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => setShowUnbilled((s) => !s)}>
              {showUnbilled ? 'Hide' : 'Show visits'} <Icon name="chevronDown" size={15} />
            </button>
          </div>
          {showUnbilled && (
            <div className="card-body" style={{ padding: '12px 0 4px' }}>
              <div className="list">
                {unbilled.slice(0, 8).map((a) => (
                  <div key={a._id} className="list-item">
                    <Avatar name={a.patient?.name} size="sm" />
                    <div className="grow">
                      <strong>{a.patient?.name}</strong>
                      <span className="cell-sub">
                        {fmtDay(a.date)}, {fmtTime(a.time)}, {a.doctor?.name}, fee {money(a.doctor?.fee)}
                      </span>
                    </div>
                    <button className="btn btn-soft btn-sm" onClick={() => setModal({ kind: 'new', appointment: a })}>
                      <Icon name="receipt" size={15} /> Create invoice
                    </button>
                  </div>
                ))}
                {unbilled.length > 8 && <p className="muted small" style={{ padding: '8px 20px 12px' }}>and {unbilled.length - 8} more...</p>}
              </div>
            </div>
          )}
        </div>
      )}

      <ErrorNote onRetry={reload}>{error}</ErrorNote>

      <div className="card table-card">
        <div className="toolbar">
          <Segmented
            label="Payment status"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'all', label: 'All', count: bills.length },
              { value: 'Pending', label: 'Pending', count: pending.length },
              { value: 'Paid', label: 'Paid', count: paid.length },
            ]}
          />
          <div className="grow" />
          <SearchInput value={q} onChange={setQ} placeholder="Search invoice, patient..." />
        </div>
        {loading && !bills.length ? (
          <Skeleton rows={8} />
        ) : rows.length === 0 ? (
          <EmptyState icon="receipt" title="No invoices found" text={q ? 'Try a different search.' : 'Invoices you create will appear here.'} />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Patient</th>
                    <th>Visit</th>
                    <th className="right">Amount</th>
                    <th>Status</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pager.pageItems.map((b) => (
                    <tr key={b._id} className="clickable" onClick={() => setModal({ kind: 'view', bill: b })}>
                      <td>
                        <div className="cell-main">
                          <div>
                            <strong className="mono">{b.invoiceNo}</strong>
                            <span className="cell-sub">{fmtDate(b.createdAt)}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="cell-main">
                          <Avatar name={b.patient?.name} size="sm" />
                          <div>
                            <strong>{b.patient?.name}</strong>
                            <span className="cell-sub">{b.patient?.code}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        {b.appointment ? (
                          <div className="cell-main">
                            <div>
                              <span>{b.appointment.doctor?.name}</span>
                              <span className="cell-sub">{fmtDate(b.appointment.date)}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="faint">-</span>
                        )}
                      </td>
                      <td className="right">
                        <strong className="mono">{money(b.total)}</strong>
                        <div className="cell-sub">{b.items.length} item{b.items.length === 1 ? '' : 's'}</div>
                      </td>
                      <td>
                        <Badge>{b.status}</Badge>
                        {b.status === 'Paid' && <div className="cell-sub">{b.paymentMethod}</div>}
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="row-actions">
                          {b.status === 'Pending' && (
                            <button className="btn btn-soft btn-sm" onClick={() => setModal({ kind: 'pay', bill: b })}>
                              Collect
                            </button>
                          )}
                          <button className="icon-btn" title="View / print" aria-label="View invoice" onClick={() => setModal({ kind: 'view', bill: b })}>
                            <Icon name="printer" size={17} />
                          </button>
                          <button className="icon-btn" title="Edit" aria-label="Edit invoice" onClick={() => setModal({ kind: 'edit', bill: b })}>
                            <Icon name="edit" size={17} />
                          </button>
                          {user.role === 'admin' && (
                            <button className="icon-btn danger" title="Delete" aria-label="Delete invoice" onClick={() => remove(b)}>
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

      {modal?.kind === 'new' && (
        <BillForm preset={modal.appointment ? { appointment: modal.appointment } : {}} onClose={close} onSaved={(b) => changed(`Invoice ${b.invoiceNo} created`)} />
      )}
      {modal?.kind === 'edit' && <BillForm bill={modal.bill} onClose={close} onSaved={() => changed('Invoice updated')} />}
      {modal?.kind === 'view' && <InvoiceModal bill={modal.bill} onClose={close} onPay={() => setModal({ kind: 'pay', bill: modal.bill })} />}
      {modal?.kind === 'pay' && <PayModal bill={modal.bill} onClose={close} onSaved={() => changed()} />}
    </>
  );
}
