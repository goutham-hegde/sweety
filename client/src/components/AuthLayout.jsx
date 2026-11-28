// Split screen for Login and Register: blue brand panel on the left, the form on the right.
export default function AuthLayout({ children }) {
  return (
    <div className="auth">
      <div className="auth-brand">
        <span className="auth-name">Sweety</span>
        <span className="auth-tagline">Your daily glucose log.</span>
      </div>
      <main className="auth-form">{children}</main>
    </div>
  );
}
