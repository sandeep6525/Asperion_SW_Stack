import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

type GuardrailTab = 'rules' | 'flowcharts' | 'blueprints' | 'logs' | 'docs';

export const GuardrailsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<GuardrailTab>('rules');
  const [overview, setOverview] = useState<any>(null);
  const [rules, setRules] = useState<any[]>([]);
  const [flowcharts, setFlowcharts] = useState<any[]>([]);
  const [selectedFlowchartId, setSelectedFlowchartId] = useState<string>('');
  const [blueprints, setBlueprints] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rOv, rRu, rFc, rBp, rLg, rDoc] = await Promise.all([
        axios.get('/api/v1/guardrails/overview').catch(() => ({ data: null })),
        axios.get('/api/v1/guardrails/rules').catch(() => ({ data: [] })),
        axios.get('/api/v1/guardrails/flowcharts').catch(() => ({ data: [] })),
        axios.get('/api/v1/guardrails/blueprints').catch(() => ({ data: [] })),
        axios.get('/api/v1/guardrails/logs?limit=50').catch(() => ({ data: [] })),
        axios.get('/api/v1/guardrails/documents').catch(() => ({ data: [] })),
      ]);
      setOverview(rOv.data || null);
      setRules(Array.isArray(rRu.data) ? rRu.data : []);
      const fcs = Array.isArray(rFc.data) ? rFc.data : [];
      setFlowcharts(fcs);
      if (fcs.length > 0 && !selectedFlowchartId) {
        setSelectedFlowchartId(fcs[0].flowchart_id);
      }
      setBlueprints(Array.isArray(rBp.data) ? rBp.data : []);
      setLogs(Array.isArray(rLg.data) ? rLg.data : []);
      setDocuments(Array.isArray(rDoc.data) ? rDoc.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Guardrails & Architecture telemetry.');
    } finally {
      setLoading(false);
    }
  }, [selectedFlowchartId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunScan = async () => {
    setScanning(true);
    try {
      await axios.post('/api/v1/guardrails/evaluate', {});
      showFeedback('success', 'Live Guardrail Compliance Scan completed across all 20 enterprise pillars.');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Live scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const selectedFlowchart = flowcharts.find((f) => f.flowchart_id === selectedFlowchartId) || flowcharts[0];

  return (
    <div className="w-full">
      <div id="view-guardrails" className="module-view space-y-6">
        {feedback && (
          <div className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-slate-200 gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <i className="fa-solid fa-shield-virus text-teal-600" />
                Enterprise Guardrails &amp; Architectural Integrity Cockpit
              </h2>
              <span className="bg-teal-100 text-teal-800 border border-teal-300 px-2.5 py-0.5 rounded-full text-xs font-semibold">Active Runtime Enforcement</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Autonomous verification across FinOps 3-Way Match, MSMED 45-Day Priority, DPDP 2023 DPA, Smart Geofencing, DevSecOps Quality Gates, and CERT-In 6-Hour Timers.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleRunScan} disabled={scanning} className="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow disabled:opacity-50">
              <i className={`fa-solid ${scanning ? 'fa-spinner fa-spin' : 'fa-play'}`} /> Trigger Live Scan
            </button>
            <button onClick={loadData} disabled={loading} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border rounded-lg text-xs font-semibold transition flex items-center gap-1.5">
              <i className={`fa-solid fa-arrows-rotate ${loading ? 'fa-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Compliance Index</div>
              <div className="text-2xl font-black text-emerald-600 mt-1">{loading ? '...' : `${overview?.compliance_score_pct ?? 100}%`}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Statutory &amp; IFC Pass Ratio</div>
            </div>
            <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 text-xl border border-emerald-100"><i className="fa-solid fa-award" /></div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active Guardrail Rules</div>
              <div className="text-2xl font-black text-blue-600 mt-1">{loading ? '...' : overview?.active_rules ?? rules.length}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Automated Gate Policies</div>
            </div>
            <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 text-xl border border-blue-100"><i className="fa-solid fa-shield-halved" /></div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Evaluations</div>
              <div className="text-2xl font-black text-indigo-600 mt-1">{loading ? '...' : overview?.total_evaluations ?? 0}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Scans across 20 Pillars</div>
            </div>
            <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 text-xl border border-indigo-100"><i className="fa-solid fa-calculator" /></div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Violations Blocked</div>
              <div className="text-2xl font-black text-rose-600 mt-1">{loading ? '...' : overview?.total_blocked ?? 0}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">Active Hard Stops Enforced</div>
            </div>
            <div className="w-12 h-12 bg-rose-50 rounded-xl flex items-center justify-center text-rose-600 text-xl border border-rose-100"><i className="fa-solid fa-ban" /></div>
          </div>
        </div>

        <div className="flex border-b border-slate-200 gap-6 text-sm font-semibold overflow-x-auto">
          {[
            { id: 'rules' as GuardrailTab, label: 'Active Policy Rules', icon: 'fa-list-check' },
            { id: 'flowcharts' as GuardrailTab, label: `Interactive Process Flowcharts (${flowcharts.length})`, icon: 'fa-diagram-project' },
            { id: 'blueprints' as GuardrailTab, label: 'System Architecture Blueprints', icon: 'fa-compass-drafting' },
            { id: 'logs' as GuardrailTab, label: 'Enforcement Audit Logs', icon: 'fa-receipt' },
            { id: 'docs' as GuardrailTab, label: 'Technical Architecture Documents', icon: 'fa-book-bookmark' },
          ].map((t) => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} className={`py-2 border-b-2 flex items-center gap-2 whitespace-nowrap transition ${activeTab === t.id ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
              <i className={`fa-solid ${t.icon}`} /> {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'rules' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                <tr>
                  <th className="p-3">Rule Code</th>
                  <th className="p-3">Policy Name &amp; Description</th>
                  <th className="p-3">Framework</th>
                  <th className="p-3">Severity / Mode</th>
                  <th className="p-3">Evals</th>
                  <th className="p-3">Passed</th>
                  <th className="p-3">Blocked / Healed</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {rules.length === 0 ? (
                  <tr><td colSpan={8} className="p-6 text-center text-slate-400">{loading ? 'Loading guardrail rules...' : 'No guardrails registered.'}</td></tr>
                ) : (
                  rules.map((r) => (
                    <tr key={r.rule_code} className="hover:bg-slate-50 transition border-b border-slate-100">
                      <td className="p-3 font-mono font-bold text-teal-700">{r.rule_code}</td>
                      <td className="p-3">
                        <div className="font-bold text-slate-800">{r.name}</div>
                        <div className="text-[11px] text-slate-500">{r.description}</div>
                      </td>
                      <td className="p-3"><span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[10px] font-semibold border">{r.regulatory_framework}</span></td>
                      <td className="p-3 space-y-1">
                        <div><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${r.severity === 'Critical_Blocker' ? 'bg-rose-100 text-rose-700 border-rose-300' : 'bg-amber-100 text-amber-700 border-amber-300'}`}>{r.severity === 'Critical_Blocker' ? 'Critical Blocker' : 'Warning / Heal'}</span></div>
                        <div className={`text-[10px] font-semibold ${r.enforcement_mode === 'Active_Blocking' ? 'text-rose-600' : 'text-teal-600'}`}>{r.enforcement_mode === 'Active_Blocking' ? 'Hard Block' : 'Auto-Heal'}</div>
                      </td>
                      <td className="p-3 font-mono font-semibold text-slate-700">{r.total_evaluations}</td>
                      <td className="p-3 font-mono font-bold text-emerald-600">{r.total_passed}</td>
                      <td className="p-3 font-mono"><span className="text-rose-600 font-bold">{r.total_blocked}</span> / <span className="text-teal-600 font-bold">{r.total_auto_healed}</span></td>
                      <td className="p-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.total_blocked === 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>{r.total_blocked === 0 ? 'Healthy' : 'Interventions'}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'flowcharts' && (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap gap-2 pb-2 border-b border-slate-200">
              {flowcharts.map((fc) => (
                <button
                  key={fc.flowchart_id}
                  onClick={() => setSelectedFlowchartId(fc.flowchart_id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                    selectedFlowchart?.flowchart_id === fc.flowchart_id
                      ? 'bg-teal-700 text-white border-teal-800'
                      : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-300'
                  }`}
                >
                  {fc.title}
                </button>
              ))}
            </div>
            {selectedFlowchart ? (
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{selectedFlowchart.title}</h3>
                    <div className="text-xs text-teal-600 font-semibold mt-0.5">
                      {selectedFlowchart.pillar} &bull; {selectedFlowchart.regulatory_standard}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(selectedFlowchart.active_guardrails || []).map((g: string) => (
                      <span key={g} className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 font-mono text-[10px] font-bold">
                        {g}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
                    <i className="fa-solid fa-code text-teal-600" /> Mermaid Architecture Graph Definition
                  </div>
                  <pre className="bg-slate-900 text-teal-300 font-mono text-[11px] p-4 rounded-xl overflow-x-auto whitespace-pre leading-relaxed border border-slate-800">
                    {selectedFlowchart.mermaid_diagram || selectedFlowchart.mermaid_code}
                  </pre>
                </div>

                {Array.isArray(selectedFlowchart.steps) && selectedFlowchart.steps.length > 0 && (
                  <div>
                    <div className="text-xs font-semibold text-slate-700 mb-2">Detailed Multi-Stage Process Lifecycle</div>
                    <div className="space-y-2">
                      {selectedFlowchart.steps.map((st: any, idx: number) => (
                        <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                          <div className="flex items-start gap-3">
                            <span className="w-6 h-6 rounded-full bg-teal-600 text-white font-bold flex items-center justify-center shrink-0 text-[11px] mt-0.5">
                              {st.step_number ?? idx + 1}
                            </span>
                            <div className="space-y-0.5">
                              <div className="font-bold text-slate-900">{st.title || st.stage}</div>
                              <div className="text-[11px] text-slate-600">
                                <strong>Actor:</strong> {st.actor || '-'} {st.input_data ? <>| <strong>Input:</strong> {st.input_data}</> : null}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                <strong>Logic:</strong> {st.decision_or_processing || st.description}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col items-start md:items-end gap-1 shrink-0">
                            {st.guardrail_enforced && (
                              <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-semibold text-[10px]">
                                {st.guardrail_enforced}
                              </span>
                            )}
                            {st.output_state && (
                              <span className="text-[11px] font-bold text-emerald-700">
                                &rarr; {st.output_state}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-400">No flowcharts available.</div>
            )}
          </div>
        )}

        {activeTab === 'blueprints' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {blueprints.length === 0 ? (
              <div className="col-span-2 bg-white p-8 rounded-xl border text-center text-xs text-slate-400">No architecture blueprints found.</div>
            ) : (
              blueprints.map((bp, idx) => (
                <div key={bp.blueprint_code || bp.id || idx} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 font-mono text-[10px] font-bold border border-teal-200">
                      {bp.blueprint_code || `BP-${idx + 1}`}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {bp.architecture_type || bp.module_pillar || 'Enterprise'}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{bp.title}</h3>
                    {bp.standard_alignment && (
                      <div className="text-[11px] text-teal-700 font-semibold mt-0.5">{bp.standard_alignment}</div>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">{bp.description}</p>
                  {bp.key_components && (
                    <div className="text-[11px] text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <strong className="block text-[10px] uppercase text-slate-500 mb-1">Key Components</strong>
                      {Array.isArray(bp.key_components) ? bp.key_components.join(' • ') : String(bp.key_components)}
                    </div>
                  )}
                  {bp.diagram_mermaid && (
                    <pre className="bg-slate-900 text-teal-300 font-mono text-[10px] p-3 rounded-lg overflow-x-auto max-h-40">
                      {bp.diagram_mermaid}
                    </pre>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <div className="p-3 bg-slate-50 border-b flex justify-between items-center text-xs">
              <span className="font-bold text-slate-700 uppercase">Live Enforcement &amp; Intervention Log ({logs.length})</span>
              <span className="text-slate-500">Immutable Audit Trail</span>
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] border-b">
                <tr>
                  <th className="p-3">Exec ID</th>
                  <th className="p-3">Rule Code</th>
                  <th className="p-3">Module</th>
                  <th className="p-3">Entity Reference</th>
                  <th className="p-3">Result</th>
                  <th className="p-3">Trigger / Violation Details</th>
                  <th className="p-3">Action Taken</th>
                  <th className="p-3">Evaluated At</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr><td colSpan={8} className="p-6 text-center text-slate-400">No enforcement logs recorded.</td></tr>
                ) : (
                  logs.map((l, idx) => {
                    const res = l.evaluation_result || l.outcome || 'PASSED';
                    const isPass = res.toUpperCase() === 'PASSED' || res.toUpperCase() === 'PASS';
                    return (
                      <tr key={l.id || idx} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-3 font-mono text-[11px] text-slate-500">{l.execution_id || `#${l.id}`}</td>
                        <td className="p-3 font-mono font-bold text-teal-700">{l.rule_code}</td>
                        <td className="p-3 font-semibold text-slate-700">{l.module || '-'}</td>
                        <td className="p-3 font-mono text-[11px] text-slate-600">{l.entity_reference || '-'}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${isPass ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                            {res}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600 max-w-xs truncate" title={l.trigger_payload_summary || l.details}>
                          {l.trigger_payload_summary || l.details || l.message || '-'}
                        </td>
                        <td className="p-3 text-slate-700 font-medium">{l.action_taken || '-'}</td>
                        <td className="p-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {l.evaluated_at ? new Date(l.evaluated_at).toLocaleString('en-IN') : '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'docs' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {documents.length === 0 ? (
              <div className="col-span-2 bg-white p-8 rounded-xl border text-center text-xs text-slate-400">No technical architecture documents found.</div>
            ) : (
              documents.map((doc, idx) => (
                <div key={doc.doc_id || idx} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-mono text-[11px] font-bold text-teal-700">
                      {doc.doc_id || `DOC-${idx + 1}`} &bull; v{doc.version || '1.0'}
                    </div>
                    {doc.classification && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold uppercase">
                        {doc.classification}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">{doc.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{doc.summary}</p>
                  {Array.isArray(doc.key_sections) && doc.key_sections.length > 0 && (
                    <div className="pt-2 border-t border-slate-100">
                      <div className="text-[11px] font-bold text-slate-800 mb-1.5">Key Specification Sections:</div>
                      <ul className="space-y-1 text-[11px] text-slate-600">
                        {doc.key_sections.map((sec: string, sIdx: number) => (
                          <li key={sIdx} className="flex items-start gap-1.5">
                            <span className="text-teal-600 font-bold">&bull;</span>
                            <span>{sec}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {Array.isArray(doc.compliance_standards) && doc.compliance_standards.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {doc.compliance_standards.map((std: string) => (
                        <span key={std} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold border border-slate-200">
                          {std}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default GuardrailsView;
