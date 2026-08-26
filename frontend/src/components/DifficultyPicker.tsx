import type { Difficulty } from '../types/mission';

const LEVELS: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced'];
const COLORS: Record<Difficulty, string> = {
  Beginner: 'bg-green-500 text-white border-green-500',
  Intermediate: 'bg-yellow-500 text-white border-yellow-500',
  Advanced: 'bg-red-500 text-white border-red-500',
};

interface Props { value: Difficulty; onChange: (d: Difficulty) => void; }

export function DifficultyPicker({ value, onChange }: Props) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">Difficulty</label>
      <div className="flex gap-2">
        {LEVELS.map(l => (
          <button key={l} type="button" onClick={() => onChange(l)}
            className={`px-4 py-2 rounded border text-sm font-medium transition-colors ${value === l ? COLORS[l] : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}
