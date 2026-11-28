import { Link } from 'react-router';

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found.</h1>
      <Link to="/readings">Go to Readings</Link>
    </main>
  );
}
