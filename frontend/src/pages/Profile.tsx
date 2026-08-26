import { useNavigate } from 'react-router-dom';
import { useProfile } from '../hooks/useProfile';
import { MissionCard } from '../components/MissionCard';

const DIFFICULTY_COLOR: Record<string, string> = {
  Beginner: 'bg-green-400',
  Intermediate: 'bg-orange-400',
  Advanced: 'bg-red-400',
};

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-5 flex flex-col gap-1">
      <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">{label}</span>
      <span className="text-3xl font-bold text-gray-900">{value}</span>
      {sub && <span className="text-xs text-gray-400">{sub}</span>}
    </div>
  );
}

export default function Profile() {
  const nav = useNavigate();
  const { profile, stats, loading, error } = useProfile();

  if (loading) return (
    <div className="flex items-center justify-center py-24">
      <div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" />
    </div>
  );

  if (error || !profile || !stats) return (
    <div className="text-center py-24 text-red-500">{error ?? 'Failed to load profile'}</div>
  );

  const maxService = stats.topServices[0]?.count ?? 1;
  const scorePercent = stats.avgScore !== null ? Math.round(stats.avgScore * 100) : null;

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">

      {/* Header */}
      <div className="bg-white rounded-xl shadow-sm p-6 flex items-center gap-5">
        <div className="w-14 h-14 rounded-full bg-orange-100 flex items-center justify-center text-2xl font-bold text-orange-500 shrink-0">
          {(profile.displayName || profile.email).charAt(0).toUpperCase()}
        </div>
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{profile.displayName || profile.email}</h1>
          <p className="text-sm text-gray-500">{profile.email}</p>
        </div>
        <button
          onClick={() => nav('/missions/new')}
          className="ml-auto px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600"
        >
          New Mission
        </button>
      </div>

      {/* Stats overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard label="Total Missions" value={stats.total} />
        <StatCard label="Completed" value={stats.completed} sub={stats.total > 0 ? `${Math.round(stats.completed / stats.total * 100)}% completion rate` : undefined} />
        <StatCard label="Graded" value={stats.graded} />
        <StatCard
          label="Avg Score"
          value={scorePercent !== null ? `${scorePercent}%` : '—'}
          sub={stats.graded > 0 ? `across ${stats.graded} graded` : 'no graded missions yet'}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">

        {/* Top services */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Top Services Practiced</h2>
          {stats.topServices.length === 0 ? (
            <p className="text-sm text-gray-400">No missions yet</p>
          ) : (
            <div className="space-y-3">
              {stats.topServices.map(({ name, count }) => (
                <div key={name}>
                  <div className="flex justify-between text-xs text-gray-600 mb-1">
                    <span>{name}</span>
                    <span>{count} {count === 1 ? 'mission' : 'missions'}</span>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-orange-400 rounded-full"
                      style={{ width: `${Math.round(count / maxService * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Difficulty breakdown */}
        <div className="bg-white rounded-xl shadow-sm p-6">
          <h2 className="text-sm font-semibold text-gray-700 mb-4">Difficulty Breakdown</h2>
          {stats.total === 0 ? (
            <p className="text-sm text-gray-400">No missions yet</p>
          ) : (
            <div className="space-y-3">
              {(['Beginner', 'Intermediate', 'Advanced'] as const).map(d => {
                const count = stats.byDifficulty[d];
                return (
                  <div key={d}>
                    <div className="flex justify-between text-xs text-gray-600 mb-1">
                      <span>{d}</span>
                      <span>{count} {count === 1 ? 'mission' : 'missions'}</span>
                    </div>
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${DIFFICULTY_COLOR[d]}`}
                        style={{ width: stats.total > 0 ? `${Math.round(count / stats.total * 100)}%` : '0%' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent missions */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-700">Recent Missions</h2>
          <button onClick={() => nav('/missions')} className="text-xs text-orange-500 hover:underline">
            View all
          </button>
        </div>
        {stats.recentMissions.length === 0 ? (
          <p className="text-sm text-gray-400">No missions yet. <button onClick={() => nav('/missions/new')} className="text-orange-500 hover:underline">Start your first one!</button></p>
        ) : (
          <div className="space-y-3">
            {stats.recentMissions.map(m => <MissionCard key={m.missionId} mission={m} />)}
          </div>
        )}
      </div>

    </div>
  );
}
