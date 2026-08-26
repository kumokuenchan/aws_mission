interface Props {
  industry: string;
  budgetConstraints: string;
  onIndustryChange: (v: string) => void;
  onBudgetChange: (v: string) => void;
}

export function ContextualInputs({ industry, budgetConstraints, onIndustryChange, onBudgetChange }: Props) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Industry (optional)</label>
        <input value={industry} onChange={e => onIndustryChange(e.target.value)}
          placeholder="e.g. Healthcare, Fintech" className="w-full border border-gray-300 rounded px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Budget Constraint (optional)</label>
        <input value={budgetConstraints} onChange={e => onBudgetChange(e.target.value)}
          placeholder="e.g. Under $50/month" className="w-full border border-gray-300 rounded px-3 py-2 text-sm" />
      </div>
    </div>
  );
}
