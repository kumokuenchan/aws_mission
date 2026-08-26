import { useState, useEffect, useCallback, useRef } from 'react';
import type { Mission } from '../types/mission';
import { listMissions } from '../api/missions';

export function useMissionList() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [lastKey, setLastKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingRef = useRef(false);

  const load = useCallback(async (key?: string) => {
    if (loadingRef.current) return;  // prevent double-click duplicates
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const { items: newMissions, lastKey: newKey } = await listMissions(key);
      setMissions(prev => key ? [...prev, ...newMissions] : newMissions);
      setLastKey(newKey ?? null);
    } catch {
      setError('Failed to load missions.');
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return { missions, loading, hasMore: !!lastKey, loadMore: () => load(lastKey ?? undefined), error };
}
