import { useState, useEffect } from 'react';
import { getProfile, type UserProfile } from '../api/profile';
import { listMissions } from '../api/missions';
import type { Mission, Difficulty } from '../types/mission';

export interface ProfileStats {
  total: number;
  completed: number;
  graded: number;
  avgScore: number | null;
  topServices: { name: string; count: number }[];
  byDifficulty: Record<Difficulty, number>;
  recentMissions: Mission[];
}

export function useProfile() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [profileData, missionsData] = await Promise.all([
          getProfile(),
          listMissions(),
        ]);
        if (cancelled) return;

        const missions = missionsData.items as Mission[];

        const completed = missions.filter(m => m.status === 'complete').length;
        const gradedMissions = missions.filter(m => m.gradeStatus === 'graded' && m.gradeResult);
        const avgScore = gradedMissions.length
          ? gradedMissions.reduce((sum, m) => sum + (m.gradeResult?.score ?? 0), 0) / gradedMissions.length
          : null;

        const serviceCounts: Record<string, number> = {};
        for (const m of missions) {
          for (const svc of m.config.selectedServices) {
            serviceCounts[svc] = (serviceCounts[svc] ?? 0) + 1;
          }
        }
        const topServices = Object.entries(serviceCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 8)
          .map(([name, count]) => ({ name, count }));

        const byDifficulty: Record<Difficulty, number> = { Beginner: 0, Intermediate: 0, Advanced: 0 };
        for (const m of missions) byDifficulty[m.config.difficulty] = (byDifficulty[m.config.difficulty] ?? 0) + 1;

        setProfile(profileData);
        setStats({
          total: missions.length,
          completed,
          graded: gradedMissions.length,
          avgScore,
          topServices,
          byDifficulty,
          recentMissions: missions.slice(0, 5),
        });
      } catch {
        if (!cancelled) setError('Failed to load profile');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, []);

  return { profile, stats, loading, error };
}
