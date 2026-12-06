'use client';

import { useCallback, useEffect, useState } from 'react';

interface LoadState<T> {
  data: T | null;
  error: string | null;
}

/** Runs an async loader on mount and whenever `deps` change. `data` is null until the first result. */
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<LoadState<T>>({ data: null, error: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loader()
      .then((data) => {
        if (!cancelled) setState({ data, error: null });
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setState((s) => ({
            ...s,
            error: e instanceof Error ? e.message : 'Something went wrong.',
          }));
        }
      });
    return () => {
      cancelled = true;
    };
    // The loader is recreated every render; the caller controls reloads through `deps`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((data: T) => setState({ data, error: null }), []);

  return { data: state.data, error: state.error, reload, setData };
}
