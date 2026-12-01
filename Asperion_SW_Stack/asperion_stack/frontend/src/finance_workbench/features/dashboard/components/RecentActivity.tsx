import React, { useState } from 'react';
import { formatCurrency, exportToCsv } from '../../../utils/formatters';
import { Search, Download, ExternalLink, ArrowUpDown } from 'lucide-react';
import { Link } from 'react-router-dom';

interface JournalRow {
  id: number;
  reference: string;
  day: string;
  segment: string;
  memo: string;
  lines: { account: string; name: string; debit: number; credit: number }[];
}

interface RecentActivityProps {
  journals: JournalRow[];
}

export const RecentActivity: React.FC<RecentActivityProps> = ({ journals }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const filtered = journals.filter(j => {
    const q = searchTerm.toLowerCase();
    return (
      j.reference.toLowerCase().includes(q) ||
      j.memo.toLowerCase().includes(q) ||
      j.segment.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleExport = () => {
    const rows = filtered.map(j => ({
      ID: j.id,
      Reference: j.reference,
      Date: j.day,
      Segment: j.segment,
      Description: j.memo,
      TotalDebit: j.lines.reduce((s, l) => s + l.debit, 0),
      TotalCredit: j.lines.reduce((s, l) => s + l.credit, 0),
    }));
    exportToCsv('Recent_Financial_Activity.csv', rows);
  };

  return (
    <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm space-y-4">
      {/* Table Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A] tracking-wide">Recent Financial Activity &amp; Vouchers</h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Chronological audit of double-entry vouchers posted across all segments
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search reference or memo..."
              value={searchTerm}
              onChange={e => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="h-8 pl-8 pr-3 rounded-lg bg-white border border-[#CBD5E1] text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 w-48 sm:w-60 shadow-xs"
            />
          </div>

          <button
            onClick={handleExport}
            className="h-8 px-3 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155] hover:text-[#1D4ED8] text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
        <table className="w-full text-left text-xs bg-white">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] font-bold uppercase text-[10px]">
            <tr>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Voucher Ref</th>
              <th className="py-2.5 px-3">Segment</th>
              <th className="py-2.5 px-3">Transaction Description</th>
              <th className="py-2.5 px-3 text-right">Debit</th>
              <th className="py-2.5 px-3 text-right">Credit</th>
              <th className="py-2.5 px-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] font-mono text-[#0F172A]">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-[#64748B] font-sans">
                  No financial activity found matching your search.
                </td>
              </tr>
            ) : (
              paginated.map(j => {
                const totalDebit = j.lines.reduce((s, l) => s + l.debit, 0);
                const totalCredit = j.lines.reduce((s, l) => s + l.credit, 0);
                return (
                  <tr key={j.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap text-[#64748B]">{j.day}</td>
                    <td className="py-2.5 px-3 font-bold text-[#1D4ED8] whitespace-nowrap">
                      <Link to="/finance-workbench/ledger" className="hover:underline flex items-center gap-1">
                        <span>{j.reference}</span>
                        <ExternalLink className="w-3 h-3 text-[#94A3B8]" />
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap font-sans text-[#475569]">{j.segment}</td>
                    <td className="py-2.5 px-3 font-sans truncate max-w-[280px] text-[#0F172A]">{j.memo}</td>
                    <td className="py-2.5 px-3 text-right text-[#16A34A] font-semibold">{formatCurrency(totalDebit)}</td>
                    <td className="py-2.5 px-3 text-right text-[#1D4ED8] font-semibold">{formatCurrency(totalCredit)}</td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC] text-[10px] font-bold font-sans uppercase">
                        Posted
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
        <div>
          Showing {(currentPage - 1) * itemsPerPage + 1} to{' '}
          {Math.min(currentPage * itemsPerPage, filtered.length)} of {filtered.length} entries
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            Prev
          </button>
          <span>
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};

