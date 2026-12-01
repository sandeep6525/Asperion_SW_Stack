import { apiClient } from './apiClient';
import { AppState, UserProfile } from '../types/finance';

export const financeService = {
  // Public user switching list
  getUsers: async (): Promise<Record<string, UserProfile>> => {
    const res = await apiClient.get<Record<string, UserProfile>>('/users');
    return res.data;
  },

  // Main hydrated state
  getState: async (): Promise<AppState> => {
    const res = await apiClient.get<AppState>('/state');
    return res.data;
  },

  // Health
  getHealth: async () => {
    const res = await apiClient.get('/health');
    return res.data;
  },

  // Seed sample data
  seedDemoData: async () => {
    const res = await apiClient.post('/seed', {});
    return res.data;
  },

  // Post single journal
  postJournal: async (journal: any) => {
    const res = await apiClient.post('/journals', journal);
    return res.data;
  },

  // Post batch journals
  postBatchJournals: async (journals: any[]) => {
    const res = await apiClient.post('/journals/batch', { journals });
    return res.data;
  },

  // Close period
  closePeriod: async (period: string) => {
    const res = await apiClient.post('/close', { period });
    return res.data;
  },

  // Save assumptions
  saveAssumptions: async (assumptions: any) => {
    const res = await apiClient.post('/assumptions', assumptions);
    return res.data;
  },

  // Execute any of the 50 analytical engines
  calculateEngine: async (engineKey: string, inputData: any) => {
    const res = await apiClient.post(`/calculate/${engineKey}`, inputData);
    return res.data;
  },

  // 27 Registers CRUD
  createRecord: async (module: string, payload: any) => {
    const res = await apiClient.post(`/records/${module}`, payload);
    return res.data;
  },

  updateRecord: async (id: number, payload: any) => {
    const res = await apiClient.post(`/records/update/${id}`, payload);
    return res.data;
  },

  deleteRecord: async (id: number) => {
    const res = await apiClient.post(`/records/delete/${id}`, {});
    return res.data;
  },

  transitionRecord: async (id: number, version: number, status: string) => {
    const res = await apiClient.post(`/transition/${id}`, { version, status });
    return res.data;
  },

  // Sub-ledger integration posting
  integratePosting: async (itype: string, payload: any) => {
    const res = await apiClient.post(`/integrate/${itype}`, payload);
    return res.data;
  },

  // Verify HMAC audit trail
  verifyAudit: async () => {
    const res = await apiClient.get('/audit/verify');
    return res.data;
  },

  // Get raw audit log
  getAuditLogs: async () => {
    const res = await apiClient.get('/audit');
    return res.data;
  },

  // Connectors
  getConnectors: async () => {
    const res = await apiClient.get('/connectors');
    return res.data;
  },

  // Guardrails validation
  validateGuardrails: async (data: Record<string, string>) => {
    const res = await apiClient.post('/guardrails/validate', data);
    return res.data;
  },

  // Assemble formal reports
  assembleReport: async (params: any) => {
    const res = await apiClient.post('/reports/assemble', params);
    return res.data;
  },

  // Segments CRUD & Lifecycle
  getSegments: async () => {
    const res = await apiClient.get('/segments');
    return res.data;
  },

  createSegment: async (data: { name: string; description?: string }) => {
    const res = await apiClient.post('/segments', data);
    return res.data;
  },

  updateSegment: async (data: { name: string; description?: string; archived?: boolean; new_name?: string }) => {
    const res = await apiClient.post('/segments/update', data);
    return res.data;
  },

  archiveSegment: async (data: { name: string; archived?: boolean }) => {
    const res = await apiClient.post('/segments/archive', data);
    return res.data;
  },

  // Integration Matrix
  getIntegrationMatrix: async () => {
    const res = await apiClient.get('/integration-matrix');
    return res.data;
  },

  // Architectures and Strategies
  getArchitecturesAndStrategies: async () => {
    const res = await apiClient.get('/architectures-and-strategies');
    return res.data;
  },

  // CFA Metrics Pack
  getCfaMetrics: async () => {
    const res = await apiClient.get('/cfa-metrics');
    return res.data;
  },

  // AI Economics Analytics
  getAiEconomicsAnalytics: async () => {
    const res = await apiClient.get('/ai-economics/analytics');
    return res.data;
  },

  // Batch Operations Summary
  getBatchOperationsSummary: async () => {
    const res = await apiClient.get('/batch-operations/summary');
    return res.data;
  },

  // Security Audit Summary
  getSecurityAuditSummary: async () => {
    const res = await apiClient.get('/security/audit-summary');
    return res.data;
  },

  unlockUser: async (target: string) => {
    const res = await apiClient.post('/security/unlock-user', { username: target });
    return res.data;
  },

  // Tax & Compliance Hub
  getTaxHub: async () => {
    const res = await apiClient.get('/tax/hub');
    return res.data;
  },

  // Controls & Close Hub
  getControlsHub: async () => {
    const res = await apiClient.get('/controls/hub');
    return res.data;
  },

  unlockPeriod: async (period: string) => {
    const res = await apiClient.post('/unlock-period', { period });
    return res.data;
  },

  // Connectors synchronization
  syncConnector: async (provider: string, payload: any = {}) => {
    const res = await apiClient.post('/connectors/sync', { provider, payload });
    return res.data;
  },

  // Payment Gateways Management
  getGateways: async () => {
    const res = await apiClient.get('/gateways');
    return res.data;
  },

  saveGateways: async (gateways: any[]) => {
    const res = await apiClient.post('/gateways', gateways);
    return res.data;
  },

  // Gateway Settlement Transactions
  getGatewayTransactions: async () => {
    const res = await apiClient.get('/gateway/transactions');
    return res.data;
  },

  reconcileGatewaySettlements: async () => {
    const res = await apiClient.post('/gateway/reconcile', {});
    return res.data;
  },

  integrateGatewaySettlement: async (payload: {
    gross_collections: number;
    processing_fee: number;
    gst_on_processing_fee?: number;
    net_bank_settlement: number;
    reference?: string;
    day?: string;
    segment?: string;
    memo?: string;
    clearing_account?: string;
  }) => {
    const res = await apiClient.post('/integrate/gateway-settlement', payload);
    return res.data;
  }
};

