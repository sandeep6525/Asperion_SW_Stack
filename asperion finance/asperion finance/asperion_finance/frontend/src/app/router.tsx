import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { ProtectedRoute } from './routeGuards';
import { LoginPage, UnauthorizedPage, SessionExpiredPage } from '../features/auth';

import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { FinanceRegistersPage } from '../pages/registers/FinanceRegistersPage';
import { LedgerJournalsPage } from '../pages/ledger/LedgerJournalsPage';
import { ThreeStatementFinancialsPage } from '../pages/statements/ThreeStatementFinancialsPage';
import { CfoWorkspacePage } from '../pages/cfo/CfoWorkspacePage';

// Dedicated Modular Feature Pages
import { BusinessTechIntegrationPage } from '../features/business-tech';
import { ArchitecturesStrategiesPage } from '../features/architectures';
import { BankingDashboardPage } from '../features/banking';
import { ArApAgingPage } from '../features/receivables-payables';
import { TaxCompliancePage } from '../features/tax-compliance';
import { GatewaySettlementPage } from '../features/gateway-settlement';
import { CapTablePage } from '../features/cap-table';
import { AiEconomicsPage } from '../features/ai-economics';
import { BatchOperationsPage } from '../features/batch-operations';
import { InvestorsPage } from '../features/investors';
import { CfaMetricsPage } from '../features/financial-health';
import { PlanningPage } from '../features/planning';
import { BoardReportPage } from '../features/board-reports';
import { ControlsClosePage } from '../features/controls-close';
import { ConnectorsPage } from '../features/administration';
import { SecurityGuardrailsPage } from '../features/audit';
import { FinancialHealthRatiosPage } from '../features/financial-health/pages/FinancialHealthRatiosPage';
import { ScenarioTestingPage } from '../features/scenario-testing/pages/ScenarioTestingPage';
import { FinancialReportsPdfPage } from '../features/board-reports/pages/FinancialReportsPdfPage';

// Remaining Supporting Modules
import {
  EnterpriseStructurePage,
} from '../pages/modules/AllModulePages';

export const router = createBrowserRouter([
  // Public Authentication Routes
  { path: '/login', element: <LoginPage /> },
  { path: '/unauthorized', element: <UnauthorizedPage /> },
  { path: '/session-expired', element: <SessionExpiredPage /> },

  // Protected Enterprise Application Shell
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'business-tech', element: <BusinessTechIntegrationPage /> },
      { path: 'business-tech-integration', element: <BusinessTechIntegrationPage /> },
      { path: 'cfa-metrics', element: <CfaMetricsPage /> },
      { path: 'architectures', element: <ArchitecturesStrategiesPage /> },
      { path: 'architectures-strategies', element: <ArchitecturesStrategiesPage /> },
      {
        path: 'board-report',
        element: (
          <ProtectedRoute requiredPermission="board_report.view">
            <BoardReportPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'statements',
        element: (
          <ProtectedRoute requiredPermission="statements.view">
            <ThreeStatementFinancialsPage />
          </ProtectedRoute>
        ),
      },
      { path: 'enterprise-structure', element: <EnterpriseStructurePage /> },
      {
        path: 'ledger',
        element: (
          <ProtectedRoute requiredPermission="ledger.view">
            <LedgerJournalsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'finance-registers',
        element: (
          <ProtectedRoute requiredPermission="registers.view">
            <FinanceRegistersPage />
          </ProtectedRoute>
        ),
      },
      { path: 'ar-ap-aging', element: <ArApAgingPage /> },
      {
        path: 'banking',
        element: (
          <ProtectedRoute requiredPermission="banking.view">
            <BankingDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'banking-cash',
        element: (
          <ProtectedRoute requiredPermission="banking.view">
            <BankingDashboardPage />
          </ProtectedRoute>
        ),
      },
      { path: 'gateway-settlement', element: <GatewaySettlementPage /> },
      {
        path: 'cap-table',
        element: (
          <ProtectedRoute requiredPermission="cap_table.view">
            <CapTablePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'cap-table-waterfall',
        element: (
          <ProtectedRoute requiredPermission="cap_table.view">
            <CapTablePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'investors',
        element: (
          <ProtectedRoute requiredPermission="investors.view">
            <InvestorsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'investors-stakeholders',
        element: (
          <ProtectedRoute requiredPermission="investors.view">
            <InvestorsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'cfo-workspace',
        element: (
          <ProtectedRoute requiredPermission="cfo_workspace.view">
            <CfoWorkspacePage />
          </ProtectedRoute>
        ),
      },
      { path: 'ai-economics', element: <AiEconomicsPage /> },
      { path: 'ai-compute', element: <AiEconomicsPage /> },
      {
        path: 'batch-operations',
        element: (
          <ProtectedRoute requiredPermission="batch_operations.view">
            <BatchOperationsPage />
          </ProtectedRoute>
        ),
      },
      { path: 'planning', element: <PlanningPage /> },
      { path: 'planning-calculators', element: <PlanningPage /> },
      { path: 'financial-health', element: <FinancialHealthRatiosPage /> },
      { path: 'security-guardrails', element: <SecurityGuardrailsPage /> },
      { path: 'security', element: <SecurityGuardrailsPage /> },
      { path: 'reports', element: <FinancialReportsPdfPage /> },
      { path: 'financial-reports', element: <FinancialReportsPdfPage /> },
      {
        path: 'tax-compliance',
        element: (
          <ProtectedRoute requiredPermission="tax_compliance.view">
            <TaxCompliancePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'controls-close',
        element: (
          <ProtectedRoute requiredPermission="controls_close.view">
            <ControlsClosePage />
          </ProtectedRoute>
        ),
      },
      { path: 'connectors', element: <ConnectorsPage /> },
      { path: 'scenarios', element: <ScenarioTestingPage /> },
      { path: 'scenario-stress-testing', element: <ScenarioTestingPage /> },
      { path: '*', element: <Navigate to="/dashboard" replace /> },
    ],
  },
]);
