import { useState, useRef } from 'react';
import { gradeMission } from '../api/missions';
import type { GradeResult } from '../types/mission';

export function GradeUploader({ missionId }: { missionId: string }) {
  const [result, setResult] = useState<GradeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setLoading(true); setError('');
    try {
      const text = await file.text();
      const grade = await gradeMission(missionId, text);
      setResult(grade);
    } catch {
      setError('Grading failed. Check your template format.');
    } finally { setLoading(false); }
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4">
      <h3 className="font-medium text-gray-800 mb-3">Auto-Grade Your Solution</h3>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
        className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-orange-400 transition-colors"
      >
        <input ref={inputRef} type="file" className="hidden" accept=".json,.yaml,.yml,.template"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
        {loading ? <p className="text-gray-500">Grading...</p> : <p className="text-gray-500 text-sm">Drop your CloudFormation/CDK template here or click to upload</p>}
      </div>
      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
      {result && (
        <div className="mt-4">
          <p className="font-medium text-gray-800">Score: {Math.round(result.score * 100)}%</p>
          <div className="mt-2 space-y-2">
            {result.criteriaResults.map((r, i) => (
              <div key={i} className={`flex items-start gap-2 text-sm p-2 rounded ${r.passed ? 'bg-green-50' : 'bg-red-50'}`}>
                <span>{r.passed ? '✓' : '✗'}</span>
                <span className={r.passed ? 'text-green-700' : 'text-red-700'}>{r.feedback}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
