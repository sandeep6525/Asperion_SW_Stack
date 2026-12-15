import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { downloadWithAuth } from '../utils/authenticatedDownload';

type SPTab = 'sops' | 'thoughts' | 'methods' | 'community' | 'documents';

export const SharePointView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SPTab>('sops');
  const [overview, setOverview] = useState<any>(null);
  const [articles, setArticles] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [readingArticle, setReadingArticle] = useState<any>(null);
  const [answeringQuestion, setAnsweringQuestion] = useState<any>(null);
  const [answerText, setAnswerText] = useState('');
  const [modal, setModal] = useState<'article' | 'question' | null>(null);
  const [saving, setSaving] = useState(false);

  const [articleForm, setArticleForm] = useState({
    title: '',
    category: 'SOP & Procedures',
    department: 'Engineering',
    summary: '',
    content: '',
    tags: 'ISO-9001, SOP',
  });

  const [questionForm, setQuestionForm] = useState({
    title: '',
    department: 'Engineering',
    body: '',
    tags: 'Architecture, Governance',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadOverview = useCallback(async () => {
    try {
      const res = await axios.get('/api/v1/sharepoint/overview');
      setOverview(res.data || null);
    } catch {
      // ignore
    }
  }, []);

  const loadTabContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params: Record<string, string> = {};
    if (searchQuery.trim()) params.query = searchQuery.trim();
    if (deptFilter !== 'All') params.department = deptFilter;

    try {
      if (activeTab === 'sops' || activeTab === 'thoughts' || activeTab === 'methods') {
        const category =
          activeTab === 'sops'
            ? 'SOP & Procedures'
            : activeTab === 'thoughts'
              ? 'Employee Thoughts'
              : 'Methods & Mechanisms';
        const res = await axios.get('/api/v1/sharepoint/articles', { params: { ...params, category } });
        setArticles(Array.isArray(res.data) ? res.data : []);
      } else if (activeTab === 'community') {
        const res = await axios.get('/api/v1/sharepoint/community/questions', { params });
        setQuestions(Array.isArray(res.data) ? res.data : []);
      } else if (activeTab === 'documents') {
        const res = await axios.get('/api/v1/sharepoint/document-library', { params });
        setDocuments(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || `Failed to load SharePoint ${activeTab}.`);
    } finally {
      setLoading(false);
    }
  }, [activeTab, searchQuery, deptFilter]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadTabContent();
  }, [loadTabContent]);

  const handleLikeArticle = async (id: number) => {
    try {
      await axios.post(`/api/v1/sharepoint/articles/${id}/like`);
      await loadTabContent();
    } catch {
      // ignore
    }
  };

  const handleUpvoteQuestion = async (id: number) => {
    try {
      await axios.post(`/api/v1/sharepoint/community/questions/${id}/upvote`);
      await loadTabContent();
    } catch {
      // ignore
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answeringQuestion?.id || !answerText.trim()) return;
    setSaving(true);
    try {
      await axios.post(`/api/v1/sharepoint/community/questions/${answeringQuestion.id}/answers`, {
        author_name: 'Varadi Vijay',
        author_role: 'Director & Founder',
        text: answerText.trim(),
      });
      setAnsweringQuestion(null);
      setAnswerText('');
      showFeedback('success', 'Answer posted to Community Q&A!');
      await Promise.all([loadOverview(), loadTabContent()]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to post answer.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post('/api/v1/sharepoint/articles', {
        ...articleForm,
        author_name: 'Varadi Vijay',
        author_role: 'Founder & Sole Director',
      });
      setModal(null);
      setArticleForm({ title: '', category: 'SOP & Procedures', department: 'Engineering', summary: '', content: '', tags: 'ISO-9001, SOP' });
      showFeedback('success', 'Knowledge Article / SOP published to SharePoint Hub!');
      await Promise.all([loadOverview(), loadTabContent()]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to publish article.');
    } finally {
      setSaving(false);
    }
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post('/api/v1/sharepoint/community/questions', {
        ...questionForm,
        asked_by: 'Varadi Vijay',
      });
      setModal(null);
      setQuestionForm({ title: '', department: 'Engineering', body: '', tags: 'Architecture, Governance' });
      showFeedback('success', 'Community Q&A question posted!');
      setActiveTab('community');
      await Promise.all([loadOverview(), loadTabContent()]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to post question.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full">
      <section id="view-sharepoint" className="module-view space-y-5">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success'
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

        {/* Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-800 text-white shadow-md">
          <div className="lg:col-span-8 flex flex-col justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-slate-950 border border-cyan-500/30 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
                <img src="/static/img/logo.png" alt="Asperion Brand" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight">
                  Asperion SharePoint &amp; Knowledge Management Hub
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  Official centralized repository for Standard Operating Procedures (SOPs), execution mechanisms, employee thoughts, architectural blueprints, and collaborative community problem-solving.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-teal-300 border border-teal-500/30">ISO 9001:2015 CERTIFIED</span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-emerald-300 border border-emerald-500/30">ZERO TRUST BLUEPRINTS</span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-blue-300 border border-blue-500/30">PROCEDURES &amp; SOPS</span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-purple-300 border border-purple-500/30">PEER THOUGHTS &amp; Q&amp;A</span>
            </div>
          </div>

          <div className="lg:col-span-4 bg-slate-950/80 rounded-xl border border-slate-800 p-4 flex flex-col justify-between gap-3">
            <div className="text-xs text-slate-300 font-semibold border-b border-slate-800/80 pb-2 flex items-center justify-between">
              <span>Knowledge Actions</span>
              <span className="text-[10px] font-mono text-cyan-400">SHAREPOINT HUB</span>
            </div>
            <div className="flex flex-col gap-2">
              <button onClick={() => setModal('article')} className="w-full px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-lg transition shadow-sm flex items-center justify-center gap-2">
                <i className="fa-solid fa-feather" /> Publish Article / SOP / Thought
              </button>
              <button onClick={() => setModal('question')} className="w-full px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 font-semibold text-xs rounded-lg transition shadow-sm flex items-center justify-center gap-2">
                <i className="fa-solid fa-circle-question" /> Ask Community Q&amp;A
              </button>
            </div>
          </div>
        </div>

        {/* 5 KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Processes &amp; SOPs</span>
              <i className="fa-solid fa-list-check text-blue-500" />
            </div>
            <div className="text-2xl font-black text-slate-800 font-mono">{overview?.total_sops ?? 0}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">ISO 9001 &amp; 27001 Certified</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Employee Thoughts</span>
              <i className="fa-solid fa-lightbulb text-amber-500" />
            </div>
            <div className="text-2xl font-black text-amber-600 font-mono">{overview?.total_thoughts ?? 0}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Ideas, reflections &amp; posts</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Methods &amp; Blueprints</span>
              <i className="fa-solid fa-network-wired text-purple-500" />
            </div>
            <div className="text-2xl font-black text-purple-600 font-mono">{overview?.total_mechanisms ?? 0}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Technical &amp; ops frameworks</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Community Q&amp;A</span>
              <i className="fa-solid fa-comments text-emerald-500" />
            </div>
            <div className="text-2xl font-black text-emerald-600 font-mono">{overview?.total_questions ?? 0}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Crowdsourced solutions</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Document Assets</span>
              <i className="fa-solid fa-folder-open text-cyan-500" />
            </div>
            <div className="text-2xl font-black text-cyan-600 font-mono">{overview?.total_documents ?? 0}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Templates, DOCX &amp; PDFs</div>
          </div>
        </div>

        {/* Tabs & Filter Bar */}
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {[
              { id: 'sops' as SPTab, label: 'SOPs & Procedures', icon: 'fa-list-check' },
              { id: 'thoughts' as SPTab, label: 'Employee Thoughts', icon: 'fa-lightbulb' },
              { id: 'methods' as SPTab, label: 'Methods & Mechanisms', icon: 'fa-network-wired' },
              { id: 'community' as SPTab, label: 'Community Q&A', icon: 'fa-comments' },
              { id: 'documents' as SPTab, label: 'Document Library', icon: 'fa-folder-open' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap flex items-center gap-1.5 ${activeTab === t.id
                  ? 'bg-teal-50 text-teal-700 border border-teal-200 shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
                  }`}
              >
                <i className={`fa-solid ${t.icon}`} /> {t.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              type="text"
              placeholder="Search knowledge..."
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 w-48"
            />
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50"
            >
              <option value="All">All Departments</option>
              <option value="Engineering">Engineering</option>
              <option value="Cybersecurity">Cybersecurity</option>
              <option value="Finance & Ops">Finance &amp; Ops</option>
              <option value="HR & Talent">HR &amp; Talent</option>
              <option value="Executive & Strategy">Executive &amp; Strategy</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadTabContent} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="bg-white p-10 rounded-xl border border-slate-200 text-center text-xs text-slate-400">
            <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading SharePoint Knowledge Hub...
          </div>
        ) : (
          <>
            {activeTab === 'sops' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {articles.length === 0 ? (
                  <div className="col-span-full text-center p-8 bg-white rounded-xl border border-dashed text-xs text-slate-500">
                    No SOPs found matching your filters.
                  </div>
                ) : (
                  articles.map((a) => (
                    <div key={a.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                            {a.article_code}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">{a.department}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">{a.version || 'v1.0'}</span>
                            {a.featured_badge && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">{a.featured_badge}</span>
                            )}
                          </div>
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm">{a.title}</h3>
                        <p className="text-xs text-slate-500 line-clamp-2">{a.summary}</p>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                          {a.iso_compliance_tag && (
                            <span className="text-emerald-700 font-medium"><i className="fa-solid fa-shield-check mr-1" />{a.iso_compliance_tag}</span>
                          )}
                          <span><i className="fa-solid fa-user mr-1 text-slate-400" />{a.author_name}</span>
                          <span><i className="fa-regular fa-eye mr-1 text-slate-400" />{a.views_count ?? 0} views</span>
                        </div>
                        <div className="bg-slate-50 px-3 py-2 rounded-xl border border-slate-100 flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-700">
                            <i className="fa-solid fa-diagram-project text-blue-600 mr-1.5" />
                            Structured Workflow: {Array.isArray(a.steps) ? a.steps.length : 0} Execution Steps
                          </span>
                          <span className="text-slate-400 font-mono">Checklist Ready</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1 text-xs">
                        <button onClick={() => setReadingArticle(a)} className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-bold inline-flex items-center gap-1.5">
                          <i className="fa-solid fa-clipboard-list" /> View Procedure
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadWithAuth(`/api/v1/sharepoint/articles/${a.id}/export-html`, undefined, true).catch(() => {})}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-semibold inline-flex items-center gap-1.5"
                        >
                          <i className="fa-solid fa-print" /> Printable
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'thoughts' && (
              <div className="max-w-3xl mx-auto space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">Employee Thoughts &amp; Reflections</h3>
                    <p className="text-xs text-slate-500">Share ideas, engineering reflections, and team learnings.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setArticleForm((prev) => ({ ...prev, category: 'Employee Thoughts' }));
                      setModal('article');
                    }}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-lightbulb" /> + Share Employee Thought
                  </button>
                </div>
                {articles.length === 0 ? (
                  <div className="text-center p-8 bg-white rounded-xl border border-dashed text-xs text-slate-500 space-y-3">
                    <p>No employee thoughts found matching your filters.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setArticleForm((prev) => ({ ...prev, category: 'Employee Thoughts' }));
                        setModal('article');
                      }}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition shadow-sm inline-flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-lightbulb" /> + Share First Thought
                    </button>
                  </div>
                ) : (
                  articles.map((a) => (
                    <div key={a.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-sm shrink-0">
                            {(a.author_name || 'A').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 text-xs">{a.author_name}</span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">{a.author_role}</span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {a.department} &bull; {a.created_at ? new Date(a.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : ''}
                              {a.is_pinned && <span className="ml-2 text-indigo-600 font-semibold"><i className="fa-solid fa-thumbtack mr-1" />Pinned</span>}
                            </div>
                          </div>
                        </div>
                        {a.featured_badge && (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            {a.featured_badge}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-slate-900 text-base">{a.title}</h3>
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                        {a.content || a.summary}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                        <div className="flex items-center gap-4">
                          <button onClick={() => handleLikeArticle(a.id)} className="text-slate-600 hover:text-rose-600 font-semibold flex items-center gap-1.5">
                            <i className="fa-regular fa-heart text-rose-500" /> {a.likes_count || 0}
                          </button>
                          <button onClick={() => setReadingArticle(a)} className="text-slate-500 hover:text-slate-800 font-medium flex items-center gap-1.5">
                            <i className="fa-regular fa-comment" /> Comments
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => downloadWithAuth(`/api/v1/sharepoint/articles/${a.id}/export-html`, undefined, true).catch(() => {})}
                          className="text-slate-500 hover:text-slate-800 font-medium inline-flex items-center gap-1.5"
                        >
                          <i className="fa-solid fa-up-right-from-square" /> Export Printable
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'methods' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">Methods, Mechanisms &amp; Blueprints</h3>
                    <p className="text-xs text-slate-500">Document technical architectures, operational frameworks, and execution mechanisms.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setArticleForm((prev) => ({ ...prev, category: 'Methods & Mechanisms' }));
                      setModal('article');
                    }}
                    className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-diagram-project" /> + Publish Method / Blueprint
                  </button>
                </div>
                {articles.length === 0 ? (
                  <div className="text-center p-8 bg-white rounded-xl border border-dashed text-xs text-slate-500 space-y-3">
                    <p>No methods or architectural blueprints found matching your filters.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setArticleForm((prev) => ({ ...prev, category: 'Methods & Mechanisms' }));
                        setModal('article');
                      }}
                      className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold transition shadow-sm inline-flex items-center gap-1.5"
                    >
                      <i className="fa-solid fa-diagram-project" /> + Publish First Method / Blueprint
                    </button>
                  </div>
                ) : (
                  articles.map((a) => (
                    <div key={a.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                      <div className="lg:col-span-4 space-y-2.5">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200 font-mono">
                          {a.article_code}
                        </span>
                        <p className="text-xs text-slate-600 leading-relaxed">{a.summary}</p>
                        <div className="text-[11px] text-slate-400 pt-1">
                          <i className="fa-solid fa-user mr-1" />{a.author_name}
                          {a.iso_compliance_tag && <span className="ml-2 text-emerald-600">&bull; {a.iso_compliance_tag}</span>}
                        </div>
                      </div>
                      <div className="lg:col-span-8 space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-cyan-50 text-cyan-700 border border-cyan-200">{a.department}</span>
                          <h3 className="font-bold text-slate-900 text-sm">{a.title}</h3>
                        </div>
                        <div className="bg-slate-950 text-slate-200 p-4 rounded-xl font-mono text-[11px] leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto border border-slate-800">
                          {a.content || a.summary}
                        </div>
                        <div className="flex items-center justify-between text-xs pt-1">
                          <button onClick={() => handleLikeArticle(a.id)} className="text-slate-500 hover:text-rose-600 font-semibold flex items-center gap-1">
                            <i className="fa-solid fa-heart text-rose-500" /> {a.likes_count || 0} likes
                          </button>
                          <button onClick={() => setReadingArticle(a)} className="text-purple-700 hover:text-purple-900 font-bold inline-flex items-center gap-1">
                            <i className="fa-solid fa-book-open" /> Open Blueprint
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'community' && (
              <div className="max-w-3xl mx-auto space-y-4">
                {questions.length === 0 ? (
                  <div className="text-center p-8 bg-white rounded-xl border border-dashed text-xs text-slate-500">
                    No community questions yet.
                  </div>
                ) : (
                  questions.map((q) => (
                    <div key={q.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-4">
                      <button
                        onClick={() => handleUpvoteQuestion(q.id)}
                        className="px-3 py-2 bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-xl text-center shrink-0 transition"
                      >
                        <div className="text-slate-600 text-xs"><i className="fa-solid fa-arrow-up" /></div>
                        <div className="font-bold text-slate-900 text-sm font-mono">{q.upvotes_count ?? 0}</div>
                        <div className="text-[9px] font-bold text-slate-400 uppercase">Votes</div>
                      </button>
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono font-bold text-[10px]">
                              {q.question_code}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">{q.department}</span>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {q.created_at ? new Date(q.created_at).toLocaleDateString('en-GB') : ''}
                          </span>
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm">{q.title}</h3>
                        <p className="text-xs text-slate-600">{q.body}</p>
                        <div className="flex items-center justify-between pt-1 text-[11px]">
                          <span className="text-slate-400">
                            Asked by: <strong className="text-slate-700">{q.author_name}</strong> ({q.author_role})
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-emerald-600 font-semibold">
                              <i className="fa-regular fa-comment-dots mr-1" />{q.answers_count ?? 0} Answers
                            </span>
                            <button
                              onClick={() => {
                                setAnsweringQuestion(q);
                                setAnswerText('');
                              }}
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg font-bold text-[10px]"
                            >
                              + Answer
                            </button>
                          </div>
                        </div>
                        {Array.isArray(q.answers) && q.answers.length > 0 && (
                          <div className="mt-2 space-y-2">
                            {q.answers.map((ans: any, idx: number) => (
                              <div key={idx} className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                                <div className="font-bold text-slate-800">
                                  {ans.author || ans.author_name}{' '}
                                  <span className="font-normal text-slate-400">({ans.role || ans.author_role || 'Team'})</span>
                                </div>
                                <div className="text-slate-600 mt-1">{ans.text || ans.body}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'documents' && (
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Enterprise Digital Assets &amp; Templates</h3>
                    <p className="text-xs text-slate-500">Official corporate templates, blueprints, models, and policy guides for Asperion employees.</p>
                  </div>
                  <span className="text-xs font-mono text-slate-500">Total Files: {documents.length}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Doc Code</th>
                        <th className="p-3">Document Name</th>
                        <th className="p-3">Format</th>
                        <th className="p-3">Category</th>
                        <th className="p-3">Department</th>
                        <th className="p-3">Version</th>
                        <th className="p-3">Uploaded By</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {documents.map((d, idx) => (
                        <tr key={d.id || idx} className="hover:bg-slate-50 transition">
                          <td className="p-3 font-mono font-bold text-slate-700 whitespace-nowrap">{d.doc_code}</td>
                          <td className="p-3 font-bold text-slate-900">{d.name || d.filename || d.title}</td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {d.file_type || 'DOCX'}
                            </span>
                          </td>
                          <td className="p-3 text-slate-600">{d.category || d.category_name}</td>
                          <td className="p-3 text-slate-600">{d.department}</td>
                          <td className="p-3 font-mono text-slate-500">{d.version || 'v1.0'}</td>
                          <td className="p-3 text-slate-700">{d.uploaded_by}</td>
                          <td className="p-3 text-right whitespace-nowrap">
                            {d.download_url ? (
                              <button
                                type="button"
                                onClick={() =>
                                  d.download_url.startsWith('/api/v1/')
                                    ? downloadWithAuth(d.download_url, undefined, true).catch(() => {})
                                    : window.open(d.download_url, '_blank', 'noopener,noreferrer')
                                }
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold inline-flex items-center gap-1"
                              >
                                <i className="fa-regular fa-eye" /> View
                              </button>
                            ) : (
                              <span className="text-slate-400">--</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Modal: Read Article / SOP Procedure */}
      {readingArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">{readingArticle.article_code} &mdash; {readingArticle.title}</h3>
              <button onClick={() => setReadingArticle(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 overflow-y-auto text-xs text-slate-700 space-y-4">
              <p className="italic text-slate-500">{readingArticle.summary}</p>
              <div className="bg-slate-50 p-4 rounded-xl border whitespace-pre-wrap leading-relaxed">{readingArticle.content}</div>
              {Array.isArray(readingArticle.steps) && readingArticle.steps.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Structured Execution Steps</h4>
                  {readingArticle.steps.map((s: any, idx: number) => (
                    <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-white">
                      <div className="font-bold text-slate-900">Step {s.step || idx + 1}: {s.title}</div>
                      <div className="text-slate-600 mt-1">{s.description}</div>
                      {s.raci && <div className="text-[10px] text-indigo-600 font-mono mt-1">{s.raci}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Answer Community Question */}
      {answeringQuestion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSubmitAnswer} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-emerald-700 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Answer {answeringQuestion.question_code}</h3>
              <button type="button" onClick={() => setAnsweringQuestion(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="font-bold text-slate-900">{answeringQuestion.title}</div>
              <textarea
                required
                rows={4}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Write your verified solution or architectural guidance..."
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setAnsweringQuestion(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold">Submit Answer</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Publish Article */}
      {modal === 'article' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handlePublishArticle} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Publish Article / SOP / Thought</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Title *</label>
                <input required value={articleForm.title} onChange={(e) => setArticleForm({ ...articleForm, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Category</label>
                  <select value={articleForm.category} onChange={(e) => setArticleForm({ ...articleForm, category: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="SOP & Procedures">SOP &amp; Procedures</option>
                    <option value="Employee Thoughts">Employee Thoughts</option>
                    <option value="Methods & Mechanisms">Methods &amp; Mechanisms</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Department</label>
                  <input value={articleForm.department} onChange={(e) => setArticleForm({ ...articleForm, department: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Summary *</label>
                <input required value={articleForm.summary} onChange={(e) => setArticleForm({ ...articleForm, summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Content *</label>
                <textarea required rows={4} value={articleForm.content} onChange={(e) => setArticleForm({ ...articleForm, content: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">Publish</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Ask Question */}
      {modal === 'question' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleAskQuestion} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Ask Community Q&amp;A</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Question Title *</label>
                <input required value={questionForm.title} onChange={(e) => setQuestionForm({ ...questionForm, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Details *</label>
                <textarea required rows={3} value={questionForm.body} onChange={(e) => setQuestionForm({ ...questionForm, body: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">Post Question</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default SharePointView;
