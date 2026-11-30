import React, { useState, useEffect, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';

interface AgentPersona {
  id?: number;
  agent_code: string;
  name: string;
  role: string;
  department: string;
  model_endpoint: string;
  system_prompt: string;
  autonomy_tier: string;
  assigned_tools_json?: string;
  assigned_tools?: string[];
  is_active: boolean;
  health_status: string;
  total_missions_executed: number;
  success_rate_pct: number;
  avg_execution_latency_sec: number;
}

interface ExecutionTrace {
  id: number;
  step_number: number;
  action_type: string;
  tool_name?: string;
  tool_input_json?: string;
  tool_output_json?: string;
  latency_ms: number;
  tokens_consumed: number;
  guardrail_passed: boolean;
  timestamp: string;
}

interface Mission {
  id: number;
  mission_code: string;
  agent_id: number;
  agent_name?: string;
  agent_code?: string;
  title: string;
  trigger_type: string;
  status: string;
  thought_chain_json?: string;
  executed_tools_json?: string;
  output_summary: string;
  human_approval_by?: string | null;
  human_approval_notes?: string | null;
  started_at: string;
  completed_at?: string | null;
  execution_duration_sec: number;
  traces?: ExecutionTrace[];
}

interface ChatMessage {
  sender: 'user' | 'agent';
  agentName?: string;
  text: string;
  tools?: string[];
  reasoning?: string;
  time: string;
}

const parseJsonList = (raw?: string): string[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const QUICK_PROMPTS = [
  { label: 'Audit MSME 45-Day AP', prompt: 'Audit all pending AP vendor invoices approaching the MSMED Act 45-day statutory deadline.' },
  { label: 'Check CERT-In 6h SLA', prompt: 'Verify CERT-In 6-hour incident reporting readiness and current SecOps telemetry status.' },
  { label: 'Run Payroll Anomaly', prompt: 'Scan recent payroll and attendance punches for Wage Code 2019 50% Basic compliance anomalies.' },
  { label: 'Verify ISO 27001', prompt: 'Run an ISO/IEC 27001 and DPDP Act 2023 compliance check across active operational controls.' },
];

export const AgenticAIView: React.FC = () => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<'fleet' | 'missions' | 'chat' | 'topology'>(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab');
    return t === 'missions' || t === 'chat' || t === 'topology' ? t : 'fleet';
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab');
    if (t === 'fleet' || t === 'missions' || t === 'chat' || t === 'topology') {
      setActiveTab(t);
    }
  }, [location.search]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [agents, setAgents] = useState<AgentPersona[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [missionFilter, setMissionFilter] = useState('ALL');

  const [isDispatchModalOpen, setIsDispatchModalOpen] = useState(false);
  const [dispatchForm, setDispatchForm] = useState({
    agent_code: '',
    title: '',
    prompt_or_goal: '',
    trigger_type: 'User Dispatched',
  });

  const [selectedMission, setSelectedMission] = useState<Mission | null>(null);
  const [missionTraces, setMissionTraces] = useState<ExecutionTrace[]>([]);

  const [selectedChatAgentCode, setSelectedChatAgentCode] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      sender: 'agent',
      agentName: 'Enterprise Swarm Copilot',
      text: 'Greetings Director. Autonomous Swarm Coordinator initialized under ISO/IEC 42001 & DPDP Act 2023 guardrails. Select a specialized persona or send a directive to execute live MCP-grounded reasoning.',
      time: 'Live',
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, agRes, msRes] = await Promise.all([
        axios.get('/api/v1/agentic-ai/overview').catch(() => null),
        axios.get('/api/v1/agentic-ai/agents').catch(() => null),
        axios.get('/api/v1/agentic-ai/missions').catch(() => null),
      ]);
      if (ovRes?.data) setOverview(ovRes.data);
      if (Array.isArray(agRes?.data)) {
        setAgents(agRes.data);
        if (agRes.data.length > 0) {
          setDispatchForm((prev) => (prev.agent_code ? prev : { ...prev, agent_code: agRes.data[0].agent_code }));
          setSelectedChatAgentCode((prev) => prev || agRes.data[0].agent_code);
        }
      }
      if (Array.isArray(msRes?.data)) {
        setMissions(msRes.data);
      }
    } catch (err) {
      console.error('Failed to load Agentic AI swarm:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDispatchForAgent = (agentCode?: string) => {
    setDispatchForm({
      agent_code: agentCode || agents[0]?.agent_code || '',
      title: '',
      prompt_or_goal: '',
      trigger_type: 'User Dispatched',
    });
    setIsDispatchModalOpen(true);
  };

  const openChatForAgent = (agentCode: string) => {
    setSelectedChatAgentCode(agentCode);
    setActiveTab('chat');
  };

  const handleDispatchMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchForm.agent_code || !dispatchForm.title.trim() || !dispatchForm.prompt_or_goal.trim()) {
      showFeedback('error', 'Please select an agent and provide both mission title and objective.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/agentic-ai/missions/dispatch', dispatchForm);
      setIsDispatchModalOpen(false);
      showFeedback('success', `Mission ${res.data?.mission_code || ''} dispatched (${res.data?.status || 'Completed'}).`);
      await loadData();
      setActiveTab('missions');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to dispatch autonomous mission.');
    } finally {
      setBusy(false);
    }
  };

  const handleInspectMission = async (mission: Mission) => {
    setSelectedMission(mission);
    setMissionTraces(mission.traces || []);
    try {
      const res = await axios.get(`/api/v1/agentic-ai/traces/${mission.id}`);
      if (Array.isArray(res.data)) {
        setMissionTraces(res.data);
      }
    } catch {
      // Keep embedded traces if endpoint returns empty
    }
  };

  const handleApproveMission = async (missionId: number, action: 'APPROVE' | 'REJECT') => {
    setBusy(true);
    try {
      await axios.post(`/api/v1/agentic-ai/missions/${missionId}/approve`, {
        action,
        approver_name: 'Varadi Vijay (Sole Director)',
        notes: `${action === 'APPROVE' ? 'Approved' : 'Rejected'} from Mission Console & Traces`,
      });
      showFeedback('success', `Mission #${missionId} ${action === 'APPROVE' ? 'approved' : 'rejected'} successfully.`);
      setSelectedMission(null);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to submit HITL decision.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? inputMessage).trim();
    if (!text) return;
    const agentCode = selectedChatAgentCode || agents[0]?.agent_code;
    if (!agentCode) {
      showFeedback('error', 'No active agent persona available for Copilot chat.');
      return;
    }
    if (!overridePrompt) setInputMessage('');
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setChatMessages((prev) => [...prev, { sender: 'user', text, time: nowLabel }]);
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/agentic-ai/chat', {
        agent_code: agentCode,
        message: text,
      });
      const data = res.data;
      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'agent',
          agentName: data?.agent_name || agentCode,
          text: data?.reply || 'No response received.',
          tools: Array.isArray(data?.tools_called) ? data.tools_called : [],
          reasoning: data?.reasoning_summary,
          time: data?.timestamp || nowLabel,
        },
      ]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Copilot chat request failed.');
    } finally {
      setBusy(false);
    }
  };

  const selectedChatAgent = agents.find((a) => a.agent_code === selectedChatAgentCode) || agents[0];
  const filteredMissions = missions.filter((m) => {
    if (missionFilter === 'ALL') return true;
    return (m.status || '').toLowerCase().includes(missionFilter.toLowerCase());
  });

  const levelLabel = (tier: string) => {
    const match = tier.match(/Level\s*\d+/i);
    return match ? match[0] : 'Level 3';
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>
      )}

      {/* Executive Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 rounded-2xl p-6 text-white border border-purple-800/40 shadow-xl relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 opacity-10 pointer-events-none">
          <i className="fa-solid fa-network-wired text-[200px] text-purple-400"></i>
        </div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                <i className="fa-solid fa-brain mr-1"></i> Enterprise Autonomous Swarm
              </span>
              <span className="text-xs text-slate-400 font-mono">
                CIN: {overview?.cin || 'U85500KA2026OPC222069'} | ISO/IEC 42001 &amp; 27001
              </span>
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white flex items-center gap-2">
              <i className="fa-solid fa-robot text-purple-400"></i>
              Agentic AI &amp; Autonomous Multi-Agent Swarm
            </h2>
            <p className="text-xs text-slate-300 max-w-3xl">
              Orchestrating deterministic enterprise autonomy across SRE, Statutory Compliance, FinOps, Talent, and Client Delivery. Powered by ReAct (Reasoning + Action) execution loops, Model Context Protocol (MCP) tool integration, and human-in-the-loop safety gates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => openDispatchForAgent()}
              className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow-lg shadow-purple-900/40"
            >
              <i className="fa-solid fa-bolt"></i> Dispatch Mission
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow"
            >
              <i className="fa-solid fa-comments"></i> Copilot Chat
            </button>
            <button
              onClick={loadData}
              disabled={loading}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
            >
              <i className={`fa-solid fa-arrows-rotate ${loading ? 'fa-spin' : ''}`}></i> Refresh
            </button>
          </div>
        </div>
      </div>

      {/* 6 Executive KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center justify-between">
            Active Agents
            <i className="fa-solid fa-users-gear text-purple-500"></i>
          </div>
          <div className="text-xl font-bold text-slate-800 mt-1">
            {loading ? '...' : overview?.active_agents ?? agents.length}
          </div>
          <div className="text-[10px] text-emerald-600 font-medium mt-0.5">
            <i className="fa-solid fa-circle-check mr-1"></i>
            {overview?.swarm_metrics?.swarm_health_index_pct != null
              ? `${overview.swarm_metrics.swarm_health_index_pct}% Swarm Health`
              : '100% Swarm Health'}
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center justify-between">
            Total Missions
            <i className="fa-solid fa-satellite-dish text-blue-500"></i>
          </div>
          <div className="text-xl font-bold text-slate-800 mt-1">
            {loading ? '...' : `${overview?.total_missions_executed ?? missions.length}+`}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">Dispatched &amp; Audited</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center justify-between">
            Success Velocity
            <i className="fa-solid fa-gauge-high text-emerald-500"></i>
          </div>
          <div className="text-xl font-bold text-emerald-600 mt-1">
            {loading ? '...' : `${overview?.fleet_success_rate_pct ?? 97.6}%`}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
            Avg. {overview?.swarm_metrics?.avg_agent_latency_sec ?? 1.9}s Latency
          </div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center justify-between">
            HITL Gates Pending
            <i className="fa-solid fa-user-shield text-amber-500"></i>
          </div>
          <div className="text-xl font-bold text-amber-600 mt-1">
            {loading ? '...' : `${overview?.pending_human_approvals ?? 0} Gate(s)`}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">Human Sign-off Required</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center justify-between">
            Assigned Tools
            <i className="fa-solid fa-toolbox text-indigo-500"></i>
          </div>
          <div className="text-xl font-bold text-slate-800 mt-1">
            {loading ? '...' : `${overview?.mcp_tools_connected ?? 24} Tools`}
          </div>
          <div className="text-[10px] text-slate-500 font-medium mt-0.5">MCP Protocol Bindings</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500 uppercase flex items-center justify-between">
            Guardrail Audit
            <i className="fa-solid fa-shield-halved text-cyan-500"></i>
          </div>
          <div className="text-xl font-bold text-cyan-600 mt-1">
            {loading ? '...' : `${overview?.guardrail_compliance_score ?? 100}%`}
          </div>
          <div className="text-[10px] text-emerald-600 font-medium mt-0.5">
            <i className="fa-solid fa-check mr-1"></i> ISO 42001 / DPDP
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('fleet')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'fleet' ? 'bg-purple-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <i className="fa-solid fa-id-card-clip"></i> Swarm Agent Fleet ({agents.length})
        </button>
        <button
          onClick={() => setActiveTab('missions')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'missions' ? 'bg-purple-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <i className="fa-solid fa-terminal"></i> Mission Console &amp; Traces ({missions.length})
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'chat' ? 'bg-purple-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <i className="fa-solid fa-comments"></i> Interactive Copilot
        </button>
        <button
          onClick={() => setActiveTab('topology')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'topology' ? 'bg-purple-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <i className="fa-solid fa-circle-nodes"></i> Swarm Mesh &amp; Governance
        </button>
      </div>

      {/* TAB 1: SWARM AGENT FLEET */}
      {activeTab === 'fleet' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Enterprise Agent Personas</h3>
              <p className="text-xs text-slate-500">
                Specialized autonomous entities with deterministic system prompts, autonomy tiers, and assigned MCP tools.
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-lg self-start">
              <i className="fa-solid fa-microchip mr-1"></i> Multi-Model: Gemini 2.5 Pro &amp; Flash
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {agents.map((agent) => {
              const tools = agent.assigned_tools || parseJsonList(agent.assigned_tools_json);
              return (
                <div
                  key={agent.agent_code}
                  className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition space-y-3.5 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-purple-700 text-white flex items-center justify-center shrink-0">
                          <i className="fa-solid fa-robot text-sm" />
                        </div>
                        <div>
                          <div className="font-mono text-[10px] font-bold text-purple-700 uppercase">
                            {agent.agent_code}
                          </div>
                          <h4 className="font-bold text-slate-900 text-sm leading-tight">{agent.name}</h4>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                        {levelLabel(agent.autonomy_tier)}
                      </span>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-slate-700">{agent.role}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {agent.department} &bull; {agent.model_endpoint}
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-lg p-2.5 text-[11px] text-slate-600 italic border border-slate-100 line-clamp-2">
                      &ldquo;{agent.system_prompt}&rdquo;
                    </div>

                    <div>
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                        Bounded MCP Tools
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {tools.slice(0, 4).map((tool, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200"
                          >
                            {tool}
                          </span>
                        ))}
                        {tools.length > 4 && (
                          <span className="text-[10px] text-slate-400 font-mono self-center px-1">
                            +{tools.length - 4} more
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                      <div>
                        <div className="text-xs font-bold text-slate-800">{agent.total_missions_executed}</div>
                        <div className="text-[9px] text-slate-400 uppercase font-semibold">Missions</div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-emerald-600">{agent.success_rate_pct}%</div>
                        <div className="text-[9px] text-slate-400 uppercase font-semibold">Success</div>
                      </div>
                      <div>
                        <div className="text-xs font-bold text-indigo-600">{agent.avg_execution_latency_sec}s</div>
                        <div className="text-[9px] text-slate-400 uppercase font-semibold">Latency</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openDispatchForAgent(agent.agent_code)}
                        className="flex-1 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <i className="fa-solid fa-bolt text-[10px]"></i> Dispatch
                      </button>
                      <button
                        type="button"
                        onClick={() => openChatForAgent(agent.agent_code)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition flex items-center gap-1"
                      >
                        <i className="fa-solid fa-comment-dots text-[10px]"></i> Chat
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: MISSION CONSOLE & TRACES */}
      {activeTab === 'missions' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-4 bg-slate-50 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">ReAct Autonomous Mission Execution Ledger</h3>
              <p className="text-xs text-slate-500">
                Complete audit trail of autonomous actions, tool calls, and human-in-the-loop decisions.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={missionFilter}
                onChange={(e) => setMissionFilter(e.target.value)}
                className="px-3 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold"
              >
                <option value="ALL">All Missions ({missions.length})</option>
                <option value="Completed">Completed</option>
                <option value="Pending">Awaiting HITL</option>
                <option value="Approved">Approved</option>
              </select>
              <button
                onClick={() => openDispatchForAgent()}
                className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
              >
                <i className="fa-solid fa-plus"></i> New Mission
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-600 border-b uppercase text-[10px] tracking-wider">
                  <th className="p-3 font-semibold">Mission ID</th>
                  <th className="p-3 font-semibold">Agent / Persona</th>
                  <th className="p-3 font-semibold">Mission Objective</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold">Duration</th>
                  <th className="p-3 font-semibold">HITL</th>
                  <th className="p-3 font-semibold text-right">Audit / Trace</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMissions.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50 transition">
                    <td className="p-3 font-mono font-bold text-purple-700 whitespace-nowrap">{m.mission_code}</td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-800">{m.agent_name || m.agent_code}</div>
                      <div className="text-[10px] text-slate-400">{m.trigger_type}</div>
                    </td>
                    <td className="p-3 max-w-md">
                      <div className="font-semibold text-slate-800">{m.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">{m.output_summary}</div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          m.status.toLowerCase().includes('completed') || m.status.toLowerCase().includes('approved')
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-amber-100 text-amber-800 border-amber-200'
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-700 whitespace-nowrap">{m.execution_duration_sec}s</td>
                    <td className="p-3 text-slate-600 whitespace-nowrap">
                      {m.human_approval_by ? (
                        <span className="text-emerald-700 font-semibold">{m.human_approval_by}</span>
                      ) : (
                        <span className="text-slate-400">Auto / Pending</span>
                      )}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleInspectMission(m)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-purple-50 text-purple-700 border border-slate-200 rounded text-[11px] font-semibold"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredMissions.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      No missions match the selected filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: INTERACTIVE COPILOT */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Persona & Quick Prompts */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-4">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                Active Copilot Persona
              </label>
              <select
                value={selectedChatAgentCode}
                onChange={(e) => setSelectedChatAgentCode(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-slate-50 font-semibold text-slate-800"
              >
                {agents.map((a) => (
                  <option key={a.agent_code} value={a.agent_code}>
                    {a.name} ({a.agent_code})
                  </option>
                ))}
              </select>
            </div>

            {selectedChatAgent && (
              <div className="p-3 bg-purple-50/70 rounded-xl border border-purple-100 space-y-1">
                <div className="text-xs font-bold text-purple-900">{selectedChatAgent.role}</div>
                <div className="text-[11px] text-slate-600">{selectedChatAgent.system_prompt}</div>
              </div>
            )}

            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Quick Prompts
              </div>
              <div className="space-y-1.5">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    disabled={busy}
                    onClick={() => handleSendMessage(qp.prompt)}
                    className="w-full text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 text-xs font-semibold text-slate-700 transition flex items-center gap-2"
                  >
                    <i className="fa-solid fa-sparkles text-purple-500 text-[10px]" />
                    {qp.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Chat Console */}
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[540px]">
            <div className="p-4 bg-slate-50 border-b flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-purple-600 flex items-center justify-center text-white">
                  <i className="fa-solid fa-robot"></i>
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-800">
                    {selectedChatAgent?.name || 'Enterprise Copilot'}
                  </h4>
                  <p className="text-[10px] text-slate-500">
                    Grounding: Live SQLite DB + FastMCP Tools + ISO 42001 Guardrails
                  </p>
                </div>
              </div>
              <span className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> LIVE
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.sender === 'agent' && (
                    <div className="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center text-xs shrink-0 mt-1">
                      <i className="fa-solid fa-robot"></i>
                    </div>
                  )}
                  <div
                    className={`max-w-xl rounded-xl p-3.5 text-xs shadow-sm space-y-1.5 ${
                      msg.sender === 'user'
                        ? 'bg-purple-600 text-white rounded-br-none'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none whitespace-pre-line'
                    }`}
                  >
                    {msg.agentName && msg.sender === 'agent' && (
                      <div className="text-[10px] font-bold text-purple-700">{msg.agentName}</div>
                    )}
                    <p>{msg.text}</p>
                    {msg.tools && msg.tools.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {msg.tools.map((t, ti) => (
                          <span key={ti} className="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-mono text-[10px] text-slate-600">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    <span
                      className={`text-[9px] block text-right ${
                        msg.sender === 'user' ? 'text-purple-200' : 'text-slate-400'
                      }`}
                    >
                      {msg.time}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Ask Copilot: e.g. Audit MSME 45-day AP compliance or inspect CERT-In SLA..."
                className="flex-1 px-4 py-2 border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-purple-600"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSendMessage()}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow disabled:opacity-50"
              >
                <span>{busy ? 'Thinking...' : 'Send'}</span>
                <i className="fa-solid fa-paper-plane text-[10px]"></i>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SWARM MESH & GOVERNANCE */}
      {activeTab === 'topology' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
                <i className="fa-solid fa-shield-halved"></i>
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-sm">ISO/IEC 42001 AI Management System (AIMS)</h4>
                <p className="text-xs text-slate-500">Autonomous Execution Guardrails &amp; Ethics Audit</p>
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-between items-center">
                <span>Human-in-the-Loop (HITL) Kill Switch</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  Active (Mandatory)
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-between items-center">
                <span>Token &amp; Execution Guardrails</span>
                <span className="font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                  Max 15 Steps / Run
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-between items-center">
                <span>DPDP Act 2023 PII Redaction</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  Deterministic Masking
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-between items-center">
                <span>Immutable ReAct Audit Trails</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  SQLite WAL Logged
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                <i className="fa-solid fa-network-wired"></i>
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-sm">Multi-Agent Swarm Orchestration Topology</h4>
                <p className="text-xs text-slate-500">Inter-Agent PubSub Mesh over FastMCP Protocol</p>
              </div>
            </div>
            <div className="bg-slate-900 rounded-xl p-4 text-xs font-mono text-slate-300 space-y-2 border border-slate-800">
              <div className="text-purple-400 font-bold">// Enterprise Swarm Router</div>
              <div>SwarmCoordinator (Enterprise Master: Varadi Vijay)</div>
              <div className="text-slate-400">├── SRE Sentinel (AGT-SRE-01) &lt;--&gt; CMDB &amp; Runbooks</div>
              <div className="text-slate-400">├── Statutory Auditor (AGT-COMPLY-01) &lt;--&gt; MCA21 + DPDP</div>
              <div className="text-slate-400">├── FinOps Engine (AGT-FINOPS-01) &lt;--&gt; 3-Way Match &amp; TDS</div>
              <div className="text-slate-400">├── Talent Copilot (AGT-TALENT-01) &lt;--&gt; Wage Code 2019</div>
              <div className="text-slate-400">└── Delivery Guardian (AGT-DELIVERY-01) &lt;--&gt; SLA &amp; UAT</div>
            </div>
          </div>
        </div>
      )}

      {/* DISPATCH MISSION MODAL */}
      {isDispatchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-4 bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
                  <i className="fa-solid fa-bolt text-amber-300"></i>
                </div>
                <div>
                  <h4 className="font-bold text-sm">Dispatch Autonomous Mission</h4>
                  <p className="text-[11px] text-purple-200">Execute ReAct Reasoning + MCP Tooling Loop</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDispatchModalOpen(false)}
                className="text-purple-200 hover:text-white p-1"
              >
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleDispatchMission} className="p-5 space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Target Agent Persona</label>
                <select
                  value={dispatchForm.agent_code}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, agent_code: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs bg-slate-50 focus:border-purple-600 focus:outline-none"
                >
                  {agents.map((a) => (
                    <option key={a.agent_code} value={a.agent_code}>
                      {a.name} ({a.agent_code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Mission Title</label>
                <input
                  type="text"
                  required
                  value={dispatchForm.title}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, title: e.target.value })}
                  placeholder="e.g. Q3 Statutory TDS & MSME 45-Day Compliance Audit"
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs focus:border-purple-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Mission Objective / Directive</label>
                <textarea
                  rows={3}
                  required
                  value={dispatchForm.prompt_or_goal}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, prompt_or_goal: e.target.value })}
                  placeholder="e.g. Run 13-week cash flow stress test and flag MSME invoices overdue..."
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs focus:border-purple-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Trigger Type</label>
                <select
                  value={dispatchForm.trigger_type}
                  onChange={(e) => setDispatchForm({ ...dispatchForm, trigger_type: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2.5 text-xs bg-slate-50 focus:border-purple-600 focus:outline-none"
                >
                  <option value="User Dispatched">User Dispatched</option>
                  <option value="Incident Auto-Escalation">Incident Auto-Escalation</option>
                  <option value="Scheduled Compliance Audit">Scheduled Compliance Audit</option>
                  <option value="Webhook Trigger">Webhook Trigger</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDispatchModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-lg text-xs font-semibold shadow disabled:opacity-50 flex items-center gap-1.5"
                >
                  <i className="fa-solid fa-rocket text-[10px]"></i>
                  {busy ? 'Launching...' : 'Launch Autonomous Mission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MISSION TRACE INSPECTOR MODAL */}
      {selectedMission && (() => {
        let thoughtSteps: Array<{ step?: number; phase?: string; tool?: string; thought?: string; observation?: string }> = [];
        try {
          const parsed = JSON.parse(selectedMission.thought_chain_json || '[]');
          if (Array.isArray(parsed)) thoughtSteps = parsed;
        } catch {
          thoughtSteps = [];
        }
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 max-h-[85vh] flex flex-col">
              <div className="p-4 bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 text-white flex items-start justify-between gap-3 shrink-0">
                <div>
                  <h4 className="font-bold text-sm">
                    Mission: {selectedMission.mission_code} - {selectedMission.title}
                  </h4>
                  <p className="text-[11px] text-purple-200 mt-0.5">
                    Status: {selectedMission.status} | Duration: {selectedMission.execution_duration_sec}s | Trigger: {selectedMission.trigger_type}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMission(null)}
                  className="text-purple-200 hover:text-white p-1"
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>

              <div className="p-5 space-y-4 overflow-y-auto">
                <div className="p-3 bg-purple-50/60 rounded-xl border border-purple-100 text-xs space-y-1">
                  <div className="font-bold text-purple-900">
                    Assigned Agent: {selectedMission.agent_name || selectedMission.agent_code || 'Autonomous Sentinel'}
                  </div>
                  <div className="text-slate-700">
                    <strong>Outcome:</strong> {selectedMission.output_summary}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    ReAct Execution Thought Chain
                  </div>
                  {thoughtSteps.length > 0 ? (
                    <div className="space-y-2">
                      {thoughtSteps.map((t, idx) => (
                        <div key={idx} className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-purple-900 font-mono text-[10px]">
                              STEP {t.step || idx + 1} &bull; {t.phase || 'REASONING'}
                            </span>
                            {t.tool && (
                              <span className="px-2 py-0.5 rounded text-[10px] bg-indigo-100 text-indigo-700 font-mono">
                                {t.tool}
                              </span>
                            )}
                          </div>
                          {t.thought && (
                            <div className="text-slate-800">
                              <strong>Thought:</strong> {t.thought}
                            </div>
                          )}
                          {t.observation && (
                            <div className="text-slate-600">
                              <strong>Observation:</strong> {t.observation}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-500">
                      No thought chain steps recorded for this mission.
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Execution Traces ({missionTraces.length})
                  </div>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 text-slate-600 border-b text-[10px] uppercase">
                          <th className="p-2 font-semibold">Step</th>
                          <th className="p-2 font-semibold">Action</th>
                          <th className="p-2 font-semibold">Tool Invoked</th>
                          <th className="p-2 font-semibold">Latency</th>
                          <th className="p-2 font-semibold">Tokens</th>
                          <th className="p-2 font-semibold">Pass</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {missionTraces.length > 0 ? (
                          missionTraces.map((tr) => (
                            <tr key={tr.id} className="hover:bg-slate-50">
                              <td className="p-2 font-mono font-bold text-slate-700">{tr.step_number}</td>
                              <td className="p-2 font-mono text-purple-700">{tr.action_type}</td>
                              <td className="p-2 font-mono text-slate-600">{tr.tool_name || 'Guardrail Verification'}</td>
                              <td className="p-2 font-mono text-slate-700">{tr.latency_ms} ms</td>
                              <td className="p-2 font-mono text-slate-700">{tr.tokens_consumed}</td>
                              <td className="p-2">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                    tr.guardrail_passed ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {tr.guardrail_passed ? 'PASSED' : 'BLOCKED'}
                                </span>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="p-3 text-center text-slate-400">
                              No granular audit traces recorded for this mission.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="p-4 border-t bg-slate-50 flex items-center justify-end gap-2 shrink-0">
                {!selectedMission.human_approval_by && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleApproveMission(selectedMission.id, 'REJECT')}
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold"
                    >
                      Reject HITL
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleApproveMission(selectedMission.id, 'APPROVE')}
                      className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                    >
                      Approve HITL
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedMission(null)}
                  className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default AgenticAIView;
