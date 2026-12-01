import React, { useState } from 'react';
import { exportToCsv, fmt } from '../../utils/formatters';
import { ArrowUpDown, Download, Search, ChevronLeft, ChevronRight } from 'lucide-react';

interface Column<T> {
  key: keyof T | string;
  header: string;
  render?: (row: T) => React.ReactNode;
  numeric?: boolean;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  searchPlaceholder?: string;
  exportFileName?: string;
  pageSize?: number;
}

export function DataTable<T extends Record<string, any>>({
  data,
  columns,
  searchPlaceholder = 'Search table...',
  exportFileName = 'export',
  pageSize = 15,
}: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);

  // Filter
  const filtered = data.filter(row => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return columns.some(col => {
      const val = row[col.key as string];
      if (val === null || val === undefined) return false;
      return String(val).toLowerCase().includes(q);
    });
  });

  // Sort
  const sorted = [...filtered].sort((a, b) => {
    if (!sortKey) return 0;
    const valA = a[sortKey];
    const valB = b[sortKey];
    if (typeof valA === 'number' && typeof valB === 'number') {
      return sortAsc ? valA - valB : valB - valA;
    }
    return sortAsc
      ? String(valA ?? '').localeCompare(String(valB ?? ''))
      : String(valB ?? '').localeCompare(String(valA ?? ''));
  });

  // Paginate
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startIdx = (currentPage - 1) * pageSize;
  const pageRows = sorted.slice(startIdx, startIdx + pageSize);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleExport = () => {
    const headersMap: Record<string, string> = {};
    columns.forEach(c => {
      headersMap[c.key as string] = c.header;
    });
    exportToCsv(exportFileName, sorted, headersMap);
  };

  return (
    <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs my-4">
      {/* Table Toolbar */}
      <div className="flex flex-wrap items-center justify-between p-3 px-4 border-b border-[var(--border)] bg-[var(--border-light)] gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-[var(--card-bg)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--primary)] text-[var(--text)] transition-all"
          />
        </div>
        <button
          onClick={handleExport}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[var(--card-bg)] border border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-all cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* Table Body */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--border-light)]">
              {columns.map(col => (
                <th
                  key={col.key as string}
                  onClick={() => handleSort(col.key as string)}
                  className={`p-3 px-4 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--dark)] select-none cursor-pointer whitespace-nowrap ${
                    col.numeric ? 'text-right' : 'text-left'
                  }`}
                >
                  <div className={`flex items-center gap-1.5 ${col.numeric ? 'justify-end' : 'justify-start'}`}>
                    <span>{col.header}</span>
                    <ArrowUpDown className="w-3 h-3 opacity-40 hover:opacity-100" />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="p-8 text-center text-xs text-[var(--text-muted)]">
                  No matching records found.
                </td>
              </tr>
            ) : (
              pageRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[var(--border-light)] transition-colors">
                  {columns.map(col => {
                    const val = row[col.key as string];
                    return (
                      <td
                        key={col.key as string}
                        className={`p-3 px-4 text-[var(--text)] ${
                          col.numeric ? 'text-right tabular-nums' : 'text-left'
                        }`}
                      >
                        {col.render ? (
                          col.render(row)
                        ) : typeof val === 'number' ? (
                          fmt(val)
                        ) : typeof val === 'object' && val !== null ? (
                          JSON.stringify(val)
                        ) : (
                          String(val ?? '—')
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Table Pagination */}
      <div className="flex items-center justify-between p-3 px-4 border-t border-[var(--border)] bg-[var(--border-light)] text-xs text-[var(--text-muted)]">
        <span>
          Showing {total === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + pageSize, total)} of {total} records
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            className="p-1 px-2.5 rounded border border-[var(--border)] bg-[var(--card-bg)] text-[var(--text)] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--border-light)] cursor-pointer flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Previous
          </button>
          <span className="px-2 font-semibold">
            {currentPage} / {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
            className="p-1 px-2.5 rounded border border-[var(--border)] bg-[var(--card-bg)] text-[var(--text)] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[var(--border-light)] cursor-pointer flex items-center gap-1"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

