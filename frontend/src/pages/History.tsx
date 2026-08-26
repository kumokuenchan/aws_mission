import { useNavigate } from 'react-router-dom';
import { useMissionList } from '../hooks/useMissionList';
import { MissionCard } from '../components/MissionCard';

export default function History() {
  const nav = useNavigate();
  const { missions, loading, hasMore, loadMore } = useMissionList();

  return (
    <div className="py-12">
      <div className="max-w-3xl mx-auto px-4">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Mission History</h1>
          <button onClick={() => nav('/missions/new')} className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600">
            New Mission
          </button>
        </div>
        {loading && missions.length === 0 ? (
          <div className="text-center text-gray-400 py-12">Loading...</div>
        ) : missions.length === 0 ? (
          <div className="text-center text-gray-400 py-12">No missions yet. Generate your first one!</div>
        ) : (
          <div className="space-y-3">
            {missions.map(m => <MissionCard key={m.missionId} mission={m} />)}
            {hasMore && (
              <button onClick={loadMore} disabled={loading} className="w-full py-2 text-sm text-gray-500 hover:text-gray-700 disabled:opacity-50">
                {loading ? 'Loading...' : 'Load more'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
