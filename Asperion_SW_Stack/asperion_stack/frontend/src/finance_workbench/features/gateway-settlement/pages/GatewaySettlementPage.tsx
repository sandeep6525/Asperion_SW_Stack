import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { formatCurrency, formatNumber, exportToCsv } from '../../../utils/formatters';
import {
  CreditCard, CheckCircle2, RefreshCw, AlertCircle, ArrowRight,
  TrendingUp, Download, Plus, Search, Filter, ShieldCheck, DollarSign,
  Clock, ArrowUpRight, ArrowDownRight, Layers, FileSpreadsheet, Eye,
  Settings, CheckSquare, XCircle, Sliders, Hash, Calendar, Building2,
  Lock, AlertTriangle, HelpCircle
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, PieChart, Pie, Cell, LineChart, Line, Legend
} from 'recharts';

interface GatewayConfig {
  id: string;
  name: string;
  merchant_id: string;
  account_ref: string;
  settlement_cycle: string;
  mdr_percent: number;
  fixed_fee: number;
  gst_rate: number;
  supported_methods: string[];
  status: 'active' | 'inactive';
}

interface SettlementRecord {
  id: number;
  module: string;
  status: string;
  creator?: string;
  approver?: string;
  title?: string;
  gateway?: string;
  order_id?: string;
  transaction_id?: string;
  settlement_id?: string;
  customer?: string;
  invoice_number?: string;
  payment_date?: string;
  gross_amount?: number;
  gateway_fee?: number;
  gst_on_fee?: number;
  refund_amount?: number;
  net_settlement?: number;
  settlement_date?: string;
  payment_method?: string;
  bank_ref?: string;
  gl_posted?: boolean;
  reconciliation_status?: 'matched' | 'unreconciled' | 'discrepancy' | 'exception' | 'pending';
  discrepancy_reason?: string;
}

const LIFECYCLE_STAGES = [
  { key: 'initiated', label: 'Initiated', color: 'bg-slate-500/20 text-slate-300 border-slate-500/30' },
  { key: 'payment_captured', label: 'Payment Captured', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  { key: 'settlement_pending', label: 'Settlement Pending', color: 'bg-amber-500/20 text-amber-300 border-amber-500/30' },
  { key: 'settlement_processing', label: 'Settlement Processing', color: 'bg-purple-500/20 text-purple-300 border-purple-500/30' },
  { key: 'settled', label: 'Settled', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' },
  { key: 'reconciled', label: 'Reconciled', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  { key: 'failed', label: 'Failed', color: 'bg-rose-500/20 text-rose-300 border-rose-500/30' },
  { key: 'reversed', label: 'Reversed', color: 'bg-orange-500/20 text-orange-300 border-orange-500/30' }
];

export const GatewaySettlementPage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();

  // Navigation tab
  const [activeTab, setActiveTab] = useState<'overview' | 'transactions' | 'gateways' | 'reconciliation' | 'calculator'>('overview');

  // Gateway Configurations
  const [gateways, setGateways] = useState<GatewayConfig[]>([]);
  const [isEditingGateway, setIsEditingGateway] = useState(false);
  const [gatewayForm, setGatewayForm] = useState<GatewayConfig>({
    id: '',
    name: '',
    merchant_id: '',
    account_ref: '',
    settlement_cycle: 'T+1',
    mdr_percent: 2.0,
    fixed_fee: 0.0,
    gst_rate: 18.0,
    supported_methods: ['UPI', 'Credit Card'],
    status: 'active'
  });

  // Transactions State
  const [rawTransactions, setRawTransactions] = useState<SettlementRecord[]>([]);
  const [isLoadingTx, setIsLoadingTx] = useState(false);

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [gatewayFilter, setGatewayFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [reconcileFilter, setReconcileFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [sortField, setSortField] = useState<'settlement_date' | 'gross_amount' | 'net_settlement' | 'gateway_fee'>('settlement_date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Detail Modal
  const [selectedTx, setSelectedTx] = useState<SettlementRecord | null>(null);

  // Reconciliation Action
  const [reconcileResult, setReconcileResult] = useState<any>(null);
  const [isReconciling, setIsReconciling] = useState(false);

  // Settlement Posting Modal
  const [isSettleOpen, setIsSettleOpen] = useState(false);
  const [selectedGateway, setSelectedGateway] = useState('Razorpay');
  const [grossCollections, setGrossCollections] = useState<number>(50000);
  const [processingFee, setProcessingFee] = useState<number>(1000);
  const [gstOnFee, setGstOnFee] = useState<number>(180);
  const [refundDeduction, setRefundDeduction] = useState<number>(0);
  const [settlementDate, setSettlementDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [bankRef, setBankRef] = useState<string>('UTR-HDFC-' + Math.floor(10000000 + Math.random() * 90000000));
  const [settlementMemo, setSettlementMemo] = useState<string>('Razorpay T+1 Student Fees Settlement Batch');
  const [clearingAccount, setClearingAccount] = useState<'1100' | '1110'>('1100');

  // Calculator State
  const [calcGross, setCalcGross] = useState<number>(250000);
  const [calcMdrRate, setCalcMdrRate] = useState<number>(0.02);
  const [calcGstRate, setCalcGstRate] = useState<number>(0.18);
  const [calcRefunds, setCalcRefunds] = useState<number>(5000);
  const [calcResult, setCalcResult] = useState<any>(null);

  // UI Alerts & Loading
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load gateway configs & transactions
  const fetchGatewaysAndTx = async () => {
    try {
      setIsLoadingTx(true);
      const [gwData, txData] = await Promise.all([
        financeService.getGateways(),
        financeService.getGatewayTransactions()
      ]);
      if (Array.isArray(gwData)) setGateways(gwData);
      if (Array.isArray(txData)) setRawTransactions(txData);
    } catch (err: any) {
      console.error('Error fetching gateway data:', err);
    } finally {
      setIsLoadingTx(false);
    }
  };

  useEffect(() => {
    fetchGatewaysAndTx();
  }, []);

  // Compute 8 Dynamic KPIs
  const kpis = useMemo(() => {
    let totalCollections = 0;
    let grossSettlement = 0;
    let totalFees = 0;
    let totalGstOnFees = 0;
    let netSettlementReceived = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let unreconciledCount = 0;

    rawTransactions.forEach((tx) => {
      const gross = Number(tx.gross_amount) || 0;
      const fee = Number(tx.gateway_fee) || 0;
      const gst = Number(tx.gst_on_fee) || 0;
      const net = Number(tx.net_settlement) || 0;
      const st = (tx.status || '').toLowerCase();
      const recSt = (tx.reconciliation_status || '').toLowerCase();

      totalCollections += gross;
      totalFees += fee;
      totalGstOnFees += gst;

      if (st === 'settled' || st === 'reconciled' || tx.gl_posted) {
        grossSettlement += gross;
        netSettlementReceived += net;
      }
      if (st.includes('pending') || st.includes('processing') || st === 'initiated' || st === 'payment_captured') {
        pendingCount += 1;
      }
      if (st === 'failed' || st === 'reversed') {
        failedCount += 1;
      }
      if (recSt === 'unreconciled' || recSt === 'discrepancy' || recSt === 'pending' || !tx.gl_posted) {
        unreconciledCount += 1;
      }
    });

    const effectiveTakeRate = totalCollections > 0
      ? (((totalFees + totalGstOnFees) / totalCollections) * 100).toFixed(2)
      : '0.00';

    return {
      totalCollections,
      grossSettlement,
      totalFees,
      totalGstOnFees,
      netSettlementReceived,
      pendingCount,
      failedCount,
      unreconciledCount,
      effectiveTakeRate
    };
  }, [rawTransactions]);

  // Chart 1: Collections vs Net Settlement (Monthly / Grouped)
  const collectionsVsSettlementData = useMemo(() => {
    const map: Record<string, { date: string; collections: number; settlements: number; fees: number }> = {};
    rawTransactions.forEach((tx) => {
      const d = tx.payment_date || tx.settlement_date || '2026-11-19';
      if (!map[d]) {
        map[d] = { date: d.substring(5), collections: 0, settlements: 0, fees: 0 };
      }
      map[d].collections += Number(tx.gross_amount) || 0;
      if (tx.status === 'settled' || tx.status === 'reconciled' || tx.gl_posted) {
        map[d].settlements += Number(tx.net_settlement) || 0;
      }
      map[d].fees += (Number(tx.gateway_fee) || 0) + (Number(tx.gst_on_fee) || 0);
    });
    return Object.values(map).sort((a, b) => a.date.localeCompare(b.date));
  }, [rawTransactions]);

  // Chart 2: Gateway Volume Share (Pie)
  const gatewayVolumeShareData = useMemo(() => {
    const map: Record<string, number> = {};
    rawTransactions.forEach((tx) => {
      const gw = tx.gateway || 'Other';
      map[gw] = (map[gw] || 0) + (Number(tx.gross_amount) || 0);
    });
    const colors = ['#1D4ED8', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b'];
    return Object.keys(map).map((k, i) => ({
      name: k,
      value: map[k],
      color: colors[i % colors.length]
    }));
  }, [rawTransactions]);

  // Chart 3: Status Breakdown (Pie)
  const statusDistributionData = useMemo(() => {
    const map: Record<string, number> = {};
    rawTransactions.forEach((tx) => {
      const st = tx.status || 'unknown';
      map[st] = (map[st] || 0) + 1;
    });
    const colors = ['#10b981', '#f59e0b', '#3b82f6', '#ef4444', '#8b5cf6', '#06b6d4'];
    return Object.keys(map).map((k, i) => ({
      name: k.replace('_', ' ').toUpperCase(),
      value: map[k],
      color: colors[i % colors.length]
    }));
  }, [rawTransactions]);

  // Filtered & Sorted Transactions
  const filteredTransactions = useMemo(() => {
    return rawTransactions
      .filter((tx) => {
        const text = `${tx.transaction_id || ''} ${tx.settlement_id || ''} ${tx.customer || ''} ${tx.bank_ref || ''} ${tx.invoice_number || ''}`.toLowerCase();
        const matchesSearch = text.includes(searchTerm.toLowerCase());
        const matchesGw = gatewayFilter === 'ALL' || (tx.gateway || '').toLowerCase() === gatewayFilter.toLowerCase();
        const matchesStatus = statusFilter === 'ALL' || (tx.status || '').toLowerCase() === statusFilter.toLowerCase();
        const matchesRec = reconcileFilter === 'ALL' || (tx.reconciliation_status || '').toLowerCase() === reconcileFilter.toLowerCase();
        const matchesDate = !dateFilter || (tx.settlement_date === dateFilter || tx.payment_date === dateFilter);
        return matchesSearch && matchesGw && matchesStatus && matchesRec && matchesDate;
      })
      .sort((a, b) => {
        let valA: any = a[sortField] || 0;
        let valB: any = b[sortField] || 0;
        if (typeof valA === 'string') {
          return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        return sortOrder === 'asc' ? valA - valB : valB - valA;
      });
  }, [rawTransactions, searchTerm, gatewayFilter, statusFilter, reconcileFilter, dateFilter, sortField, sortOrder]);

  // Paginated Transactions
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTransactions.slice(start, start + pageSize);
  }, [filteredTransactions, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredTransactions.length / pageSize) || 1;

  // Auto-Reconciliation Handler
  const handleRunReconciliation = async () => {
    try {
      setIsReconciling(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      const res = await financeService.reconcileGatewaySettlements();
      setReconcileResult(res);
      setSuccessMsg(`Automated reconciliation completed: ${res.matched_count} matched, ${res.discrepancies_count} discrepancies identified.`);
      await fetchGatewaysAndTx();
    } catch (err: any) {
      setErrorMsg(`Reconciliation failed: ${err.message}`);
    } finally {
      setIsReconciling(false);
    }
  };

  // Gateway Config Save Handler
  const handleSaveGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      let updated: GatewayConfig[];
      const exists = gateways.find((g) => g.id === gatewayForm.id);
      if (exists) {
        updated = gateways.map((g) => (g.id === gatewayForm.id ? gatewayForm : g));
      } else {
        const newGw = { ...gatewayForm, id: gatewayForm.id || `gw_${Date.now()}` };
        updated = [...gateways, newGw];
      }
      await financeService.saveGateways(updated);
      setGateways(updated);
      setIsEditingGateway(false);
      setSuccessMsg(`Gateway ${gatewayForm.name} saved successfully.`);
    } catch (err: any) {
      setErrorMsg(`Failed to save gateway: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Settlement Posting Action
  const handleSettleGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    const netBankSettlement = grossCollections - processingFee - gstOnFee - refundDeduction;

    try {
      // 1. Post to double-entry general ledger
      await financeService.integrateGatewaySettlement({
        gross_collections: grossCollections,
        processing_fee: processingFee,
        gst_on_processing_fee: gstOnFee,
        net_bank_settlement: netBankSettlement,
        day: settlementDate,
        memo: settlementMemo,
        clearing_account: clearingAccount
      });

      // 2. Persist record to gateway_escrow
      const recordPayload = {
        title: `${selectedGateway} Settlement Batch (${settlementDate})`,
        owner: currentRole.toUpperCase(),
        gateway: selectedGateway,
        order_id: `ord_${Math.random().toString(36).substring(2, 10)}`,
        transaction_id: `pay_${Math.random().toString(36).substring(2, 12)}`,
        settlement_id: `settl_${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
        customer: 'YuktiPrep Student Fee Enrolment Batch',
        invoice_number: `INV-2026-YUKTI-${Math.floor(1000 + Math.random() * 9000)}`,
        payment_date: settlementDate,
        gross_amount: grossCollections,
        gateway_fee: processingFee,
        gst_on_fee: gstOnFee,
        refund_amount: refundDeduction,
        net_settlement: netBankSettlement,
        settlement_date: settlementDate,
        bank_ref: bankRef,
        payment_method: 'Credit Card / UPI',
        status: 'settled',
        gl_posted: true,
        reconciliation_status: 'matched'
      };

      await financeService.createRecord('gateway_escrow', recordPayload);
      await refetchState();
      await fetchGatewaysAndTx();

      setSuccessMsg(`Settlement batch posted! ₹${netBankSettlement.toLocaleString('en-IN')} credited to Bank #1000, fee booked to #5010, ITC to #1300.`);
      setIsSettleOpen(false);
    } catch (err: any) {
      setErrorMsg(`Settlement posting failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Calculator Engine Run
  const handleRunCalculator = async () => {
    try {
      const res = await financeService.calculateEngine('gateway-settlement', {
        gross_collections: calcGross,
        gateway_fee_rate: calcMdrRate,
        gst_on_fee: calcGstRate,
        refunds_disputes: calcRefunds
      });
      setCalcResult(res);
    } catch (err: any) {
      setErrorMsg(`Simulation failed: ${err.message}`);
    }
  };

  // Export Transactions to CSV
  const handleExportCsv = () => {
    const data = filteredTransactions.map((tx) => ({
      'Transaction ID': tx.transaction_id || 'N/A',
      'Gateway Ref': tx.settlement_id || 'N/A',
      'Gateway': tx.gateway || 'N/A',
      'Customer / Student': tx.customer || 'N/A',
      'Invoice #': tx.invoice_number || 'N/A',
      'Payment Date': tx.payment_date || 'N/A',
      'Gross Amount (INR)': tx.gross_amount || 0,
      'MDR Fee (INR)': tx.gateway_fee || 0,
      'GST on Fee (INR)': tx.gst_on_fee || 0,
      'Net Bank Settlement (INR)': tx.net_settlement || 0,
      'Settlement Date': tx.settlement_date || 'N/A',
      'Bank Ref (UTR)': tx.bank_ref || 'N/A',
      'Status': tx.status || 'N/A',
      'Reconciliation Status': tx.reconciliation_status || 'N/A',
      'GL Posted': tx.gl_posted ? 'YES' : 'NO'
    }));
    exportToCsv(`Asperion_Gateway_Settlements_${new Date().toISOString().split('T')[0]}.csv`, data);
  };

  const getStatusBadge = (status: string) => {
    const st = (status || '').toLowerCase();
    const stage = LIFECYCLE_STAGES.find((s) => s.key === st);
    if (stage) {
      return (
        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${stage.color}`}>
          {stage.label}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-slate-300 border border-[#E2E8F0] uppercase">
        {status}
      </span>
    );
  };

  const getReconcileBadge = (status?: string) => {
    switch (status) {
      case 'matched':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">MATCHED</span>;
      case 'discrepancy':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">DISCREPANCY</span>;
      case 'exception':
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">EXCEPTION</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-700/40 text-slate-400 border border-[#E2E8F0]">UNRECONCILED</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-[#0F172A] border border-[#1E3A5F] text-white shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Module 11: Payment Settlements &amp; Gateway Escrow
            </span>
            <span className="text-[10px] font-mono text-slate-300 bg-slate-900/80 px-2 py-0.5 rounded border border-[#E2E8F0]">
              Database: data/finance.db
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white m-0">
            Payment Gateway Settlement &amp; Automated Reconciliation
          </h1>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
            End-to-end multi-gateway clearing for Razorpay, Stripe, UPI &amp; NetBanking. Automated T+1/T+2 settlement matching, MDR deduction tracking, GST ITC credit recovery, and double-entry General Ledger posting.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => { refetchState(); fetchGatewaysAndTx(); }}
            disabled={isLoadingTx}
            className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all border border-[#E2E8F0] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingTx ? 'animate-spin' : ''}`} />
            <span>Sync Live</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-all border border-[#E2E8F0] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          {['admin', 'approver', 'founder'].includes(currentRole) && (
            <button
              onClick={() => setIsSettleOpen(true)}
              className="h-9 px-4 rounded-xl bg-[#1D4ED8] hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-teal-900/30 transition-all cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Post Settlement Batch</span>
            </button>
          )}
        </div>
      </div>

      {/* Alerts */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-slate-400 hover:text-white text-xs cursor-pointer">✕</button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-slate-400 hover:text-white text-xs cursor-pointer">✕</button>
        </div>
      )}

      {/* 8 Dynamic KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Total Collections</span>
          <div className="text-base font-black text-slate-900 mt-1">{formatCurrency(kpis.totalCollections)}</div>
          <span className="text-[10px] text-blue-600 font-medium">Gross Captured</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Gross Settlement</span>
          <div className="text-base font-black text-blue-700 mt-1">{formatCurrency(kpis.grossSettlement)}</div>
          <span className="text-[10px] text-slate-500 font-medium">Cleared for Payout</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Gateway Fees</span>
          <div className="text-base font-black text-rose-600 mt-1">{formatCurrency(kpis.totalFees)}</div>
          <span className="text-[10px] text-slate-500 font-medium">A/c #5010 MDR</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">GST on Fees</span>
          <div className="text-base font-black text-blue-700 mt-1">{formatCurrency(kpis.totalGstOnFees)}</div>
          <span className="text-[10px] text-slate-500 font-medium">A/c #1300 18% ITC</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Net Bank Settlement</span>
          <div className="text-base font-black text-emerald-700 mt-1">{formatCurrency(kpis.netSettlementReceived)}</div>
          <span className="text-[10px] text-emerald-600 font-medium">Credited to Bank #1000</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Pending In-Transit</span>
          <div className="text-base font-black text-amber-600 mt-1">{kpis.pendingCount} batches</div>
          <span className="text-[10px] text-slate-500 font-medium">T+1 Pipeline</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Failed / Reversed</span>
          <div className="text-base font-black text-rose-700 mt-1">{kpis.failedCount} records</div>
          <span className="text-[10px] text-slate-500 font-medium">Dropoffs / Chargebacks</span>
        </div>

        <div className="p-3.5 rounded-xl bg-white border border-[#E2E8F0] shadow-sm">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">Unreconciled</span>
          <div className="text-base font-black text-indigo-700 mt-1">{kpis.unreconciledCount} items</div>
          <span className="text-[10px] text-slate-500 font-medium">{kpis.effectiveTakeRate}% Take Rate</span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'overview'
              ? 'bg-[#1D4ED8] text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Overview &amp; Visual Analytics
        </button>
        <button
          onClick={() => setActiveTab('transactions')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'transactions'
              ? 'bg-[#1D4ED8] text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Settlement Transactions ({filteredTransactions.length})
        </button>
        <button
          onClick={() => setActiveTab('gateways')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'gateways'
              ? 'bg-[#1D4ED8] text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Gateway Configurations ({gateways.length})
        </button>
        <button
          onClick={() => setActiveTab('reconciliation')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'reconciliation'
              ? 'bg-[#1D4ED8] text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Reconciliation Engine
        </button>
        <button
          onClick={() => setActiveTab('calculator')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'calculator'
              ? 'bg-[#1D4ED8] text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          MDR &amp; Payout Simulator
        </button>
      </div>

      {/* TAB 1: OVERVIEW & INTERACTIVE CHARTS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Chart 1: Collections vs Net Settlement */}
            <div className="lg:col-span-2 p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                    Gross Collections vs Net Bank Deposit
                  </h3>
                  <p className="text-xs text-slate-500">Timeline of incoming student fees vs cleared liquidity</p>
                </div>
                <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                  Daily Settlement Trajectory
                </span>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={collectionsVsSettlementData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                    <XAxis dataKey="date" stroke="#64748B" tick={{ fontSize: 11 }} />
                    <YAxis stroke="#64748B" tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E3A5F', borderRadius: '10px', color: '#FFF' }}
                      formatter={(v: any) => [formatCurrency(v), 'Amount']}
                    />
                    <Legend />
                    <Bar dataKey="collections" fill="#3B82F6" name="Gross Collections" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="settlements" fill="#1D4ED8" name="Net Bank Settlement" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="fees" fill="#F43F5E" name="Gateway Deductions" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Gateway Volume Share */}
            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider mb-1">Gateway Volume Share</h3>
                <p className="text-xs text-slate-500 mb-4">Volume distribution across providers</p>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={gatewayVolumeShareData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={70}
                        innerRadius={45}
                        paddingAngle={4}
                      >
                        {gatewayVolumeShareData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: any) => [formatCurrency(v), 'Volume']} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 mt-2">
                <span className="font-bold text-slate-900 block mb-0.5">Primary Acquirer:</span>
                Razorpay handles domestic UPI and net banking; Stripe routes international USD student enrollments.
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 3: Lifecycle Status Distribution */}
            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                  8-Stage Settlement Lifecycle Status
                </h3>
                <span className="text-[10px] text-slate-500 font-mono">Count by Phase</span>
              </div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistributionData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={75}
                      label={({ name, percent }: any) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    >
                      {statusDistributionData.map((entry, index) => (
                        <Cell key={`cell-st-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Architecture Card: Accounting Dual-Posting */}
            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <ShieldCheck className="w-5 h-5 text-blue-600" />
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                    Institutional Double-Entry Accounting Architecture
                  </h3>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed mb-4">
                  Compliant with Ind AS 115 and RBI Master Direction on Payment Aggregators (PA-PG). Supports two-step clearing or direct settlement:
                </p>

                <div className="space-y-2.5 font-mono text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-bold text-slate-900 block font-sans">Step 1: Payment Capture</span>
                    <div className="text-slate-600 text-[11px] mt-1">
                      Dr Payment Gateway In-Transit (#1110) / Trade Receivables (#1100)<br />
                      Cr Deferred Revenue (#2100) or Tuition Revenue (#4000)
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200">
                    <span className="font-bold text-blue-900 block font-sans">Step 2: Bank Settlement Credit</span>
                    <div className="text-blue-800 text-[11px] mt-1">
                      Dr Cash in Bank (#1000) [Net Amount Received]<br />
                      Dr Gateway Processing Fee (#5010) [MDR Expense]<br />
                      Dr GST Input Tax Credit (#1300) [18% ITC Recoverable]<br />
                      Cr Payment Gateway In-Transit (#1110) / AR (#1100) [Gross Amount]
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 font-sans mt-3">
                Zero duplicate journals enforced via database reference idempotency keys.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TRANSACTIONS TABLE */}
      {activeTab === 'transactions' && (
        <div className="space-y-4">
          {/* Controls: Search, Filters, Sorting */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-xl bg-white border border-[#E2E8F0] shadow-sm">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search transaction ID, student, invoice, UTR..."
                value={searchTerm}
                onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={gatewayFilter}
                onChange={(e) => { setGatewayFilter(e.target.value); setCurrentPage(1); }}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700 font-medium cursor-pointer"
              >
                <option value="ALL">All Gateways</option>
                <option value="Razorpay">Razorpay</option>
                <option value="Stripe">Stripe</option>
                <option value="UPI Direct / NPCI AutoPay">UPI Direct</option>
                <option value="Cashfree Payments">Cashfree</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700 font-medium cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="settled">Settled</option>
                <option value="settlement_pending">Settlement Pending</option>
                <option value="settlement_processing">Settlement Processing</option>
                <option value="reconciled">Reconciled</option>
                <option value="failed">Failed</option>
              </select>

              <select
                value={reconcileFilter}
                onChange={(e) => { setReconcileFilter(e.target.value); setCurrentPage(1); }}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700 font-medium cursor-pointer"
              >
                <option value="ALL">All Reconciliation</option>
                <option value="matched">Matched</option>
                <option value="discrepancy">Discrepancy</option>
                <option value="exception">Exception</option>
                <option value="unreconciled">Unreconciled</option>
              </select>

              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-700 font-medium cursor-pointer"
              >
                <option value={10}>10 per page</option>
                <option value={15}>15 per page</option>
                <option value={25}>25 per page</option>
                <option value={50}>50 per page</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-sm">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-[#0F172A] text-[11px] font-bold uppercase tracking-wider text-white border-b border-[#1E3A5F]">
                <tr>
                  <th className="py-3 px-4">Transaction / Gateway</th>
                  <th className="py-3 px-4">Student / Invoice</th>
                  <th className="py-3 px-4">Method / Dates</th>
                  <th className="py-3 px-4 text-right cursor-pointer" onClick={() => { setSortField('gross_amount'); setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); }}>
                    Gross Amount {sortField === 'gross_amount' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th className="py-3 px-4 text-right">Fee (MDR + GST)</th>
                  <th className="py-3 px-4 text-right cursor-pointer" onClick={() => { setSortField('net_settlement'); setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc'); }}>
                    Net Settlement {sortField === 'net_settlement' ? (sortOrder === 'asc' ? '↑' : '↓') : ''}
                  </th>
                  <th className="py-3 px-4">Bank Ref (UTR)</th>
                  <th className="py-3 px-4">Lifecycle Status</th>
                  <th className="py-3 px-4">Reconciliation</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {paginatedTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400 font-sans">
                      No settlement transactions matching your filters.
                    </td>
                  </tr>
                ) : (
                  paginatedTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-sans">
                        <div className="font-bold text-slate-900 font-mono text-xs">{tx.transaction_id || `TX-${tx.id}`}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-bold font-sans">
                            {tx.gateway || 'Razorpay'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">{tx.order_id || ''}</span>
                        </div>
                      </td>

                      <td className="py-3 px-4 font-sans text-slate-800">
                        <div className="font-medium text-slate-900 truncate max-w-[180px]">{tx.customer || 'Student Fee Cohort'}</div>
                        <span className="text-[10px] text-slate-500 font-mono">{tx.invoice_number || 'N/A'}</span>
                      </td>

                      <td className="py-3 px-4 font-sans">
                        <div className="text-[11px] font-medium text-slate-700">{tx.payment_method || 'Online Card/UPI'}</div>
                        <span className="text-[10px] text-slate-500 font-mono">Pay: {tx.payment_date || '2026-11-19'}</span>
                      </td>

                      <td className="py-3 px-4 text-right font-bold text-slate-900">
                        {formatCurrency(tx.gross_amount || 0)}
                      </td>

                      <td className="py-3 px-4 text-right font-mono text-rose-600">
                        <div>{formatCurrency(tx.gateway_fee || 0)}</div>
                        <span className="text-[10px] text-blue-700 font-mono">+ {formatCurrency(tx.gst_on_fee || 0)} GST</span>
                      </td>

                      <td className="py-3 px-4 text-right font-black text-emerald-700 text-sm">
                        {formatCurrency(tx.net_settlement || 0)}
                      </td>

                      <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                        {tx.bank_ref || 'PENDING'}
                      </td>

                      <td className="py-3 px-4 font-sans">
                        {getStatusBadge(tx.status)}
                      </td>

                      <td className="py-3 px-4 font-sans">
                        {getReconcileBadge(tx.reconciliation_status)}
                      </td>

                      <td className="py-3 px-4 text-center font-sans">
                        <button
                          onClick={() => setSelectedTx(tx)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center gap-1 mx-auto transition-all cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-[#E2E8F0] text-xs text-slate-600">
            <span>
              Showing {filteredTransactions.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{' '}
              {Math.min(currentPage * pageSize, filteredTransactions.length)} of {filteredTransactions.length} records
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer font-medium"
              >
                Previous
              </button>
              <span className="px-2 font-mono font-bold text-slate-900">
                {currentPage} / {totalPages}
              </span>
              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer font-medium"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GATEWAYS CONFIGURATION */}
      {activeTab === 'gateways' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-800">Connected Payment Gateways &amp; Acquirers</h3>
              <p className="text-xs text-slate-500">Configure MDR fees, settlement timelines, GST rates, and bank accounts.</p>
            </div>
            {['admin', 'approver'].includes(currentRole) && (
              <button
                onClick={() => {
                  setGatewayForm({
                    id: `gw_${Date.now()}`,
                    name: '',
                    merchant_id: '',
                    account_ref: '',
                    settlement_cycle: 'T+1',
                    mdr_percent: 2.0,
                    fixed_fee: 0.0,
                    gst_rate: 18.0,
                    supported_methods: ['UPI', 'Credit Card'],
                    status: 'active'
                  });
                  setIsEditingGateway(true);
                }}
                className="h-9 px-4 rounded-xl bg-[#1D4ED8] hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Payment Gateway</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {gateways.map((gw) => (
              <div key={gw.id} className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-bold text-slate-900 text-sm">{gw.name}</h4>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border uppercase tracking-wider ${
                      gw.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}>
                      {gw.status}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono mb-3">ID: {gw.merchant_id}</div>

                  <div className="space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-2.5">
                    <div className="flex justify-between">
                      <span>Settlement Cycle:</span>
                      <span className="font-semibold text-slate-800">{gw.settlement_cycle}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>MDR Fee:</span>
                      <span className="font-mono font-bold text-rose-600">{gw.mdr_percent}% + ₹{gw.fixed_fee}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>GST on Fee:</span>
                      <span className="font-mono text-blue-700">{gw.gst_rate}% ITC</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Bank Ref A/c:</span>
                      <span className="font-mono text-slate-700">{gw.account_ref}</span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1">
                    {gw.supported_methods.map((m) => (
                      <span key={m} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium">
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                {['admin', 'approver'].includes(currentRole) && (
                  <button
                    onClick={() => {
                      setGatewayForm(gw);
                      setIsEditingGateway(true);
                    }}
                    className="mt-4 w-full py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Edit Gateway Config</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: RECONCILIATION ENGINE */}
      {activeTab === 'reconciliation' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900">Automated Gateway Settlement Reconciliation Engine</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Cross-checks transaction gross amounts, processing fees, GST ITC deductions, and bank credit UTRs.
                </p>
              </div>
              <button
                onClick={handleRunReconciliation}
                disabled={isReconciling}
                className="h-10 px-5 rounded-xl bg-[#1D4ED8] hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-teal-900/20 transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isReconciling ? 'animate-spin' : ''}`} />
                <span>{isReconciling ? 'Reconciling Live...' : 'Run Automated Reconciliation'}</span>
              </button>
            </div>

            {reconcileResult && (
              <div className="mt-4 p-4 rounded-xl bg-blue-50 border border-blue-200 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
                <div>
                  <span className="text-blue-900 font-sans font-bold">Total Processed:</span>
                  <div className="text-base font-bold text-blue-800">{reconcileResult.total_processed} transactions</div>
                </div>
                <div>
                  <span className="text-emerald-900 font-sans font-bold">Successfully Matched:</span>
                  <div className="text-base font-bold text-emerald-700">{reconcileResult.matched_count} records</div>
                </div>
                <div>
                  <span className="text-rose-900 font-sans font-bold">Discrepancies / Mismatches:</span>
                  <div className="text-base font-bold text-rose-700">{reconcileResult.discrepancies_count} records</div>
                </div>
              </div>
            )}

            <div className="mt-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Reconciliation Exception Queue</h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-[#0F172A] text-white text-[11px] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Transaction ID</th>
                      <th className="py-2.5 px-3">Gateway</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3 text-right">Gross Amount</th>
                      <th className="py-2.5 px-3 text-right">Net Expected</th>
                      <th className="py-2.5 px-3 text-right">Net Actual</th>
                      <th className="py-2.5 px-3">Discrepancy Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    {rawTransactions.filter((tx) => tx.reconciliation_status === 'discrepancy' || tx.reconciliation_status === 'exception').length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-slate-400 font-sans">
                          No open reconciliation discrepancies. All transactions matched!
                        </td>
                      </tr>
                    ) : (
                      rawTransactions
                        .filter((tx) => tx.reconciliation_status === 'discrepancy' || tx.reconciliation_status === 'exception')
                        .map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-bold text-slate-900">{tx.transaction_id || `ID-${tx.id}`}</td>
                            <td className="py-2.5 px-3 font-sans">{tx.gateway}</td>
                            <td className="py-2.5 px-3 font-sans">{tx.customer}</td>
                            <td className="py-2.5 px-3 text-right">{formatCurrency(tx.gross_amount || 0)}</td>
                            <td className="py-2.5 px-3 text-right text-blue-700">
                              {formatCurrency((Number(tx.gross_amount) || 0) - (Number(tx.gateway_fee) || 0) - (Number(tx.gst_on_fee) || 0))}
                            </td>
                            <td className="py-2.5 px-3 text-right text-rose-600 font-bold">{formatCurrency(tx.net_settlement || 0)}</td>
                            <td className="py-2.5 px-3 font-sans text-rose-700 text-[11px]">
                              {tx.discrepancy_reason || 'Payment failed or missing settlement deposit credit.'}
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SIMULATOR & CALCULATOR */}
      {activeTab === 'calculator' && (
        <div className="max-w-2xl mx-auto p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm space-y-4">
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-slate-200">
            <DollarSign className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Payment Gateway Take Rate &amp; Net Settlement Calculator</h3>
              <p className="text-xs text-slate-500">Calculate exact fee deductions, GST ITC recovery, and bank deposit.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Gross Payment Volume (INR)</label>
              <input
                type="number"
                value={calcGross}
                onChange={(e) => setCalcGross(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">MDR Fee Rate (%)</label>
              <input
                type="number"
                step="0.001"
                value={calcMdrRate}
                onChange={(e) => setCalcMdrRate(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">GST Rate on Gateway Fees (%)</label>
              <input
                type="number"
                step="0.01"
                value={calcGstRate}
                onChange={(e) => setCalcGstRate(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">Refunds &amp; Disputes (INR)</label>
              <input
                type="number"
                value={calcRefunds}
                onChange={(e) => setCalcRefunds(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
              />
            </div>
          </div>

          <button
            onClick={handleRunCalculator}
            className="w-full py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-500 text-white font-bold uppercase tracking-wider cursor-pointer transition-all shadow-sm"
          >
            Compute Settlement Payout
          </button>

          {calcResult && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 font-mono text-xs mt-3">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-sans">Processing Fee (MDR Expense #5010):</span>
                <span className="text-rose-600 font-bold">{formatCurrency(calcResult.processing_fee)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-sans">GST on Fee (ITC Recoverable #1300):</span>
                <span className="text-blue-700 font-bold">{formatCurrency(calcResult.gst_on_processing_fee)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 font-sans">Total Gateway Deductions:</span>
                <span className="text-slate-900 font-bold">{formatCurrency(calcResult.total_gateway_deductions)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm">
                <span className="text-slate-800 font-sans font-bold">Estimated Net Bank Payout (#1000):</span>
                <span className="text-emerald-700 font-black">{formatCurrency(calcResult.net_bank_settlement)}</span>
              </div>
              <div className="text-[11px] text-slate-500 font-sans pt-1">
                Effective Take Rate: <span className="text-blue-700 font-bold">{calcResult.effective_take_rate_pct}%</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: POST SETTLEMENT BATCH TO GL */}
      {isSettleOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">Post Settlement Batch to General Ledger</h3>
              </div>
              <button onClick={() => setIsSettleOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSettleGateway} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Gateway Provider</label>
                  <select
                    value={selectedGateway}
                    onChange={(e) => setSelectedGateway(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-sans"
                  >
                    {gateways.map((g) => (
                      <option key={g.id} value={g.name}>{g.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Settlement Date</label>
                  <input
                    type="date"
                    value={settlementDate}
                    onChange={(e) => setSettlementDate(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Gross Collections (INR)</label>
                  <input
                    type="number"
                    min="1"
                    value={grossCollections}
                    onChange={(e) => setGrossCollections(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Gateway MDR Fee (Excl. Tax)</label>
                  <input
                    type="number"
                    min="0"
                    value={processingFee}
                    onChange={(e) => setProcessingFee(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-rose-600 font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">18% GST on MDR Fee (ITC)</label>
                  <input
                    type="number"
                    min="0"
                    value={gstOnFee}
                    onChange={(e) => setGstOnFee(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-blue-700 font-mono font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Refunds Deducted</label>
                  <input
                    type="number"
                    min="0"
                    value={refundDeduction}
                    onChange={(e) => setRefundDeduction(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-amber-700 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Clearing Account</label>
                  <select
                    value={clearingAccount}
                    onChange={(e) => setClearingAccount(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-sans"
                  >
                    <option value="1100">1100 - Trade Receivables</option>
                    <option value="1110">1110 - Payment Gateway In-Transit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Bank Reference (UTR)</label>
                  <input
                    type="text"
                    value={bankRef}
                    onChange={(e) => setBankRef(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-600 font-semibold mb-1">Accounting Memo</label>
                <input
                  type="text"
                  value={settlementMemo}
                  onChange={(e) => setSettlementMemo(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-sans"
                  required
                />
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between text-xs">
                <span className="text-blue-900 font-semibold">Net Credit to Cash in Bank (#1000):</span>
                <span className="font-mono text-emerald-800 font-black text-sm">
                  {formatCurrency(grossCollections - processingFee - gstOnFee - refundDeduction)}
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsSettleOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-500 text-white font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Posting...' : 'Post to Ledger'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: TRANSACTION DETAIL MODAL */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">Settlement Transaction Details</h3>
              </div>
              <button onClick={() => setSelectedTx(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">✕</button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono">
                <div>
                  <span className="text-slate-500 font-sans text-[11px] block">Transaction ID:</span>
                  <span className="font-bold text-slate-900">{selectedTx.transaction_id || `ID-${selectedTx.id}`}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-sans text-[11px] block">Settlement Ref ID:</span>
                  <span className="font-bold text-slate-900">{selectedTx.settlement_id || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-sans text-[11px] block">Gateway:</span>
                  <span className="font-bold text-purple-700 font-sans">{selectedTx.gateway || 'Razorpay'}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-sans text-[11px] block">Payment Method:</span>
                  <span className="font-bold text-slate-800 font-sans">{selectedTx.payment_method || 'Online'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 font-sans">
                <div>
                  <span className="text-slate-500 text-[11px] block">Student / Customer:</span>
                  <span className="font-semibold text-slate-900">{selectedTx.customer || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Invoice Number:</span>
                  <span className="font-mono text-slate-800">{selectedTx.invoice_number || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Payment Date:</span>
                  <span className="font-mono text-slate-800">{selectedTx.payment_date || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Settlement Date:</span>
                  <span className="font-mono text-slate-800">{selectedTx.settlement_date || 'N/A'}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 font-mono space-y-1">
                <div className="flex justify-between text-slate-700">
                  <span>Gross Collections:</span>
                  <span className="font-bold text-slate-900">{formatCurrency(selectedTx.gross_amount || 0)}</span>
                </div>
                <div className="flex justify-between text-rose-600">
                  <span>MDR Processing Fee:</span>
                  <span>- {formatCurrency(selectedTx.gateway_fee || 0)}</span>
                </div>
                <div className="flex justify-between text-blue-700">
                  <span>GST on MDR Fee (18% ITC):</span>
                  <span>- {formatCurrency(selectedTx.gst_on_fee || 0)}</span>
                </div>
                <div className="flex justify-between text-slate-900 font-bold border-t border-blue-200 pt-1 text-sm">
                  <span>Net Bank Settlement:</span>
                  <span className="text-emerald-700 font-black">{formatCurrency(selectedTx.net_settlement || 0)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-slate-500 text-[11px] block">Lifecycle Status:</span>
                  {getStatusBadge(selectedTx.status)}
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Reconciliation Status:</span>
                  {getReconcileBadge(selectedTx.reconciliation_status)}
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: EDIT GATEWAY CONFIG */}
      {isEditingGateway && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Configure Payment Gateway</h3>
              <button onClick={() => setIsEditingGateway(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveGateway} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-600 font-semibold mb-1">Gateway Name</label>
                <input
                  type="text"
                  value={gatewayForm.name}
                  onChange={(e) => setGatewayForm({ ...gatewayForm, name: e.target.value })}
                  placeholder="e.g. Razorpay Live"
                  className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Merchant ID</label>
                  <input
                    type="text"
                    value={gatewayForm.merchant_id}
                    onChange={(e) => setGatewayForm({ ...gatewayForm, merchant_id: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Settlement Cycle</label>
                  <input
                    type="text"
                    value={gatewayForm.settlement_cycle}
                    onChange={(e) => setGatewayForm({ ...gatewayForm, settlement_cycle: e.target.value })}
                    placeholder="T+1"
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">MDR Fee (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={gatewayForm.mdr_percent}
                    onChange={(e) => setGatewayForm({ ...gatewayForm, mdr_percent: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Fixed Fee (₹)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={gatewayForm.fixed_fee}
                    onChange={(e) => setGatewayForm({ ...gatewayForm, fixed_fee: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">GST Rate (%)</label>
                  <input
                    type="number"
                    step="1"
                    value={gatewayForm.gst_rate}
                    onChange={(e) => setGatewayForm({ ...gatewayForm, gst_rate: Number(e.target.value) })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Account Reference</label>
                  <input
                    type="text"
                    value={gatewayForm.account_ref}
                    onChange={(e) => setGatewayForm({ ...gatewayForm, account_ref: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-semibold mb-1">Status</label>
                  <select
                    value={gatewayForm.status}
                    onChange={(e) => setGatewayForm({ ...gatewayForm, status: e.target.value as any })}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingGateway(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-500 text-white font-bold uppercase tracking-wider cursor-pointer"
                >
                  Save Gateway
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
