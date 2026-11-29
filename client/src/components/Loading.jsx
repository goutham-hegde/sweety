// A placeholder while data loads: soft grey bars where the content will be (no spinner).
export default function Loading() {
  return (
    <div className="loading" role="status">
      <span className="visually-hidden">Loading…</span>
      <span className="skeleton" aria-hidden="true" />
      <span className="skeleton short" aria-hidden="true" />
      <span className="skeleton" aria-hidden="true" />
    </div>
  );
}
