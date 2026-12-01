import React from 'react';
import { CfoModelMeta } from '../types/cfo.types';
import { Play, RotateCcw, FileText, Code, Sparkles, CheckCircle2 } from 'lucide-react';

interface ModelHeaderProps {
  activeModel: CfoModelMeta;
  viewMode: 'form' | 'json';
  onToggleViewMode: (mode: 'form' | 'json') => void;
  onExecute: () => void;
  onLoadExample: () => void;
  onReset: () => void;
  isExecuting?: boolean;
}

export const ModelHeader: React.FC<ModelHeaderProps> = ({
  activeModel,
  viewMode,
  onToggleViewMode,
  onExecute,
  onLoadExample,
  onReset,
  isExecuting = false,
}) => {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-[#10243A] border border-[#1E3A5F] text-white shadow-lg">
      <div>
        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-teal-500/20 text-[#2DD4BF] border border-teal-500/30">
            {activeModel.category.toUpperCase()} MODEL
          </span>
          <span className="text-[10px] font-mono text-[#CBD5E1] bg-[#0B1728] px-2 py-0.5 rounded border border-[#1E3A5F]">
            Engine: {activeModel.id}
          </span>
        </div>
        <h2 className="text-xl font-black tracking-tight text-white m-0">{activeModel.name}</h2>
        <p className="text-xs text-[#CBD5E1] mt-1 max-w-2xl">{activeModel.description}</p>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {/* Toggle Form vs JSON Mode */}
        <div className="flex items-center p-1 rounded-xl bg-[#0B1728] border border-[#1E3A5F]">
          <button
            onClick={() => onToggleViewMode('form')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === 'form' ? 'bg-[#0D9488] text-white font-bold' : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Form</span>
          </button>
          <button
            onClick={() => onToggleViewMode('json')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              viewMode === 'json' ? 'bg-[#0D9488] text-white font-bold' : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Code className="w-3.5 h-3.5" />
            <span>JSON</span>
          </button>
        </div>

        {/* Action Buttons */}
        <button
          onClick={onLoadExample}
          className="h-9 px-3 rounded-xl bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:text-[#172B4D] flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#0D9488]" />
          <span>Load Example</span>
        </button>

        <button
          onClick={onExecute}
          disabled={isExecuting}
          className="h-9 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer transition-all disabled:opacity-50"
        >
          <Play className={`w-3.5 h-3.5 fill-current ${isExecuting ? 'animate-spin' : ''}`} />
          <span>{isExecuting ? 'Computing...' : 'Calculate'}</span>
        </button>
      </div>
    </div>
  );
};

