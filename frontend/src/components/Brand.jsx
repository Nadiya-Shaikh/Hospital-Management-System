// MediCare logo: a red hospital cross on a white plate, like the sign outside the building
export default function Brand({ sub = 'Hospital & Research Centre, Thane', href = '#/' }) {
  return (
    <a className="brand" href={href} aria-label="MediCare home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor" />
        </svg>
      </span>
      <span>
        MediCare
        {sub && <small>{sub}</small>}
      </span>
    </a>
  );
}
