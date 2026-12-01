import React from 'react';
import { DateFilterRange } from '../types/dashboard.types';
import { Calendar, Filter, Layers } from 'lucide-react';

interface DashboardFiltersProps {
  selectedRange: DateFilterRange;
  onRangeChange: (range: DateFilterRange) => void;
  selectedSegment: string;
  onSegmentChange: (segment: string) => void;
  segments: { name: string }[];
}

const RANGES: { id: DateFilterRange; label: string }[] = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'this_quarter', label: 'This Quarter' },
  { id: 'this_fy', label: 'This Financial Year' },
  { id: 'prev_fy', label: 'Previous FY' },
];

export const DashboardFilters: React.FC<DashboardFiltersProps> = ({
  selectedRange,
  onRangeChange,
  selectedSegment,
  onSegmentChange,
  segments,
}) => {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm">
      {/* Date Range Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-thin">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#475569] mr-2 shrink-0">
          <Calendar className="w-3.5 h-3.5 text-[#0D9488]" />
          <span>Reporting Period:</span>
        </div>
        {RANGES.map(r => {
          const isActive = selectedRange === r.id;
          return (
            <button
              key={r.id}
              onClick={() => onRangeChange(r.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all duration-150 border cursor-pointer ${
                isActive
                  ? 'bg-[#0D9488] text-white border-[#0D9488] shadow-sm font-bold'
                  : 'bg-white text-[#475569] border-[#E2E8F0] hover:bg-[#CCFBF1] hover:text-[#0F766E] hover:border-[#99F6E4]'
              }`}
            >
              {r.label}
            </button>
          );
        })}
      </div>

      {/* Segment Selector */}
      <div className="flex items-center gap-2 shrink-0">
        <Layers className="w-3.5 h-3.5 text-[#0D9488]" />
        <span className="text-xs font-bold text-[#475569]">Segment:</span>
        <select
          value={selectedSegment}
          onChange={e => onSegmentChange(e.target.value)}
          className="h-8 px-2.5 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#172B4D] focus:outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 cursor-pointer shadow-xs"
        >
          <option value="ALL">All Segments (Consolidated)</option>
          {segments.map(s => (
            <option key={s.name} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

