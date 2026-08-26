import { useParams, useNavigate } from 'react-router-dom';
import { useMission } from '../hooks/useMission';
import { GeneratingOverlay } from '../components/GeneratingOverlay';
import { ChatPanel } from '../components/ChatPanel';
import { GradeUploader } from '../components/GradeUploader';

export default function MissionView() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const { mission, loading, error } = useMission(id!);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" /></div>;
  if (error) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <p className="text-red-500">{error}</p>
      <button onClick={() => nav('/missions/new')} className="px-4 py-2 bg-orange-500 text-white rounded text-sm hover:bg-orange-600">
        Try Again
      </button>
    </div>
  );
  if (!mission) return null;

  return (
    <div>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => nav('/missions')} className="text-sm text-gray-500 hover:text-gray-700">&larr; History</button>
          <div className="flex gap-2">
            {mission.config.selectedServices.map(s => (
              <span key={s} className="px-2 py-0.5 bg-orange-50 text-orange-700 rounded text-xs">{s}</span>
            ))}
            <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{mission.config.difficulty}</span>
          </div>
        </div>

        {mission.status === 'generating' ? (
          <GeneratingOverlay />
        ) : mission.status === 'error' ? (
          <div className="text-red-500 text-center py-12">{mission.errorMessage ?? 'Generation failed.'}</div>
        ) : (
          <div className="grid grid-cols-3 gap-6">
            <div className="col-span-2 space-y-6">
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">Scenario</h2>
                <p className="text-gray-700 leading-relaxed">{mission.scenario}</p>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">Architecture Requirements</h2>
                <ul className="space-y-2">
                  {mission.architectureRequirements?.map((r, i) => (
                    <li key={i} className="flex gap-2 text-gray-700 text-sm"><span className="text-orange-500 font-bold">{i + 1}.</span>{r}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">Success Criteria</h2>
                <ul className="space-y-2">
                  {mission.successCriteria?.map((c, i) => (
                    <li key={i} className="flex gap-2 text-gray-700 text-sm"><span className="text-green-500">&#x2713;</span>{c.label}</li>
                  ))}
                </ul>
              </div>
              <GradeUploader missionId={mission.missionId} />
            </div>
            <div className="h-[600px]">
              <ChatPanel missionId={mission.missionId} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
