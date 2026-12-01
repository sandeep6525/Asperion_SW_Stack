import React from 'react';
import { CfoModelMeta, CFO_MODELS_REGISTRY } from '../types/cfo.types';
import {
  FileSpreadsheet,
  Clock,
  Users,
  PieChart,
  TrendingUp,
  Scale,
  Briefcase,
  Award,
  ChevronRight,
  LucideIcon,
} from 'lucide-react';

interface ModelSidebarProps {
  activeModelId: string;
  onSelectModel: (id: string) => void;
}

const MODEL_ICONS: Record<string, LucideIcon> = {
  'cfo-three-statement': FileSpreadsheet,
  'cfo-treasury': Clock,
  'cfo-workforce': Users,
  'cfo-cohorts': PieChart,
  'cfo-fundraise': TrendingUp,
  'cfo-covenants': Scale,
  'cfo-allocation': Briefcase,
  'cfo-board': Award,
};

export const ModelSidebar: React.FC<ModelSidebarProps> = ({
  activeModelId,
  onSelectModel,
}) => {
  return (
    <div className="space-y-2">
      <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
        8 Decision Frameworks
      </div>
      <div className="space-y-1.5">
        {CFO_MODELS_REGISTRY.map(m => {
          const Icon = MODEL_ICONS[m.id] || Briefcase;
          const isActive = activeModelId === m.id;
          return (
            <button
              key={m.id}
              onClick={() => onSelectModel(m.id)}
              className={`w-full p-3 rounded-xl text-left transition-all flex items-center justify-between group cursor-pointer border ${
                isActive
                  ? 'bg-[#DBEAFE] border-[#1D4ED8] text-[#1E40AF] shadow-sm font-semibold'
                  : 'bg-white border-[#E2E8F0] text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-center gap-3 overflow-hidden">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform ${
                    isActive ? 'bg-[#1D4ED8] text-white font-bold' : 'bg-[#F1F5F9] text-[#64748B] group-hover:scale-105'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="overflow-hidden">
                  <div className={`text-xs font-bold truncate ${isActive ? 'text-[#1E40AF]' : 'text-[#0F172A]'}`}>
                    {m.shortName}
                  </div>
                  <div className="text-[10px] text-[#64748B] truncate mt-0.5">{m.category.toUpperCase()}</div>
                </div>
              </div>
              <ChevronRight
                className={`w-4 h-4 shrink-0 transition-all ${
                  isActive ? 'text-[#1D4ED8] translate-x-1' : 'text-[#94A3B8] group-hover:text-[#64748B]'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

