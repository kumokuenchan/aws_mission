import type { Mission } from '../types/mission';
import { useNavigate } from 'react-router-dom';

const STATUS_COLORS = {
  pending: 'bg-gray-100 text-gray-600',
  generating: 'bg-yellow-100 text-yellow-700',
  complete: 'bg-green-100 text-green-700',
  error: 'bg-red-100 text-red-700',
};

export function MissionCard({ mission }: { mission: Mission }) {
  const nav = useNavigate();
  return (
    <div onClick={() => nav(`/missions/${mission.missionId}`)}
      className="border border-gray-200 rounded-lg p-4 cursor-pointer hover:border-orange-300 hover:shadow-sm transition-all">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {mission.config.selectedServices.map(s => (
            <span key={s} className="px-2 py-0.5 bg-orange-50 text-orange-700 rounded text-xs">{s}</span>
          ))}
        </div>
        <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[mission.status]}`}>
          {mission.status}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
        <span>{mission.config.difficulty}</span>
        {mission.config.industry && <><span>·</span><span>{mission.config.industry}</span></>}
        <span>·</span>
        <span>{new Date(mission.createdAt).toLocaleDateString()}</span>
      </div>
      {mission.scenario && (
        <p className="mt-2 text-sm text-gray-700 line-clamp-2">{mission.scenario}</p>
      )}
    </div>
  );
}
