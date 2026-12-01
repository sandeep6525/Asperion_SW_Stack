import React from 'react';
import { useAuth } from '../../store/AuthContext';
import { DataTable } from '../../components/data-display/DataTable';
import { fmtCur } from '../../utils/formatters';

interface GenericFinancePageProps {
  title: string;
  subtitle: string;
  moduleKey?: string;
  engineKey?: string;
  renderCustomContent?: (state: any) => React.ReactNode;
}

export const GenericFinancePage: React.FC<GenericFinancePageProps> = ({
  title,
  subtitle,
  moduleKey,
  renderCustomContent,
}) => {
  const { state } = useAuth();

  if (!state) return null;

  const records = moduleKey ? (state.records || []).filter(r => r.module === moduleKey) : [];

  const columns = [
    { key: 'id', header: 'ID', numeric: true },
    {
      key: 'title',
      header: 'Subject / Identifier',
      render: (r: any) => (
        <span className="font-semibold text-[var(--dark)]">
          {r.payload?.title || r.payload?.customer_name || r.payload?.name || `Record #${r.id}`}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r: any) => (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase bg-slate-100 text-slate-700 border border-slate-300">
          {r.status}
        </span>
      ),
    },
    { key: 'creator', header: 'Owner / Creator' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[var(--dark)]">{title}</h2>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>
      </div>

      {renderCustomContent && renderCustomContent(state)}

      {moduleKey && (
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Registered {moduleKey.replace(/_/g, ' ')} Records
          </h3>
          <DataTable data={records} columns={columns} exportFileName={moduleKey} />
        </div>
      )}
    </div>
  );
};

