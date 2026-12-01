import React, { useState, useMemo } from 'react';
import { formatCurrency } from '../../../utils/formatters';
import { Layers, ChevronLeft, ChevronRight, ExternalLink, ArrowUpDown } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface SegmentData {
  name: string;
  revenue: number;
  expenses: number;
  netProfit: number;
  assets: number;
}

interface SegmentPerformanceProps {
  segments: SegmentData[];
}

export const SegmentPerformance: React.FC<SegmentPerformanceProps> = ({ segments }) => {
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [sortField, setSortField] = useState<keyof SegmentData>('name');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Sorting
  const sortedSegments = useMemo(() => {
    return [...segments].sort((a, b) => {
      const valA = a[sortField];
      const valB = b[sortField];
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortAsc ? valA - valB : valB - valA;
      }
      return sortAsc
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });
  }, [segments, sortField, sortAsc]);

  // Pagination calculation
  const totalRecords = sortedSegments.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const paginatedSegments = sortedSegments.slice(startIndex, startIndex + pageSize);

  const handleSort = (field: keyof SegmentData) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handlePageSizeChange = (newSize: number) => {
    setPageSize(newSize);
    setCurrentPage(1);
  };

  return (
    <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
      {/* Table Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#0F172A] tracking-wide">
              Financial Performance by Operating Segment
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC] uppercase">
              Ind AS 108
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            Unit economics, recognized revenue, and margin contribution across operating segments
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Per Page Selector */}
          <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
            <span className="font-medium text-[11px]">Rows:</span>
            <select
              value={pageSize}
              onChange={e => handlePageSizeChange(Number(e.target.value))}
              className="h-8 px-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 cursor-pointer shadow-2xs"
            >
              <option value={10}>10</option>
              <option value={15}>15</option>
            </select>
          </div>

          {/* View All Dedicated Route Trigger */}
          <Link
            to="/enterprise-structure"
            className="h-8 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#CBD5E1] text-[#1D4ED8] hover:text-[#1E40AF] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <span>View All</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Table Body */}
      <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
        <table className="w-full text-left text-xs bg-white">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] font-bold uppercase text-[10px]">
            <tr>
              <th
                onClick={() => handleSort('name')}
                className="py-2.5 px-3 select-none cursor-pointer hover:text-[#1D4ED8]"
              >
                <div className="flex items-center gap-1">
                  <span>Segment Name</span>
                  <ArrowUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                </div>
              </th>
              <th
                onClick={() => handleSort('revenue')}
                className="py-2.5 px-3 text-right select-none cursor-pointer hover:text-[#1D4ED8]"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Recognized Revenue</span>
                  <ArrowUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                </div>
              </th>
              <th
                onClick={() => handleSort('expenses')}
                className="py-2.5 px-3 text-right select-none cursor-pointer hover:text-[#1D4ED8]"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Operating Expenses</span>
                  <ArrowUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                </div>
              </th>
              <th
                onClick={() => handleSort('netProfit')}
                className="py-2.5 px-3 text-right select-none cursor-pointer hover:text-[#1D4ED8]"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Operating Net Margin</span>
                  <ArrowUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                </div>
              </th>
              <th
                onClick={() => handleSort('assets')}
                className="py-2.5 px-3 text-right select-none cursor-pointer hover:text-[#1D4ED8]"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Segment Assets</span>
                  <ArrowUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] font-mono text-[#0F172A]">
            {paginatedSegments.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-xs text-[#64748B] font-sans">
                  No segment records found.
                </td>
              </tr>
            ) : (
              paginatedSegments.map((s, idx) => {
                const isProfit = s.netProfit >= 0;
                return (
                  <tr
                    key={s.name}
                    className={`transition-colors hover:bg-[#F0F7FF] ${
                      idx % 2 === 1 ? 'bg-[#FAFCFF]' : 'bg-white'
                    }`}
                  >
                    <td className="py-3 px-3 font-bold text-[#0F172A] font-sans flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#1D4ED8] shrink-0" />
                      <span className="truncate max-w-[200px]">{s.name}</span>
                    </td>
                    <td className="py-3 px-3 text-right text-[#1D4ED8] font-semibold tabular-nums">
                      {formatCurrency(s.revenue)}
                    </td>
                    <td className="py-3 px-3 text-right text-[#DC2626] tabular-nums">
                      {formatCurrency(s.expenses)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-bold tabular-nums ${
                        isProfit ? 'text-[#16A34A]' : 'text-[#D97706]'
                      }`}
                    >
                      {formatCurrency(s.netProfit)}
                    </td>
                    <td className="py-3 px-3 text-right text-[#475569] tabular-nums">
                      {formatCurrency(s.assets)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="mt-4 pt-3 border-t border-[#F1F5F9] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
        <div>
          {totalRecords > 0 ? (
            <span>
              Showing <strong className="text-[#0F172A]">{startIndex + 1}–{Math.min(startIndex + pageSize, totalRecords)}</strong> of <strong className="text-[#0F172A]">{totalRecords}</strong> segments
            </span>
          ) : (
            <span>0 segments</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={safeCurrentPage <= 1}
            className="h-8 px-2.5 rounded-lg bg-white border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Previous</span>
          </button>
          <span className="px-2 font-mono text-xs text-[#475569]">
            {safeCurrentPage} / {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={safeCurrentPage >= totalPages}
            className="h-8 px-2.5 rounded-lg bg-white border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
