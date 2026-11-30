import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Fetches immediately, then every `intervalMs` while the tab is visible (and again when it becomes
 * visible). `setData` lets an operation's response update the screen instantly; it also discards
 * any poll still in flight so an older snapshot can never overwrite the newer one.
 */
export function usePolling<T>(fetcher: () => Promise<T>, intervalMs: number) {
  const [data, setDataState] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const seq = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const result = await fetcherRef.current();
      if (mine !== seq.current) return;
      setDataState(result);
      setError(null);
      setUpdatedAt(new Date());
    } catch (e) {
      if (mine !== seq.current) return;
      setError(e instanceof Error ? e.message : "Update failed.");
    }
  }, []);

  const setData = useCallback((value: T) => {
    seq.current++;
    setDataState(value);
    setError(null);
    setUpdatedAt(new Date());
  }, []);

  useEffect(() => {
    reload();
    const tick = () => {
      if (document.visibilityState === "visible") reload();
    };
    const id = window.setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [reload, intervalMs]);

  return { data, error, updatedAt, reload, setData };
}
