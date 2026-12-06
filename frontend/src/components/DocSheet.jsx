// A4 letterhead page shared by the invoice and the prescription.
// On screen it is drawn as a sheet of paper; when printed it fills one A4 page exactly.
export const HOSPITAL = {
  name: 'MediCare Hospital & Research Centre',
  address: 'Ghodbunder Road, Thane West, Maharashtra 400601',
  phone: '+91 22 4000 1234',
  email: 'care@medicare.hospital',
  emergency: '1800-123-4567',
  gstin: '27ABCDE1234F1Z5',
};

// props: title (document name, e.g. "Invoice"), meta [[label, value]], children, note (footer text)
export default function DocSheet({ title, meta = [], children, note }) {
  return (
    <div className="doc-desk">
      <article className="sheet print-area">
        <header className="sheet-head">
          <div className="sheet-brand">
            <span className="sheet-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" />
              </svg>
            </span>
            <div>
              <strong>{HOSPITAL.name}</strong>
              <span>{HOSPITAL.address}</span>
              <span>
                Tel {HOSPITAL.phone}, {HOSPITAL.email}
              </span>
            </div>
          </div>
          <div className="sheet-title">
            <h1>{title}</h1>
            {meta.length > 0 && (
              <dl>
                {meta.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </header>

        <div className="sheet-body">{children}</div>

        <footer className="sheet-foot">
          {note && <p>{note}</p>}
          <div className="sheet-strip">
            <span>{HOSPITAL.name}</span>
            <span>Emergency and ambulance, 24 hours: {HOSPITAL.emergency}</span>
          </div>
        </footer>
      </article>
    </div>
  );
}

// label / value pairs in a ruled box (patient details, visit details)
export function DocBox({ title, rows }) {
  return (
    <section className="doc-box">
      <h2>{title}</h2>
      <dl>
        {rows
          .filter(([, v]) => v !== undefined && v !== null && v !== '')
          .map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>
    </section>
  );
}
