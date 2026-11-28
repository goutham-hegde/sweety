// "No readings" message with a small grey drop icon.
export default function EmptyState({ hint }) {
  return (
    <div className="empty">
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3c3.5 4.4 6 7.9 6 11a6 6 0 0 1-12 0c0-3.1 2.5-6.6 6-11z" />
      </svg>
      <p>No readings for this date yet.</p>
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}
