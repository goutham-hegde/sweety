import { useEffect, useState } from 'react';

// Placeholder: proves the client can reach the API through the Vite proxy.
// Replaced by the real app in CP6.
export default function App() {
  const [status, setStatus] = useState('checking...');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setStatus(d.ok ? 'API connected' : 'API error'))
      .catch(() => setStatus('API not reachable'));
  }, []);

  return (
    <main>
      <h1>Sweety</h1>
      <p>{status}</p>
    </main>
  );
}
