import { useState } from 'react';
import useFetch from '../../lib/useFetch';
import { fmtDate, money } from '../../lib/format';
import Icon from '../../components/Icon.jsx';
import { Badge, EmptyState, ErrorNote, PageHeader, Skeleton, StatCard } from '../../components/ui.jsx';
import { InvoiceModal } from '../staff/billingParts.jsx';

export default function MyBills() {
  const { data, loading, error, reload } = useFetch('/portal/bills', []);
  const [open, setOpen] = useState(null);
  const sum = (s) => data.filter((b) => b.status === s).reduce((t, b) => t + b.total, 0);

  return (
    <>
      <PageHeader title="Bills & payments" subtitle="Download invoices for your records or insurance claims" />
      <div className="figures">
        <StatCard label="Amount due" value={money(sum('Pending'))} hint="Pay at the billing counter" />
        <StatCard label="Total paid" value={money(sum('Paid'))} />
        <StatCard label="Invoices" value={data.length} />
      </div>
      <ErrorNote onRetry={reload}>{error}</ErrorNote>
      <div className="card table-card">
        {loading && !data.length ? (
          <Skeleton rows={5} />
        ) : data.length === 0 ? (
          <EmptyState icon="receipt" title="No bills yet" text="Invoices from your visits will appear here." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Visit</th>
                  <th className="right">Amount</th>
                  <th>Status</th>
                  <th className="right" />
                </tr>
              </thead>
              <tbody>
                {data.map((b) => (
                  <tr key={b._id} className="clickable" onClick={() => setOpen(b)}>
                    <td>
                      <strong className="mono">{b.invoiceNo}</strong>
                      <div className="cell-sub">{fmtDate(b.createdAt)}</div>
                    </td>
                    <td>
                      {b.appointment ? (
                        <>
                          {b.appointment.doctor?.name}
                          <div className="cell-sub">{fmtDate(b.appointment.date)}</div>
                        </>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="right mono">
                      <strong>{money(b.total)}</strong>
                    </td>
                    <td>
                      <Badge>{b.status}</Badge>
                    </td>
                    <td className="right">
                      <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); setOpen(b); }}>
                        <Icon name="printer" size={15} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {open && <InvoiceModal bill={open} onClose={() => setOpen(null)} />}
    </>
  );
}
