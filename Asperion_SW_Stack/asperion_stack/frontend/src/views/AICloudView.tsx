import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

export const AICloudView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'models' | 'mcps' | 'cloud' | 'certs' | 'alerts'>('models');
  const [aiModal, setAiModal] = useState<'models' | 'mcps' | 'cloud' | 'certs' | 'alerts' | null>(null);
  const [aiForm, setAiForm] = useState<Record<string, string>>({});
  const [aiSaving, setAiSaving] = useState(false);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [alertForm, setAlertForm] = useState({
    rule_code: '',
    target_role: 'Sole Director & Head of Finance (Varadi Vijay)',
    title: 'Statutory Compliance / Critical Escalation Notice',
    severity: 'CRITICAL',
    message: 'Immediate intervention required: Verified statutory invariant trigger flagged. Please review in executive cockpit.',
  });
  const [overview, setOverview] = useState<any>(null);

  const [models, setModels] = useState<any[]>([]);
  const [mcps, setMcps] = useState<any[]>([]);
  const [cloudNodes, setCloudNodes] = useState<any[]>([]);
  const [certs, setCerts] = useState<any[]>([]);
  const [alertRules, setAlertRules] = useState<any[]>([]);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [overRes, modRes, mcpRes, nodeRes, certRes, ruleRes] = await Promise.all([
        axios.get('/api/v1/ai-cloud/overview').catch(() => null),
        axios.get('/api/v1/ai-cloud/ai-models').catch(() => null),
        axios.get('/api/v1/ai-cloud/mcp-servers').catch(() => null),
        axios.get('/api/v1/ai-cloud/cloud-nodes').catch(() => null),
        axios.get('/api/v1/ai-cloud/certificates').catch(() => null),
        axios.get('/api/v1/ai-cloud/alert-rules').catch(() => null),
      ]);

      if (overRes?.data) setOverview(overRes.data);

      if (Array.isArray(modRes?.data)) {
        setModels(modRes.data.map((m: any) => ({
          code: m.endpoint_code || m.code || `EP-${m.id}`,
          name: m.model_name || m.name,
          provider: m.provider || 'Enterprise Cloud',
          role: m.model_family || m.role || 'Enterprise AI',
          context: m.context_window_tokens ? `${m.context_window_tokens.toLocaleString()} Tokens` : m.context || '128K Tokens',
          limits: m.rpm_limit ? `${m.rpm_limit} RPM / ${Math.round((m.tpm_limit || 0) / 1000)}K TPM` : m.limits || '60 RPM',
          latency: m.avg_latency_ms ? `${Math.round(m.avg_latency_ms)}ms` : m.latency || '240ms',
          cost: m.cost_per_million_tokens_inr ? `₹${m.cost_per_million_tokens_inr} / 1M` : m.cost || '₹100 / 1M',
          spend: m.current_month_usage_inr != null ? `₹${Number(m.current_month_usage_inr).toLocaleString('en-IN')}` : m.spend || '₹0',
          budget: m.monthly_budget_inr != null ? `₹${Number(m.monthly_budget_inr).toLocaleString('en-IN')}` : m.budget || '₹20,000',
          spend_pct: m.monthly_budget_inr ? Math.round(((m.current_month_usage_inr || 0) / m.monthly_budget_inr) * 100) : 0,
          vault: m.api_key_vault_ref || m.vault || 'VAULT-SEC-01',
        })));
      }

      if (Array.isArray(mcpRes?.data)) {
        setMcps(mcpRes.data.map((s: any) => ({
          server_id: s.server_id,
          name: s.name,
          command: s.endpoint_or_command || s.command,
          transport: s.transport_type || s.transport || 'stdio',
          protocol_version: s.protocol_version || '2024-11-05',
          auth_mode: s.auth_mode || 'IAM_OIDC_Role',
          tools_count: s.exposed_tools_count ?? 0,
          resources_count: s.exposed_resources_count ?? 0,
          ping_status: s.last_ping_status || (s.is_connected ? 'Healthy' : 'Offline'),
          description: s.description || 'Enterprise MCP Integration Bridge',
        })));
      }

      if (Array.isArray(nodeRes?.data)) {
        setCloudNodes(nodeRes.data.map((n: any) => ({
          region: `${n.cloud_provider} ${n.region}`,
          cluster: n.cluster_or_service_name || n.node_code,
          nodes: n.compute_capacity || '8 Nodes',
          pods: n.resource_type || 'Active Workload',
          health: n.uptime_sla_pct ? `${n.uptime_sla_pct}%` : '99.9%',
          role: n.technical_lead ? `Lead: ${n.technical_lead}` : 'Enterprise Cluster',
        })));
      }

      if (Array.isArray(certRes?.data)) {
        setCerts(certRes.data.map((c: any) => ({
          code: c.cert_code || `DSC-${c.id}`,
          name: c.certificate_name || c.name,
          entity: c.subject_entity || 'ASPERION DIGITAL TECHNOLOGIES',
          ca: c.issuing_authority || c.ca,
          algo: `${c.key_algorithm || ''} (${c.fips_compliance_level || 'FIPS 140-3'})`,
          fp: c.public_key_fingerprint ? `${c.public_key_fingerprint.slice(0, 16)}...` : '-',
          val: c.days_until_expiry != null ? `${c.days_until_expiry} Days Left` : '-',
          status: c.status?.toUpperCase() || 'VALID',
        })));
      }

      if (Array.isArray(ruleRes?.data)) {
        const mappedRules = ruleRes.data.map((r: any) => ({
          rule_code: r.rule_code,
          title: r.title,
          target: r.target_head_role || 'Sole Director',
          channel: r.dispatch_channels || 'WhatsApp + Email',
          threshold: r.trigger_condition || 'Invariant Trigger',
          status: r.is_active ? 'ACTIVE' : 'STANDBY',
        }));
        setAlertRules(mappedRules);
        if (mappedRules.length > 0 && !alertForm.rule_code) {
          setAlertForm((prev) => ({ ...prev, rule_code: mappedRules[0].rule_code }));
        }
      }
    } catch (err) {
      console.error('Failed to load AI Cloud telemetry:', err);
    } finally {
      setLoading(false);
    }
  }, [alertForm.rule_code]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePingMCP = async (serverId: string) => {
    if (!serverId) return;
    setBusy(true);
    try {
      const res = await axios.post(`/api/v1/ai-cloud/mcp-servers/${encodeURIComponent(serverId)}/ping`);
      showFeedback('success', `MCP ${serverId}: ${res.data?.latency || 'Healthy'}`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || `Failed to ping MCP ${serverId}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleDispatchAlert = async (ruleCode: string, customMessage?: string) => {
    const code = ruleCode || alertRules[0]?.rule_code;
    if (!code) {
      showFeedback('error', 'No executive alert rule configured to dispatch.');
      return;
    }
    setBusy(true);
    try {
      await axios.post(`/api/v1/ai-cloud/alert-rules/${encodeURIComponent(code)}/dispatch`, null, {
        params: customMessage ? { custom_message: customMessage } : undefined,
      });
      setIsAlertModalOpen(false);
      showFeedback('success', `Executive alert (${code}) transmitted via WhatsApp Cloud API, SES & Header Tray!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to dispatch executive alert.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
        </div>
      )}

      {/* Top Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-slate-200 gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-microchip text-violet-600"></i>
              AI APIs, Model Context Protocol (MCP), Multi-Cloud &amp; Authenticity Mesh
            </h2>
            <span className="bg-violet-100 text-violet-800 border border-violet-300 px-2.5 py-0.5 rounded-full text-xs font-semibold">
              Enterprise Agentic Layer
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Operationalize Multimodal Reasoning LLMs (Gemini 2.5 Pro, Claude 3.7, DeepSeek-R1), Open Standard Model Context Protocol (MCP) tool servers, multi-region Kubernetes topology, and FIPS-compliant cryptographic authenticity certificates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsAlertModalOpen(true)}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow"
          >
            <i className="fa-solid fa-bullhorn"></i> Dispatch Head Alert
          </button>
          <button
            onClick={loadData}
            disabled={loading}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
          >
            <i className={`fa-solid fa-arrows-rotate ${loading ? 'fa-spin' : ''}`}></i> Refresh Mesh
          </button>
        </div>
      </div>

      {/* Telemetry KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between stat-card">
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">AI API Token Budget</div>
            <div className="text-2xl font-black text-violet-600 mt-1">
              {loading ? '...' : `₹${Number(overview?.ai_total_spend_inr ?? overview?.monthly_spend ?? 0).toLocaleString('en-IN')} / ₹${Number(overview?.ai_total_budget_inr ?? overview?.monthly_budget ?? 0).toLocaleString('en-IN')}`}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              {overview?.ai_budget_utilization_pct != null ? `${overview.ai_budget_utilization_pct}% monthly token budget utilized` : 'Monthly token budget'}
            </div>
          </div>
          <div className="w-12 h-12 bg-violet-50 rounded-xl flex items-center justify-center text-violet-600 text-xl border border-violet-100">
            <i className="fa-solid fa-brain"></i>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between stat-card">
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Connected MCP Servers</div>
            <div className="text-2xl font-black text-indigo-600 mt-1">{mcps.length} Active</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Model Context Protocol Bridges</div>
          </div>
          <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 text-xl border border-indigo-100">
            <i className="fa-solid fa-network-wired"></i>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between stat-card">
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Cloud SLA Uptime</div>
            <div className="text-2xl font-black text-emerald-600 mt-1">{overview?.cloud_uptime || (overview?.cloud_sla_uptime_pct != null ? `${overview.cloud_sla_uptime_pct}%` : '99.98%')}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Multi-Region Kubernetes & CDN</div>
          </div>
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 text-xl border border-emerald-100">
            <i className="fa-solid fa-cloud"></i>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between stat-card">
          <div>
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Authenticity Certs</div>
            <div className="text-2xl font-black text-teal-600 mt-1">{certs.length} Trusted</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Class 3 DSC & Document Seals</div>
          </div>
          <div className="w-12 h-12 bg-teal-50 rounded-xl flex items-center justify-center text-teal-600 text-xl border border-teal-100">
            <i className="fa-solid fa-stamp"></i>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 gap-6 text-sm font-semibold">
        <button
          onClick={() => setActiveTab('models')}
          className={`py-2 flex items-center gap-2 border-b-2 transition ${
            activeTab === 'models'
              ? 'border-violet-600 text-violet-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <i className="fa-solid fa-robot"></i> AI Model APIs & Quotas ({models.length})
        </button>
        <button
          onClick={() => setActiveTab('mcps')}
          className={`py-2 flex items-center gap-2 border-b-2 transition ${
            activeTab === 'mcps'
              ? 'border-violet-600 text-violet-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <i className="fa-solid fa-cubes-stacked"></i> MCP Tool Servers ({mcps.length})
        </button>
        <button
          onClick={() => setActiveTab('cloud')}
          className={`py-2 flex items-center gap-2 border-b-2 transition ${
            activeTab === 'cloud'
              ? 'border-violet-600 text-violet-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <i className="fa-solid fa-server"></i> Multi-Cloud Topology ({cloudNodes.length})
        </button>
        <button
          onClick={() => setActiveTab('certs')}
          className={`py-2 flex items-center gap-2 border-b-2 transition ${
            activeTab === 'certs'
              ? 'border-violet-600 text-violet-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <i className="fa-solid fa-certificate"></i> Authenticity & Signatures ({certs.length})
        </button>
        <button
          onClick={() => setActiveTab('alerts')}
          className={`py-2 flex items-center gap-2 border-b-2 transition ${
            activeTab === 'alerts'
              ? 'border-violet-600 text-violet-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <i className="fa-solid fa-bell-concierge"></i> Executive Alerts ({alertRules.length})
        </button>
        <button
          type="button"
          onClick={() => {
            if (activeTab === 'alerts') setIsAlertModalOpen(true);
            else { setAiForm({}); setAiModal(activeTab); }
          }}
          className="ml-auto my-1 px-3 py-1.5 bg-violet-600 hover:bg-violet-700 text-white rounded-lg text-xs font-bold shadow-sm flex items-center gap-1.5"
        >
          <i className="fa-solid fa-plus" />
          {activeTab === 'models' && 'Add AI Model API'}
          {activeTab === 'mcps' && 'Add MCP Server'}
          {activeTab === 'cloud' && 'Add Cloud Environment'}
          {activeTab === 'certs' && 'Add Authenticity Certificate'}
          {activeTab === 'alerts' && 'Create Executive Alert'}
        </button>
      </div>

      {/* TAB 1: AI MODEL ENDPOINTS */}
      {activeTab === 'models' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-3 bg-slate-50 border-b flex justify-between items-center text-xs">
              <span className="font-bold text-slate-700 uppercase">Production Reasoning LLMs & Vector Embeddings</span>
              <span className="text-slate-500 font-medium">Zero Data-Retention Agreements Active ({models.length} Models)</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-600 border-b">
                    <th className="p-3 font-semibold">Endpoint Code</th>
                    <th className="p-3 font-semibold">Model Name & Provider</th>
                    <th className="p-3 font-semibold">Family / Role</th>
                    <th className="p-3 font-semibold">Context Window</th>
                    <th className="p-3 font-semibold">Rate Limits</th>
                    <th className="p-3 font-semibold">Latency / Cost</th>
                    <th className="p-3 font-semibold">Monthly Spend / Budget</th>
                    <th className="p-3 font-semibold">Vault Credential</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {models.map((m, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition">
                      <td className="p-3 font-mono font-bold text-violet-700">{m.code}</td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{m.name}</div>
                        <div className="text-[11px] text-slate-500">{m.provider}</div>
                      </td>
                      <td className="p-3 text-slate-600">{m.role}</td>
                      <td className="p-3 font-mono text-slate-700">{m.context}</td>
                      <td className="p-3 text-slate-500">{m.limits}</td>
                      <td className="p-3">
                        <div className="font-mono text-emerald-600 font-semibold">{m.latency}</div>
                        <div className="text-[10px] text-slate-400">{m.cost}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{m.spend} / {m.budget}</div>
                        <div className="w-24 bg-slate-200 h-1.5 rounded-full mt-1 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${m.spend_pct >= 90 ? 'bg-rose-500' : 'bg-violet-600'}`}
                            style={{ width: `${Math.min(100, m.spend_pct)}%` }}
                          />
                        </div>
                      </td>
                      <td className="p-3 font-mono text-[10px] text-slate-500">{m.vault}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MCP SERVERS */}
      {activeTab === 'mcps' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {mcps.map((s, idx) => (
            <div key={s.server_id || idx} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between stat-card">
              <div>
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div>
                    <div className="font-mono text-[10px] font-bold text-indigo-600 uppercase">{s.server_id || `MCP-${idx + 1}`}</div>
                    <h4 className="font-bold text-slate-900 text-sm">{s.name}</h4>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 shrink-0">
                    &bull; {s.ping_status || s.status || 'Healthy'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mb-3">{s.description}</p>
                <div className="space-y-1 text-[11px] text-slate-500 mb-3">
                  <div>Transport: <strong className="font-mono text-indigo-700">{s.transport} ({s.protocol_version || '2024-11-05'})</strong></div>
                  <div>Endpoint / Execution: <code className="font-mono text-slate-800">{s.command}</code></div>
                  <div>Authentication: <strong className="font-mono text-slate-700">{s.auth_mode || 'IAM_OIDC_Role'}</strong></div>
                </div>
              </div>
              <div className="flex justify-between items-center text-xs border-t pt-3">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 font-bold rounded text-[11px]">{s.tools_count} Tools</span>
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold rounded text-[11px]">{s.resources_count ?? 0} Resources</span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePingMCP(s.server_id)}
                  className="px-3 py-1 bg-slate-100 hover:bg-indigo-50 text-indigo-700 border border-slate-200 rounded-lg text-[11px] font-bold flex items-center gap-1"
                >
                  <i className="fa-solid fa-bolt" /> Ping Test
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: CLOUD TOPOLOGY */}
      {activeTab === 'cloud' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {cloudNodes.map((c, i) => (
            <div key={i} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between stat-card">
              <div>
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-bold text-slate-800">{c.region}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">HEALTHY</span>
                </div>
                <div className="font-mono text-xs text-indigo-600 font-semibold mb-1">{c.cluster}</div>
                <p className="text-xs text-slate-500 mb-3">{c.role}</p>
              </div>
              <div className="border-t pt-3 flex justify-between text-xs text-slate-600 font-mono">
                <span>{c.nodes}</span>
                <span>{c.pods}</span>
                <span className="text-emerald-600 font-bold">{c.health}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: AUTHENTICITY CERTIFICATES */}
      {activeTab === 'certs' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-3 bg-slate-50 border-b flex justify-between items-center text-xs">
            <span className="font-bold text-slate-700 uppercase">Cryptographic Authenticity & Digital Seal Registry</span>
            <span className="text-slate-500">Non-Repudiation Verified</span>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-600 border-b">
                <th className="p-3 font-semibold">Cert Code</th>
                <th className="p-3 font-semibold">Certificate Name & Entity</th>
                <th className="p-3 font-semibold">Issuing CA</th>
                <th className="p-3 font-semibold">Algorithm & FIPS Level</th>
                <th className="p-3 font-semibold">SHA-256 Fingerprint</th>
                <th className="p-3 font-semibold">Validity</th>
                <th className="p-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {certs.map((c, i) => (
                <tr key={i} className="hover:bg-slate-50 transition">
                  <td className="p-3 font-mono font-bold text-teal-700">{c.code}</td>
                  <td className="p-3 font-semibold text-slate-800">{c.name}</td>
                  <td className="p-3 text-slate-600">{c.ca}</td>
                  <td className="p-3 text-slate-500">{c.algo}</td>
                  <td className="p-3 font-mono text-[10px] text-slate-400">{c.fp}</td>
                  <td className="p-3 font-medium text-slate-700">{c.val}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      {c.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: ALERTS */}
      {activeTab === 'alerts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {alertRules.map((a, i) => (
            <div key={i} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between stat-card">
              <div>
                <div className="flex justify-between items-start mb-1">
                  <h4 className="font-bold text-slate-800 text-xs">{a.title}</h4>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-rose-100 text-rose-800">
                    {a.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 mt-1">Recipient: <strong className="text-slate-800">{a.target}</strong></div>
                <div className="text-[11px] text-slate-500 mt-0.5">Route: {a.channel}</div>
              </div>
              <div className="border-t pt-2 mt-3 flex justify-between text-[11px] text-slate-400 font-mono">
                <span>Threshold: {a.threshold}</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleDispatchAlert(a.rule_code)}
                  className="text-violet-600 hover:text-violet-800 font-bold"
                >
                  Test Ping
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL: TRIGGER OMNI-HEAD ALERT DISPATCH */}
      {isAlertModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-bullhorn text-rose-600 text-lg"></i>
                <h3 className="font-bold text-slate-800 text-base">Dispatch Verified Alert to Department Head</h3>
              </div>
              <button onClick={() => setIsAlertModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-sm">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleDispatchAlert(alertForm.rule_code, `${alertForm.title} — ${alertForm.message}`);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Department Head &amp; Role</label>
                <select
                  value={alertForm.target_role}
                  onChange={(e) => setAlertForm({ ...alertForm, target_role: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-slate-50 font-medium"
                >
                  <option value="Sole Director & Head of Finance (Varadi Vijay)">Sole Director &amp; Head of Finance (Varadi Vijay)</option>
                  <option value="CISO & Sole Director">CISO &amp; Information Security Lead</option>
                  <option value="Head of Procurement & Accounts Payable">Head of Procurement &amp; Accounts Payable</option>
                  <option value="Head of PMO & Project Delivery (Arjun Sharma)">Head of PMO &amp; Project Delivery (Arjun Sharma)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alert Title &amp; Incident Subject</label>
                <input
                  type="text"
                  required
                  value={alertForm.title}
                  onChange={(e) => setAlertForm({ ...alertForm, title: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Severity Classification</label>
                <select
                  value={alertForm.severity}
                  onChange={(e) => setAlertForm({ ...alertForm, severity: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-slate-50 font-semibold text-rose-700"
                >
                  <option value="CRITICAL">CRITICAL (Immediate 15-Minute SLA)</option>
                  <option value="WARNING">WARNING (High Priority)</option>
                  <option value="INFO">INFORMATIONAL (Advisory)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Detailed Operational Message / Trigger Evidence</label>
                <textarea
                  rows={3}
                  required
                  value={alertForm.message}
                  onChange={(e) => setAlertForm({ ...alertForm, message: e.target.value })}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5"
                />
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-600 space-y-1">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <i className="fa-solid fa-tower-broadcast text-teal-600" /> Dispatched Channels:
                </div>
                <div>&bull; Meta WhatsApp Cloud API (+919886012345 verified webhook)</div>
                <div>&bull; AWS Simple Email Service (SES) Encrypted Dispatch</div>
                <div>&bull; Real-Time In-App Header Alert Tray with Priority Audio Ping</div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setIsAlertModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg transition shadow disabled:opacity-50"
                >
                  <i className="fa-solid fa-paper-plane mr-1"></i> Transmit Urgent Alert
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {aiModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (aiSaving) return;
              setAiSaving(true);
              try {
                if (aiModal === 'models') {
                  await axios.post('/api/v1/ai-cloud/ai-models', {
                    endpoint_code: aiForm.endpoint_code || `LLM-${Date.now().toString().slice(-4)}`,
                    model_name: aiForm.model_name || 'gpt-4o',
                    provider: aiForm.provider || 'OpenAI',
                    model_family: aiForm.model_family || 'Reasoning',
                    context_window_tokens: Number(aiForm.context_window || 128000),
                    status: 'Active',
                  });
                } else if (aiModal === 'mcps') {
                  await axios.post('/api/v1/ai-cloud/mcp-servers', {
                    server_id: aiForm.server_id || `MCP-${Date.now().toString().slice(-4)}`,
                    name: aiForm.server_name || 'Asperion MCP',
                    endpoint_or_command: aiForm.endpoint_url || 'http://127.0.0.1:8080/mcp',
                    transport_type: aiForm.transport_type || 'SSE',
                  });
                } else if (aiModal === 'cloud') {
                  await axios.post('/api/v1/ai-cloud/cloud-nodes', {
                    node_code: aiForm.node_code || `NODE-${Date.now().toString().slice(-4)}`,
                    cloud_provider: aiForm.provider || 'AWS',
                    region: aiForm.region || 'ap-south-1',
                    cluster_or_service_name: aiForm.cluster_name || 'asperion-prod-eks',
                  });
                } else if (aiModal === 'certs') {
                  await axios.post('/api/v1/ai-cloud/certificates', {
                    cert_code: aiForm.cert_code || `CERT-${Date.now().toString().slice(-4)}`,
                    certificate_name: aiForm.certificate_name || 'Asperion Root CA',
                    issuing_authority: aiForm.issuer || 'Asperion PKI',
                    key_algorithm: aiForm.algorithm || 'RSA-4096',
                  });
                }
                setAiModal(null);
                setAiForm({});
                loadData();
              } finally {
                setAiSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">
              {aiModal === 'models' && 'Add AI Model API'}
              {aiModal === 'mcps' && 'Add MCP Tool Server'}
              {aiModal === 'cloud' && 'Add Cloud Environment'}
              {aiModal === 'certs' && 'Add Authenticity Certificate'}
            </h3>
            {aiModal === 'models' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Model Name *</label>
                    <input required placeholder="e.g. gpt-4o / gemini-2.5-pro" value={aiForm.model_name || ''} onChange={(e) => setAiForm({ ...aiForm, model_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Provider *</label>
                    <input required placeholder="OpenAI / Anthropic / Gemini" value={aiForm.provider || ''} onChange={(e) => setAiForm({ ...aiForm, provider: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">API Endpoint URL</label>
                  <input placeholder="https://api.openai.com/v1/chat/completions" value={aiForm.endpoint_url || ''} onChange={(e) => setAiForm({ ...aiForm, endpoint_url: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Model Family / Role</label>
                    <input placeholder="e.g. Reasoning LLM / Embedding" value={aiForm.model_family || ''} onChange={(e) => setAiForm({ ...aiForm, model_family: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Context Window (tokens)</label>
                    <input type="number" min={0} placeholder="128000" value={aiForm.context_window_tokens || ''} onChange={(e) => setAiForm({ ...aiForm, context_window_tokens: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">RPM Limit</label>
                    <input type="number" min={0} placeholder="500" value={aiForm.rpm_limit || ''} onChange={(e) => setAiForm({ ...aiForm, rpm_limit: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">TPM Limit</label>
                    <input type="number" min={0} placeholder="150000" value={aiForm.tpm_limit || ''} onChange={(e) => setAiForm({ ...aiForm, tpm_limit: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Monthly Budget (INR)</label>
                    <input type="number" min={0} placeholder="50000" value={aiForm.monthly_budget_inr || ''} onChange={(e) => setAiForm({ ...aiForm, monthly_budget_inr: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Vault Credential Ref</label>
                    <input placeholder="vault://ai-keys/prod-llm" value={aiForm.vault_secret_ref || ''} onChange={(e) => setAiForm({ ...aiForm, vault_secret_ref: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Model Status</label>
                    <select value={aiForm.status || 'Active'} onChange={(e) => setAiForm({ ...aiForm, status: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Active">Active</option>
                      <option value="Standby">Standby</option>
                      <option value="Disabled">Disabled</option>
                    </select>
                  </div>
                </div>
              </>
            )}
            {aiModal === 'mcps' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Server Name *</label>
                    <input required placeholder="e.g. asperion-git-mcp" value={aiForm.server_name || ''} onChange={(e) => setAiForm({ ...aiForm, server_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Transport Type *</label>
                    <select value={aiForm.transport_type || 'SSE'} onChange={(e) => setAiForm({ ...aiForm, transport_type: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="SSE">SSE</option>
                      <option value="stdio">stdio</option>
                      <option value="HTTP">Streamable HTTP</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Server Endpoint URL *</label>
                  <input required placeholder="https://mcp.internal.asperion.in/sse" value={aiForm.endpoint_url || ''} onChange={(e) => setAiForm({ ...aiForm, endpoint_url: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Authentication Type</label>
                    <select value={aiForm.auth_type || 'Bearer / Vault'} onChange={(e) => setAiForm({ ...aiForm, auth_type: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Bearer / Vault">Bearer / Vault</option>
                      <option value="mTLS">mTLS</option>
                      <option value="API Key">API Key</option>
                      <option value="None (Internal)">None (Internal)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Server Status</label>
                    <select value={aiForm.status || 'Active'} onChange={(e) => setAiForm({ ...aiForm, status: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Active">Active</option>
                      <option value="Standby">Standby</option>
                      <option value="Disabled">Disabled</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Description</label>
                  <textarea rows={2} placeholder="Available tools and scope..." value={aiForm.description || ''} onChange={(e) => setAiForm({ ...aiForm, description: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </>
            )}
            {aiModal === 'cloud' && (
              <>
                <input required placeholder="Cluster Name *" value={aiForm.cluster_name || ''} onChange={(e) => setAiForm({ ...aiForm, cluster_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <input required placeholder="Cloud Provider (AWS / GCP / Azure) *" value={aiForm.provider || ''} onChange={(e) => setAiForm({ ...aiForm, provider: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <input required placeholder="Region (e.g. ap-south-1) *" value={aiForm.region || ''} onChange={(e) => setAiForm({ ...aiForm, region: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </>
            )}
            {aiModal === 'certs' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Certificate Name *</label>
                    <input required placeholder="e.g. Asperion Root Signing CA" value={aiForm.certificate_name || ''} onChange={(e) => setAiForm({ ...aiForm, certificate_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Entity / Organization *</label>
                    <input required placeholder="Asperion Digital Technologies" value={aiForm.entity_name || ''} onChange={(e) => setAiForm({ ...aiForm, entity_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Issuer / Issuing CA *</label>
                  <input required placeholder="e.g. DigiCert / Internal PKI" value={aiForm.issuer || ''} onChange={(e) => setAiForm({ ...aiForm, issuer: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Cryptographic Algorithm *</label>
                    <input required placeholder="RSA-4096 / ECDSA-P384" value={aiForm.algorithm || ''} onChange={(e) => setAiForm({ ...aiForm, algorithm: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">FIPS Level</label>
                    <select value={aiForm.fips_level || 'FIPS 140-3 Level 3'} onChange={(e) => setAiForm({ ...aiForm, fips_level: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="FIPS 140-3 Level 3">FIPS 140-3 Level 3</option>
                      <option value="FIPS 140-2 Level 2">FIPS 140-2 Level 2</option>
                      <option value="Standard">Standard</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Valid From *</label>
                    <input type="date" required value={aiForm.valid_from || ''} onChange={(e) => setAiForm({ ...aiForm, valid_from: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Valid Until *</label>
                    <input type="date" required value={aiForm.valid_until || ''} onChange={(e) => setAiForm({ ...aiForm, valid_until: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAiModal(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={aiSaving} className="px-3 py-1.5 bg-violet-600 text-white rounded-lg font-semibold">
                {aiSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AICloudView;
