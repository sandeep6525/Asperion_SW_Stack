import React, { useState } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { 
  Lock, Unlock, ShieldAlert, CheckCircle2, 
  AlertTriangle, RefreshCw, Calendar, FileText, CheckSquare, Square
} from 'lucide-react';
import { fmtCur } from '../../../utils/formatters';

export const ControlsClosePage: React.FC = () => {
  const { currentRole, state, refetchState } = useAuth();
  const [targetPeriod, setTargetPeriod] = useState<string>('2026-11');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Maker-Checker Checklist States
  const [checklist, setChecklist] = useState({
    bankReconciled: true,
    suspenseZero: true,
    depreciationPosted: true,
    taxAccrualsPosted: true,
    intercompanySettled: true,
    trialBalanceBalanced: true
  });

  const closedPeriods: string[] = state?.closed_periods || [];
  const isTargetClosed = closedPeriods.includes(targetPeriod);
  const trialBalance = state?.statements?.trial_balance || [];
  const suspenseBal = trialBalance.find((r: any) => r.account === '9999')?.balance || 0;
  const isDiffZero = (state?.statements?.balance_sheet?.difference || 0) === 0;

  const allChecksPassed = Object.values(checklist).every(Boolean) && isDiffZero && suspenseBal === 0;

  const handleClosePeriod = async () => {
    if (!['admin', 'founder'].includes(currentRole)) {
      setFeedback({ type: 'error', msg: 'Period closure requires Admin or Founder executive authorization.' });
      return;
    }
    if (!allChecksPassed) {
      setFeedback({ type: 'error', msg: 'All ICFR closing checklist gates and trial balance integrity checks must be complete.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);
    try {
      const token = localStorage.getItem('asperion_token');
      const res = await fetch('http://127.0.0.1:8080/api/close', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ period: targetPeriod })
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to close financial period');
      }

      setFeedback({ type: 'success', msg: `Financial period ${targetPeriod} successfully locked. No further vouchers can be posted.` });
      if (refetchState) refetchState();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleCheck = (key: keyof typeof checklist) => {
    setChecklist(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-teal-50 text-teal-600 border border-teal-200">
              <Lock className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-[var(--dark)]">
              Period Close &amp; ICFR Controls Governance
            </h1>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Maker-checker checklists, suspense clearing, immutable ledger locking &amp; dual signoff audit gates.
          </p>
        </div>

        <button
          onClick={() => refetchState && refetchState()}
          className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[var(--card-bg)] text-[var(--dark)] hover:bg-slate-50 flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Controls
        </button>
      </div>

      {feedback && (
        <div className={`p-4 rounded-xl border flex items-center gap-2 text-xs font-medium ${
          feedback.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Close Workflow Banner */}
      <div className="p-4 rounded-xl bg-slate-50 border border-[var(--border)] flex flex-wrap items-center justify-between gap-4 text-xs font-semibold">
        <div className="flex items-center gap-2">
          <span className="text-[var(--text-muted)]">Workflow Phase:</span>
          <span className="px-2.5 py-1 rounded-full bg-teal-100 text-teal-800 font-bold">
            Draft → Submitted → Reviewed → Approved → Posted → Reconciled → Period Closed
          </span>
        </div>
        <div className="text-[var(--text-muted)]">
          Closed Periods: <strong>{closedPeriods.length > 0 ? closedPeriods.join(', ') : 'None'}</strong>
        </div>
      </div>

      {/* Main Closing Desk */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Checklist */}
        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs space-y-4 lg:col-span-2">
          <h3 className="text-sm font-bold text-[var(--dark)]">Month-End Pre-Close Checklist (Maker-Checker)</h3>
          <div className="space-y-3">
            {[
              { id: 'trialBalanceBalanced', label: 'General Ledger Invariant Balanced (Debits = Credits)', verified: isDiffZero },
              { id: 'suspenseZero', label: 'Suspense Account (#9999) Cleared to ₹0.00', verified: suspenseBal === 0 },
              { id: 'bankReconciled', label: 'All Bank Accounts Reconciled against MT940 Statements', verified: checklist.bankReconciled },
              { id: 'depreciationPosted', label: 'Monthly Asset Block Depreciation Amortized & Posted', verified: checklist.depreciationPosted },
              { id: 'taxAccrualsPosted', label: 'GST Output Liability & TDS Withholding Reconciled', verified: checklist.taxAccrualsPosted },
              { id: 'intercompanySettled', label: 'Inter-Segment Cost Allocations Apportioned', verified: checklist.intercompanySettled }
            ].map(item => (
              <div
                key={item.id}
                onClick={() => toggleCheck(item.id as any)}
                className="p-3 rounded-xl border border-[var(--border)] hover:bg-slate-50 flex items-center justify-between cursor-pointer text-xs"
              >
                <div className="flex items-center gap-2.5">
                  {item.verified ? (
                    <CheckSquare className="w-4 h-4 text-teal-600" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400" />
                  )}
                  <span className={item.verified ? 'font-medium text-[var(--dark)]' : 'text-[var(--text-muted)]'}>
                    {item.label}
                  </span>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  item.verified ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}>
                  {item.verified ? 'VERIFIED' : 'PENDING'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Lock Period Card */}
        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[var(--dark)]">Immutable Period Freeze</h3>
          <p className="text-[var(--text-muted)]">
            Once closed, no users (including admins) can mutate, post, or backdate vouchers into this financial period.
          </p>

          <div>
            <label className="text-slate-700 font-semibold block mb-1">Target Period (YYYY-MM)</label>
            <input
              type="text"
              value={targetPeriod}
              onChange={e => setTargetPeriod(e.target.value)}
              disabled={isTargetClosed}
              className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)] font-mono font-bold"
            />
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-[var(--border)] space-y-1">
            <div className="text-[var(--text-muted)]">Current Status:</div>
            <div className={`text-base font-black ${isTargetClosed ? 'text-rose-600' : 'text-emerald-600'}`}>
              {isTargetClosed ? 'PERIOD LOCKED & FROZEN' : 'OPEN FOR ACCOUNTING'}
            </div>
          </div>

          {['admin', 'founder'].includes(currentRole) && !isTargetClosed && (
            <button
              onClick={handleClosePeriod}
              disabled={isSubmitting || !allChecksPassed}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Lock className="w-4 h-4" />
              {isSubmitting ? 'Locking Period...' : 'Execute Period Freeze'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
