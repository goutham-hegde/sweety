// Split screen for Login and Register: the green brand panel on the left, the form on the right.
// The panel's little diary grid (four slot rows, two weeks of days) is decoration only.
const PATTERN = [
  'ok ok ok hi ok ok ok ok ok ok lo ok ok ok',
  'ok hi ok ok ok ok ok hi ok ok ok ok hi ok',
  'ok ok ok ok lo ok ok ok ok ok ok ok ok ok',
  'ok ok hi ok ok ok ok ok ok hi ok ok ok ok',
].map((row) => row.split(' '));

export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <div className="auth-brand">
        <span className="auth-name">Sweety</span>
        <span className="auth-tagline">Your daily glucose log.</span>
        <div className="auth-grid" aria-hidden="true">
          {PATTERN.flatMap((row, r) =>
            row.map((cell, c) => <i key={`${r}-${c}`} className={cell} />),
          )}
        </div>
      </div>
      <main className="auth-form">
        <div className="auth-card">{children}</div>
      </main>
    </div>
  );
}
