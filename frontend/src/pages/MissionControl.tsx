import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ServiceSelector } from '../components/ServiceSelector';
import { DifficultyPicker } from '../components/DifficultyPicker';
import { ContextualInputs } from '../components/ContextualInputs';
import { createMission } from '../api/missions';
import type { Difficulty } from '../types/mission';

export default function MissionControl() {
  const nav = useNavigate();
  const [services, setServices] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>('Intermediate');
  const [industry, setIndustry] = useState('');
  const [budget, setBudget] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generate = async () => {
    if (services.length === 0) { setError('Select at least one service.'); return; }
    setLoading(true); setError('');
    try {
      const { missionId } = await createMission({ selectedServices: services, difficulty, industry: industry || undefined, budgetConstraints: budget || undefined });
      nav(`/missions/${missionId}`);
    } catch { setError('Failed to create mission. Try again.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="py-12">
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-sm p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Mission Control</h1>
          <p className="text-gray-500 text-sm mt-1">Configure your AWS training mission</p>
        </div>
        <ServiceSelector selected={services} onChange={setServices} />
        <DifficultyPicker value={difficulty} onChange={setDifficulty} />
        <ContextualInputs industry={industry} budgetConstraints={budget} onIndustryChange={setIndustry} onBudgetChange={setBudget} />
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <div className="flex justify-between items-center">
          <button onClick={() => nav('/missions')} className="text-sm text-gray-500 hover:text-gray-700">View History &rarr;</button>
          <button onClick={generate} disabled={loading}
            className="px-6 py-2 bg-orange-500 text-white rounded-lg font-medium disabled:opacity-50 hover:bg-orange-600 transition-colors">
            {loading ? 'Creating...' : 'Generate Mission'}
          </button>
        </div>
      </div>
    </div>
  );
}
