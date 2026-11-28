import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';

// Loads `path` and reloads it whenever the path changes or reload() is called.
// `loading` is true only while a *new* path is loading; a reload keeps showing the old data,
// so the page doesn't flicker after every save.
export default function useApiGet(path) {
  const [state, setState] = useState({ path: null, data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false; // ignore answers for a path we've already moved away from
    api(path)
      .then((data) => !cancelled && setState({ path, data, error: null }))
      .catch((err) => !cancelled && setState({ path, data: null, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { data: state.data, error: state.error, loading: state.path !== path, reload };
}
