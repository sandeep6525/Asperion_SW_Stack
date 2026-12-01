import React from 'react';
import { UserPersona } from '../types/auth.types';
import { Shield, ChevronDown } from 'lucide-react';

interface PersonaSelectorProps {
  personas: Record<string, UserPersona>;
  selectedUsername: string;
  onSelect: (username: string) => void;
  disabled?: boolean;
}

export const PersonaSelector: React.FC<PersonaSelectorProps> = ({
  personas,
  selectedUsername,
  onSelect,
  disabled = false,
}) => {
  // Group personas logically according to the institutional requirements
  const grouped = React.useMemo(() => {
    const groups: Record<string, { username: string; persona: UserPersona }[]> = {};
    for (const [username, p] of Object.entries(personas)) {
      const g = p.group || 'Other Stakeholders';
      if (!groups[g]) groups[g] = [];
      groups[g].push({ username, persona: p });
    }
    return groups;
  }, [personas]);

  const selectedPersona = personas[selectedUsername];

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
        Select Financial Persona / Role
      </label>
      <div className="relative">
        <select
          value={selectedUsername}
          onChange={e => onSelect(e.target.value)}
          disabled={disabled}
          className="w-full h-11 px-3.5 pr-10 rounded-xl bg-slate-900 border border-slate-700/80 text-white text-xs font-medium focus:outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-400 transition-all cursor-pointer disabled:opacity-50 appearance-none"
        >
          {Object.entries(grouped).map(([groupName, items]) => (
            <optgroup key={groupName} label={groupName} className="bg-slate-900 text-blue-400 font-bold">
              {items.map(({ username, persona }) => (
                <option key={username} value={username} className="bg-slate-950 text-slate-200 font-normal">
                  {persona.title} ({persona.role.toUpperCase()})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
          <ChevronDown className="w-4 h-4" />
        </div>
      </div>

      {selectedPersona && (
        <div className="p-2.5 rounded-lg bg-blue-500/5 border border-blue-500/20 text-[11px] text-slate-300 flex items-start gap-2 mt-2">
          <Shield className="w-3.5 h-3.5 text-blue-400 mt-0.5 shrink-0" />
          <div className="leading-snug">
            <span className="font-semibold text-blue-300">{selectedPersona.entity || 'Authorized Stakeholder'}: </span>
            <span className="text-slate-400">{selectedPersona.governance || selectedPersona.holdings}</span>
          </div>
        </div>
      )}
    </div>
  );
};

