import { useState, useEffect, useCallback } from 'react';
import type { Mission } from '../types/mission';
import { getMission } from '../api/missions';
import { useWebSocket } from './useWebSocket';

export function useMission(id: string) {
  const [mission, setMission] = useState<Mission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { subscribe } = useWebSocket();

  const fetch = useCallback(() =>
    getMission(id).then(setMission).catch(() => setError('Failed to load mission')).finally(() => setLoading(false)),
  [id]);

  useEffect(() => {
    let ignore = false;
    setLoading(true);
    setError(null);
    setMission(null);
    getMission(id)
      .then(m => { if (!ignore) setMission(m); })
      .catch(() => { if (!ignore) setError('Failed to load mission.'); })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [id]);

  useEffect(() => {
    const unsub1 = subscribe('mission.complete', (e) => {
      if (e.event === 'mission.complete' && e.missionId === id) fetch();
    });
    const unsub2 = subscribe('mission.error', (e) => {
      if (e.event === 'mission.error' && e.missionId === id) setError(e.message);
    });
    return () => { unsub1(); unsub2(); };
  }, [id, subscribe, fetch]);

  useEffect(() => {
    if (!mission || (mission.status !== 'pending' && mission.status !== 'generating')) return;
    const interval = setInterval(fetch, 5000);
    return () => clearInterval(interval);
  }, [mission?.status, fetch]);

  return { mission, loading, error, refetch: fetch };
}
