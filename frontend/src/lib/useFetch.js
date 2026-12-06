import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

// Loads `path` from the API and keeps { data, loading, error }. Call reload() after a change.
export default function useFetch(path, initial = null) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return;
    let ignore = false; // drops answers that arrive after the component moved on
    setLoading(true);
    api(path)
      .then((d) => {
        if (!ignore) {
          setData(d);
          setError('');
        }
      })
      .catch((e) => !ignore && setError(e.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, setData, loading, error, reload };
}
