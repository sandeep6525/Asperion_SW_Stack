import React, { useState, useEffect, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import {
  trainingApi,
  TrainingAcademyOverview,
  TrainingTrack,
  TrainingModule,
  TrainingMaterial,
  TrainingEnrollment,
  EmployeeTrainingSummary,
  LearningIntelligenceData,
  QuizResult,
} from '../services/trainingApi';

type TabId = 'tracks' | 'catalog' | 'materials' | 'my-learning' | 'compliance' | 'analytics';

const DEPARTMENTS = [
  'All',
  'Engineering',
  'Cybersecurity',
  'HR & Talent',
  'Finance & Ops',
  'PMO & Delivery',
  'All Company',
];

const DOC_TYPE_STYLES: Record<string, string> = {
  HANDBOOK: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  PLAYBOOK: 'bg-blue-50 text-blue-800 border-blue-200',
  RUNBOOK: 'bg-rose-50 text-rose-800 border-rose-200',
  'LAB GUIDE': 'bg-purple-50 text-purple-800 border-purple-200',
  CHEATSHEET: 'bg-amber-50 text-amber-800 border-amber-200',
};

const PIE_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#06b6d4', '#f59e0b'];

export const TrainingView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('tracks');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [deptFilter, setDeptFilter] = useState<string>('All');
  const [selectedTrackId, setSelectedTrackId] = useState<number | null>(null);

  const [overview, setOverview] = useState<TrainingAcademyOverview | null>(null);
  const [tracks, setTracks] = useState<TrainingTrack[]>([]);
  const [modules, setModules] = useState<TrainingModule[]>([]);
  const [materials, setMaterials] = useState<TrainingMaterial[]>([]);
  const [enrollments, setEnrollments] = useState<TrainingEnrollment[]>([]);
  const [analytics, setAnalytics] = useState<LearningIntelligenceData | null>(null);

  const [loadingOverview, setLoadingOverview] = useState<boolean>(true);
  const [loadingTab, setLoadingTab] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals State
  const [viewingModule, setViewingModule] = useState<{ mod: TrainingModule; enrollmentId?: number } | null>(null);
  const [viewingMaterial, setViewingMaterial] = useState<TrainingMaterial | null>(null);
  const [quizTarget, setQuizTarget] = useState<{ enrollmentId: number; mod: TrainingModule } | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizResult, setQuizResult] = useState<QuizResult | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState<boolean>(false);

  const [summaryModalOpen, setSummaryModalOpen] = useState<boolean>(false);
  const [employeeSummary, setEmployeeSummary] = useState<EmployeeTrainingSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState<boolean>(false);

  const [addMaterialOpen, setAddMaterialOpen] = useState<boolean>(false);
  const [savingMaterial, setSavingMaterial] = useState<boolean>(false);
  const [materialForm, setMaterialForm] = useState({
    title: '',
    material_code: '',
    category: 'Onboarding Handbooks',
    department: 'Engineering',
    target_role: 'All Roles',
    doc_type: 'HANDBOOK',
    reading_time_mins: 25,
    access_level: 'Internal Authenticated',
    summary: '',
    content: '',
    linked_module_code: '',
    linked_sop_code: '',
  });

  const [createModuleOpen, setCreateModuleOpen] = useState<boolean>(false);
  const [savingModule, setSavingModule] = useState<boolean>(false);
  const [moduleForm, setModuleForm] = useState({
    title: '',
    module_code: '',
    track_id: '' as string,
    category: 'Technical Onboarding',
    department: 'Engineering',
    duration_hours: 2.0,
    level: 'Foundational (Day 1-7)',
    is_mandatory: true,
    learning_objectives: '',
    lesson_content: '',
    policy_reference: 'Asperion Governance & ISO 9001 Clause 7.2',
    passing_score_pct: 80,
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery.trim()), 250);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const data = await trainingApi.getOverview();
      setOverview(data);
    } catch (err: any) {
      console.error('Failed to load training overview:', err);
      setError(err?.response?.data?.detail || 'Failed to load Training Academy overview.');
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const loadTabData = useCallback(async () => {
    setLoadingTab(true);
    setError(null);
    try {
      if (activeTab === 'tracks') {
        const data = await trainingApi.getTracks({ query: debouncedQuery, department: deptFilter });
        setTracks(data);
      } else if (activeTab === 'catalog') {
        const data = await trainingApi.getModules({
          query: debouncedQuery,
          department: deptFilter,
          track_id: selectedTrackId || undefined,
        });
        setModules(data);
      } else if (activeTab === 'materials') {
        const data = await trainingApi.getMaterials({ query: debouncedQuery, department: deptFilter });
        setMaterials(data);
      } else if (activeTab === 'my-learning' || activeTab === 'compliance') {
        const data = await trainingApi.getEnrollments();
        setEnrollments(data);
      } else if (activeTab === 'analytics') {
        const data = await trainingApi.getLearningIntelligence();
        setAnalytics(data);
      }
    } catch (err: any) {
      console.error(`Failed to load ${activeTab} data:`, err);
      setError(err?.response?.data?.detail || `Failed to load ${activeTab} data from backend.`);
    } finally {
      setLoadingTab(false);
    }
  }, [activeTab, debouncedQuery, deptFilter, selectedTrackId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadTabData();
  }, [loadTabData]);

  // Derived min/max hours from tracks when available, falling back to statutory 16.0 / 40.0
  const minHoursLabel = tracks.length > 0 ? Math.min(...tracks.map((t) => t.min_training_hours)).toFixed(1) : '16.0';
  const maxHoursLabel = tracks.length > 0 ? Math.max(...tracks.map((t) => t.max_training_hours)).toFixed(1) : '40.0';

  const handleViewTrackModules = (trackId: number) => {
    setSelectedTrackId(trackId);
    setActiveTab('catalog');
  };

  const handleOpenCourse = async (moduleId: number, enrollmentId?: number) => {
    try {
      const mod = await trainingApi.getModule(moduleId);
      setViewingModule({ mod, enrollmentId });
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to open course details.');
    }
  };

  const handleQuickEnroll = async (mod: TrainingModule) => {
    try {
      await trainingApi.enroll({
        employee_name: 'Varadi Vijay',
        employee_email: 'director@asperion.in',
        employee_role: 'Director & Founder',
        department: mod.department || 'Executive & Strategy',
        module_id: mod.id,
      });
      showFeedback('success', `Enrolled in "${mod.title}". Switched to My Enrolled Courses.`);
      await loadOverview();
      setActiveTab('my-learning');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Enrollment failed.');
    }
  };

  const handleOpenQuiz = async (enrollmentId: number, moduleId: number) => {
    try {
      const mod = await trainingApi.getModule(moduleId);
      setQuizAnswers({});
      setQuizResult(null);
      setQuizTarget({ enrollmentId, mod });
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to load assessment quiz.');
    }
  };

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizTarget) return;
    const questions = quizTarget.mod.quiz || [];
    const answers = questions.map((_, idx) => (quizAnswers[idx] !== undefined ? quizAnswers[idx] : 0));
    setSubmittingQuiz(true);
    try {
      const res = await trainingApi.submitQuiz(quizTarget.enrollmentId, answers);
      setQuizResult(res);
      showFeedback(
        res.passed ? 'success' : 'error',
        res.passed
          ? `Assessment Passed (${res.score_pct}%)! Certificate ${res.certificate_id || 'issued'}.`
          : `Score ${res.score_pct}% did not meet the passing threshold. Please review and retry.`
      );
      await Promise.all([loadOverview(), loadTabData()]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Quiz submission failed.');
    } finally {
      setSubmittingQuiz(false);
    }
  };

  const handleOpenMySummary = async () => {
    setSummaryModalOpen(true);
    setLoadingSummary(true);
    try {
      const data = await trainingApi.getEmployeeSummary('siddharth.kulkarni@asperion.in');
      setEmployeeSummary(data);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to load probation & certificate summary.');
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleReadMaterial = async (materialId: number) => {
    try {
      const mat = await trainingApi.getMaterial(materialId);
      setViewingMaterial(mat);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to open training material.');
    }
  };

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingMaterial(true);
    try {
      await trainingApi.createMaterial({
        ...materialForm,
        reading_time_mins: Number(materialForm.reading_time_mins) || 25,
        material_code: materialForm.material_code || undefined,
        linked_module_code: materialForm.linked_module_code || undefined,
        linked_sop_code: materialForm.linked_sop_code || undefined,
      });
      setAddMaterialOpen(false);
      setMaterialForm({
        title: '',
        material_code: '',
        category: 'Onboarding Handbooks',
        department: 'Engineering',
        target_role: 'All Roles',
        doc_type: 'HANDBOOK',
        reading_time_mins: 25,
        access_level: 'Internal Authenticated',
        summary: '',
        content: '',
        linked_module_code: '',
        linked_sop_code: '',
      });
      showFeedback('success', 'Training material & playbook published successfully.');
      await loadOverview();
      if (activeTab === 'materials') await loadTabData();
      else setActiveTab('materials');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to create training material.');
    } finally {
      setSavingMaterial(false);
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingModule(true);
    try {
      await trainingApi.createModule({
        ...moduleForm,
        track_id: moduleForm.track_id ? Number(moduleForm.track_id) : undefined,
        module_code: moduleForm.module_code || undefined,
        duration_hours: Number(moduleForm.duration_hours) || 2.0,
        passing_score_pct: Number(moduleForm.passing_score_pct) || 80,
      });
      setCreateModuleOpen(false);
      setModuleForm({
        title: '',
        module_code: '',
        track_id: '',
        category: 'Technical Onboarding',
        department: 'Engineering',
        duration_hours: 2.0,
        level: 'Foundational (Day 1-7)',
        is_mandatory: true,
        learning_objectives: '',
        lesson_content: '',
        policy_reference: 'Asperion Governance & ISO 9001 Clause 7.2',
        passing_score_pct: 80,
      });
      showFeedback('success', 'Training module created and added to Course Catalog.');
      await loadOverview();
      if (activeTab === 'catalog') await loadTabData();
      else setActiveTab('catalog');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to create training module.');
    } finally {
      setSavingModule(false);
    }
  };

  // Filtered enrollments for search/department in my-learning & compliance
  const filteredEnrollments = enrollments.filter((e) => {
    const matchesDept = deptFilter === 'All' || e.department === deptFilter;
    const q = debouncedQuery.toLowerCase();
    const matchesQuery =
      !q ||
      e.employee_name.toLowerCase().includes(q) ||
      e.module_title.toLowerCase().includes(q) ||
      e.module_code.toLowerCase().includes(q);
    return matchesDept && matchesQuery;
  });

  // Group enrollments by employee for Compliance Matrix
  const complianceRows = Object.values(
    filteredEnrollments.reduce<
      Record<
        string,
        {
          email: string;
          name: string;
          role: string;
          dept: string;
          total: number;
          completed: number;
          hours: number;
        }
      >
    >((acc, e) => {
      if (!acc[e.employee_email]) {
        acc[e.employee_email] = {
          email: e.employee_email,
          name: e.employee_name,
          role: e.employee_role,
          dept: e.department,
          total: 0,
          completed: 0,
          hours: 0,
        };
      }
      acc[e.employee_email].total += 1;
      if (e.status === 'COMPLETED') {
        acc[e.employee_email].completed += 1;
        acc[e.employee_email].hours += e.hours_spent || 0;
      }
      return acc;
    }, {})
  );

  // Prepare Recharts datasets
  const deptHoursChartData =
    analytics?.department_hours.labels.map((label, idx) => ({
      department: label,
      delivered: analytics.department_hours.delivered_hours[idx] || 0,
    })) || [];

  const trackCompletionChartData =
    analytics?.track_completion.labels.map((label, idx) => ({
      name: label,
      value: analytics.track_completion.completion_percentages[idx] || 0,
    })) || [];

  const quizDistributionChartData =
    analytics?.quiz_score_distribution.labels.map((label, idx) => ({
      bracket: label,
      employees: analytics.quiz_score_distribution.counts[idx] || 0,
    })) || [];

  const activeTrackFilter = selectedTrackId ? tracks.find((t) => t.id === selectedTrackId) || overview?.tracks.find((t) => t.id === selectedTrackId) : null;

  return (
    <div className="w-full">
      <section id="view-training" className="module-view space-y-5">
        {/* Feedback Toast */}
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
          >
            <div className="flex items-center gap-2">
              <i className={`fa-solid ${feedback.type === 'success' ? 'fa-circle-check text-emerald-600' : 'fa-circle-exclamation text-rose-600'}`} />
              <span>{feedback.message}</span>
            </div>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {/* Balanced Two-Column Enterprise LMS Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-800 text-white shadow-md">
          <div className="lg:col-span-8 flex flex-col justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-slate-950 border border-cyan-500/30 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
                <img src="/static/img/logo.png" alt="Asperion Brand" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight">
                  Asperion Enterprise Onboarding &amp; Training Academy
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  Structured role-based onboarding tracks, minimum &amp; maximum learning hours, interactive assessment quizzes, statutory certifications, and probation clearance governance.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-amber-300 border border-amber-500/30">
                ROLE-BASED CURRICULUM
              </span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-emerald-300 border border-emerald-500/30">
                MIN/MAX HOURS DEFINED
              </span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-blue-300 border border-blue-500/30">
                ISO 9001 CLAUSE 7.2 COMPETENCE
              </span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-purple-300 border border-purple-500/30">
                AUTOMATED CERTIFICATION
              </span>
            </div>
          </div>

          <div className="lg:col-span-4 bg-slate-950/80 rounded-xl border border-slate-800 p-4 flex flex-col justify-between gap-3">
            <div className="text-xs text-slate-300 font-semibold border-b border-slate-800/80 pb-2 flex items-center justify-between">
              <span>Academy Controls</span>
              <span className="text-[10px] font-mono text-cyan-400">LMS &amp; ONBOARDING</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => setAddMaterialOpen(true)}
                className="w-full px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-lg transition shadow-sm flex items-center justify-center gap-1.5"
              >
                <i className="fa-solid fa-plus-circle" /> Add Material
              </button>
              <button
                onClick={() => setCreateModuleOpen(true)}
                className="w-full px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-lg transition shadow-sm flex items-center justify-center gap-1.5"
              >
                <i className="fa-solid fa-book-medical" /> Create Module
              </button>
              <button
                onClick={handleOpenMySummary}
                className="sm:col-span-2 w-full px-3 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 font-semibold text-xs rounded-lg transition shadow-sm flex items-center justify-center gap-1.5"
              >
                <i className="fa-solid fa-id-badge" /> My Probation &amp; Certificates
              </button>
            </div>
          </div>
        </div>

        {/* 6 KPI Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Curriculum Tracks</span>
              <i className="fa-solid fa-route text-amber-500" />
            </div>
            <div className="text-2xl font-black text-slate-800 font-mono">
              {loadingOverview ? '...' : overview?.total_tracks ?? 0}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Role Pathways</div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Training Modules</span>
              <i className="fa-solid fa-book-bookmark text-blue-500" />
            </div>
            <div className="text-2xl font-black text-blue-600 font-mono">
              {loadingOverview ? '...' : overview?.total_modules ?? 0}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Lessons &amp; Quizzes</div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Materials &amp; Playbooks</span>
              <i className="fa-solid fa-book-journal-whills text-emerald-500" />
            </div>
            <div className="text-2xl font-black text-emerald-600 font-mono">
              {loadingOverview ? '...' : overview?.total_materials ?? 0}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Handbooks &amp; SOPs</div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Min Training Hours</span>
              <i className="fa-solid fa-hourglass-start text-purple-500" />
            </div>
            <div className="text-2xl font-black text-purple-600 font-mono">{minHoursLabel} hrs</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Probation Threshold</div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Max Training Hours</span>
              <i className="fa-solid fa-hourglass-end text-indigo-500" />
            </div>
            <div className="text-2xl font-black text-indigo-600 font-mono">{maxHoursLabel} hrs</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Advanced Mastery Cap</div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider">Hours Delivered</span>
              <i className="fa-solid fa-award text-amber-500" />
            </div>
            <div className="text-2xl font-black text-amber-600 font-mono">
              {loadingOverview ? '...' : (overview?.total_learning_hours_delivered ?? 0).toFixed(1)}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Completed Learnings</div>
          </div>
        </div>

        {/* Interactive Filter & Sub-Nav Bar */}
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {[
              { id: 'tracks' as TabId, label: 'Curriculum Tracks', icon: 'fa-route', iconColor: '' },
              { id: 'catalog' as TabId, label: 'Course Catalog', icon: 'fa-book-open', iconColor: '' },
              { id: 'materials' as TabId, label: 'Materials & Playbooks', icon: 'fa-book-journal-whills', iconColor: 'text-emerald-600' },
              { id: 'my-learning' as TabId, label: 'My Enrolled Courses', icon: 'fa-user-graduate', iconColor: '' },
              { id: 'compliance' as TabId, label: 'Probation & Compliance', icon: 'fa-chart-pie', iconColor: '' },
              { id: 'analytics' as TabId, label: 'Learning Intelligence & Radar', icon: 'fa-chart-line', iconColor: 'text-purple-600' },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap flex items-center gap-1.5 ${isActive
                    ? 'bg-amber-50 text-amber-800 border border-amber-200 shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 border border-transparent'
                    }`}
                >
                  <i className={`fa-solid ${tab.icon} ${isActive ? '' : tab.iconColor}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 lg:w-56">
              <i className="fa-solid fa-search absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                type="text"
                placeholder="Search courses or topics..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 bg-slate-50"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-700 font-medium"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept === 'All' ? 'All Departments' : dept}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Active Track Filter Chip */}
        {activeTab === 'catalog' && activeTrackFilter && (
          <div className="flex items-center justify-between bg-amber-50 border border-amber-200 px-4 py-2 rounded-xl text-xs text-amber-900">
            <span>
              Filtering Course Catalog by Track: <strong className="font-mono">{activeTrackFilter.track_code}</strong> &mdash; {activeTrackFilter.name}
            </span>
            <button
              onClick={() => setSelectedTrackId(null)}
              className="px-2.5 py-1 bg-white border border-amber-300 rounded-lg text-[11px] font-bold text-amber-800 hover:bg-amber-100"
            >
              Show All Modules
            </button>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between text-xs text-rose-800">
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-triangle-exclamation text-rose-600" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => {
                loadOverview();
                loadTabData();
              }}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold transition"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading State */}
        {loadingTab ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 text-xs">
            <i className="fa-solid fa-spinner fa-spin text-amber-500 text-xl mb-2 block" />
            Loading {activeTab.replace('-', ' ')} from Asperion Academy API...
          </div>
        ) : (
          <>
            {/* Tab 1: Curriculum Tracks */}
            {activeTab === 'tracks' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {tracks.length === 0 ? (
                  <div className="col-span-full text-center p-8 bg-white rounded-xl border border-dashed border-slate-200 text-slate-500 text-xs">
                    No curriculum tracks found matching your filters.
                  </div>
                ) : (
                  tracks.map((t) => (
                    <div
                      key={t.id}
                      className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 font-mono">
                            {t.track_code}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            {t.target_department}
                          </span>
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm mb-1 leading-snug">{t.name}</h3>
                        <p className="text-xs text-slate-500 mb-3 line-clamp-3">{t.description}</p>

                        <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 space-y-1 mb-3 text-[11px]">
                          <div className="flex justify-between text-slate-600">
                            <span>Min Mandatory Hours:</span>
                            <strong className="text-amber-700 font-mono">{t.min_training_hours} hrs</strong>
                          </div>
                          <div className="flex justify-between text-slate-600">
                            <span>Max Recommended Hours:</span>
                            <strong className="text-emerald-700 font-mono">{t.max_training_hours} hrs</strong>
                          </div>
                          <div className="flex justify-between text-slate-600">
                            <span>Min Passing Score:</span>
                            <strong className="text-blue-700 font-mono">{t.min_passing_score_pct}%</strong>
                          </div>
                        </div>

                        <div className="text-[10px] text-slate-400">
                          Target Roles: <strong className="text-slate-600">{t.target_roles}</strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-100 mt-3">
                        <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
                          <i className="fa-solid fa-check-circle" />
                          {t.is_mandatory_for_probation ? 'Mandatory for Probation' : 'Optional Track'}
                        </span>
                        <button
                          onClick={() => handleViewTrackModules(t.id)}
                          className="px-3 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg text-xs font-bold transition"
                        >
                          View Modules
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 2: Course Catalog */}
            {activeTab === 'catalog' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {modules.length === 0 ? (
                  <div className="col-span-full text-center p-8 bg-white rounded-xl border border-dashed border-slate-200 text-slate-500 text-xs">
                    No courses found matching your filters.
                  </div>
                ) : (
                  modules.map((m) => (
                    <div
                      key={m.id}
                      className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 font-mono">
                            {m.module_code}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600">
                              {m.department}
                            </span>
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                              {m.level}
                            </span>
                            {m.is_mandatory && (
                              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                Mandatory
                              </span>
                            )}
                          </div>
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm mb-1 leading-snug">{m.title}</h3>
                        <p className="text-xs text-slate-500 mb-3">{m.learning_objectives}</p>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100 mb-3">
                          <span>
                            <i className="fa-solid fa-clock text-amber-500 mr-1" /> Duration:{' '}
                            <strong>{m.duration_hours} hrs</strong>
                          </span>
                          <span>&bull;</span>
                          <span>
                            <i className="fa-solid fa-shield-halved text-teal-600 mr-1" /> {m.policy_reference}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-2">
                        <button
                          onClick={() => handleOpenCourse(m.id)}
                          className="px-3.5 py-1.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow"
                        >
                          <i className="fa-solid fa-book-reader" /> Open Course
                        </button>
                        <button
                          onClick={() => handleQuickEnroll(m)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
                        >
                          + Enroll Joinee
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 3: Materials & Playbooks */}
            {activeTab === 'materials' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {materials.length === 0 ? (
                  <div className="col-span-full text-center p-8 bg-white rounded-xl border border-dashed border-slate-200 text-slate-500 text-xs">
                    No training materials, handbooks, or playbooks found matching filters.
                  </div>
                ) : (
                  materials.map((m) => {
                    const typeStyle =
                      DOC_TYPE_STYLES[m.doc_type || 'HANDBOOK'] || 'bg-slate-100 text-slate-800 border-slate-200';
                    return (
                      <div
                        key={m.id}
                        className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-900 text-emerald-400 font-mono">
                              {m.material_code || 'MAT-DOC'}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${typeStyle}`}>
                                {m.doc_type || 'HANDBOOK'}
                              </span>
                              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600">
                                {m.department}
                              </span>
                            </div>
                          </div>

                          <h3 className="font-bold text-slate-900 text-sm mb-1.5 leading-snug line-clamp-2">{m.title}</h3>
                          <p className="text-xs text-slate-500 mb-3 line-clamp-3">{m.summary}</p>

                          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 space-y-1 mb-3 text-[11px]">
                            <div className="flex justify-between text-slate-600">
                              <span>Category:</span>
                              <strong className="text-slate-800">{m.category}</strong>
                            </div>
                            <div className="flex justify-between text-slate-600">
                              <span>Target Role:</span>
                              <strong className="text-slate-800">{m.target_role || 'All Roles'}</strong>
                            </div>
                            <div className="flex justify-between text-slate-600">
                              <span>Reading Time:</span>
                              <strong className="text-emerald-700 font-mono">{m.reading_time_mins || 25} mins</strong>
                            </div>
                            <div className="flex justify-between text-slate-600">
                              <span>Access Level:</span>
                              <strong className="text-blue-700">{m.access_level || 'Internal Authenticated'}</strong>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {m.linked_module_code && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200">
                                <i className="fa-solid fa-graduation-cap mr-1" />
                                {m.linked_module_code}
                              </span>
                            )}
                            {m.linked_sop_code && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-50 text-amber-700 border border-amber-200">
                                <i className="fa-solid fa-file-contract mr-1" />
                                {m.linked_sop_code}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100 mt-2">
                          <span className="text-[10px] text-slate-400 font-medium">
                            <i className="fa-solid fa-eye text-slate-400 mr-0.5" /> {m.download_count} readers
                          </span>
                          <div className="flex items-center gap-1.5">
                            <a
                              href={`/api/v1/training/materials/${m.id}/export-html`}
                              target="_blank"
                              rel="noreferrer"
                              title="Printable Guide"
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1"
                            >
                              <i className="fa-solid fa-print" />
                            </a>
                            <button
                              onClick={() => handleReadMaterial(m.id)}
                              className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1"
                            >
                              <i className="fa-solid fa-book-open" /> Read
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Tab 4: My Enrolled Courses */}
            {activeTab === 'my-learning' && (
              <div className="space-y-4 max-w-4xl mx-auto">
                {filteredEnrollments.length === 0 ? (
                  <div className="text-center p-8 bg-white rounded-xl border border-dashed border-slate-200 text-slate-500 text-xs">
                    No active course enrollments. Browse the Course Catalog to enroll.
                  </div>
                ) : (
                  filteredEnrollments.map((e) => (
                    <div
                      key={e.id}
                      className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 font-mono">
                            {e.module_code}
                          </span>
                          <span className="text-xs font-bold text-slate-800">{e.module_title}</span>
                          {e.status === 'COMPLETED' ? (
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                              <i className="fa-solid fa-check mr-1" /> Completed
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-blue-50 text-blue-700">
                              In Progress
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mb-2">
                          Enrolled by: <strong>{e.employee_name}</strong> ({e.employee_role} &bull; {e.department})
                        </div>

                        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden mb-1.5 max-w-md">
                          <div
                            className={`h-2 rounded-full ${e.status === 'COMPLETED' ? 'bg-emerald-500' : 'bg-amber-500'}`}
                            style={{ width: `${e.progress_pct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-400">
                          <span>
                            Progress: <strong>{e.progress_pct}%</strong>
                          </span>
                          <span>&bull;</span>
                          <span>
                            Hours Spent: <strong>{e.hours_spent.toFixed(1)} / {e.module_duration} hrs</strong>
                          </span>
                          <span>&bull;</span>
                          <span>
                            Assessment Score: <strong className="text-slate-700">{e.score_pct}%</strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleOpenCourse(e.module_id, e.id)}
                          className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-xs font-bold transition"
                        >
                          Study Lesson
                        </button>
                        {e.status !== 'COMPLETED' ? (
                          <button
                            onClick={() => handleOpenQuiz(e.id, e.module_id)}
                            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow"
                          >
                            Take Quiz
                          </button>
                        ) : (
                          e.certificate_id && (
                            <a
                              href={`/api/v1/training/certificates/${e.certificate_id}/html`}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition shadow flex items-center gap-1"
                            >
                              <i className="fa-solid fa-certificate" /> Certificate
                            </a>
                          )
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Tab 5: Probation & Compliance Matrix */}
            {activeTab === 'compliance' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">
                      New Joinee Probation Training Clearance Matrix
                    </h3>
                    <p className="text-xs text-slate-500">
                      Tracks minimum 16.0 hours mandatory compliance requirement for full probation signoff.
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-600">
                    <thead className="bg-slate-100/70 text-slate-700 font-bold uppercase text-[10px]">
                      <tr>
                        <th className="p-3">Employee Name</th>
                        <th className="p-3">Designation</th>
                        <th className="p-3">Department</th>
                        <th className="p-3">Enrolled</th>
                        <th className="p-3">Completed</th>
                        <th className="p-3">Training Hours</th>
                        <th className="p-3">Min Required</th>
                        <th className="p-3">Probation Clearance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {complianceRows.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="p-6 text-center text-slate-400 text-xs">
                            No enrollment records found.
                          </td>
                        </tr>
                      ) : (
                        complianceRows.map((emp) => {
                          const minReq = 16.0;
                          const isReady = emp.hours >= minReq && emp.completed >= 3;
                          return (
                            <tr key={emp.email} className="hover:bg-slate-50/80 transition">
                              <td className="p-3 font-bold text-slate-900">{emp.name}</td>
                              <td className="p-3 text-slate-600">{emp.role}</td>
                              <td className="p-3 text-slate-600">{emp.dept}</td>
                              <td className="p-3 font-mono text-slate-700">{emp.total}</td>
                              <td className="p-3 font-mono font-bold text-emerald-600">{emp.completed}</td>
                              <td className="p-3 font-mono font-bold text-amber-600">{emp.hours.toFixed(1)} hrs</td>
                              <td className="p-3 font-mono text-slate-500">{minReq.toFixed(1)} hrs</td>
                              <td className="p-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${isReady
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                    : 'bg-amber-100 text-amber-800 border-amber-200'
                                    }`}
                                >
                                  {isReady ? 'Clearance Ready' : 'In Progress'}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tab 6: Learning Intelligence & Radar */}
            {activeTab === 'analytics' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h4 className="font-bold text-slate-800 text-sm mb-1 flex items-center gap-2">
                      <i className="fa-solid fa-chart-bar text-amber-600" /> Department Learning Hours vs Minimum 16.0h Threshold
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">
                      Completed training hours across teams against probation threshold
                    </p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={deptHoursChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <ReferenceLine
                            y={analytics?.department_hours.min_required_threshold || 16}
                            stroke="#dc2626"
                            strokeDasharray="4 4"
                            label={{ value: '16h Min', position: 'insideTopRight', fill: '#dc2626', fontSize: 10 }}
                          />
                          <Bar dataKey="delivered" name="Delivered Hours" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h4 className="font-bold text-slate-800 text-sm mb-1 flex items-center gap-2">
                      <i className="fa-solid fa-chart-pie text-emerald-600" /> Role-Based Curriculum Track Completion Rates
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">
                      Percentage completion across active enterprise pathways
                    </p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={trackCompletionChartData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={80}
                            paddingAngle={3}
                          >
                            {trackCompletionChartData.map((_, idx) => (
                              <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: '10px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h4 className="font-bold text-slate-800 text-sm mb-1 flex items-center gap-2">
                      <i className="fa-solid fa-award text-blue-600" /> Assessment Score Distribution
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">Quiz evaluation results (80% passing threshold)</p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={quizDistributionChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="bracket" tick={{ fontSize: 10 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Bar dataKey="employees" name="Employees" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                          <i className="fa-solid fa-fire text-rose-600" /> Top Read Playbooks &amp; Operational Guides
                        </h4>
                        <p className="text-xs text-slate-500">
                          Most referenced handbooks and SOPs across the company
                        </p>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-600">
                        <thead className="bg-slate-50 text-slate-700 font-bold uppercase text-[10px]">
                          <tr>
                            <th className="p-2.5">Code</th>
                            <th className="p-2.5">Title &amp; Topic</th>
                            <th className="p-2.5">Category</th>
                            <th className="p-2.5">Type</th>
                            <th className="p-2.5 text-center">Readers</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {!analytics?.top_materials || analytics.top_materials.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="p-6 text-center text-slate-400">
                                No material readership metrics recorded yet.
                              </td>
                            </tr>
                          ) : (
                            analytics.top_materials.map((m) => (
                              <tr key={m.code} className="hover:bg-slate-50 transition">
                                <td className="p-2.5 font-mono font-bold text-amber-700">{m.code}</td>
                                <td className="p-2.5 font-bold text-slate-800">{m.title}</td>
                                <td className="p-2.5 text-slate-600">{m.category}</td>
                                <td className="p-2.5">
                                  <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-700">
                                    {m.doc_type}
                                  </span>
                                </td>
                                <td className="p-2.5 text-center font-bold text-emerald-600 font-mono">
                                  {m.reads} readers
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
          </>
        )}
      </section>

      {/* Modal: Course Viewer */}
      {viewingModule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono">
                  {viewingModule.mod.module_code}
                </span>
                <h3 className="font-bold text-sm sm:text-base truncate">{viewingModule.mod.title}</h3>
              </div>
              <button onClick={() => setViewingModule(null)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-700">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <strong className="text-slate-400 block text-[9px] uppercase">Department</strong>
                  {viewingModule.mod.department}
                </div>
                <div>
                  <strong className="text-slate-400 block text-[9px] uppercase">Level</strong>
                  {viewingModule.mod.level}
                </div>
                <div>
                  <strong className="text-slate-400 block text-[9px] uppercase">Duration</strong>
                  {viewingModule.mod.duration_hours} hrs
                </div>
                <div>
                  <strong className="text-slate-400 block text-[9px] uppercase">Passing Score</strong>
                  {viewingModule.mod.passing_score_pct}%
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-1">Learning Objectives</h4>
                <p className="text-slate-600 leading-relaxed">{viewingModule.mod.learning_objectives}</p>
              </div>

              {viewingModule.mod.syllabus && viewingModule.mod.syllabus.length > 0 && (
                <div>
                  <h4 className="font-bold text-slate-900 mb-2">Course Syllabus</h4>
                  <div className="space-y-2">
                    {viewingModule.mod.syllabus.map((s) => (
                      <div
                        key={s.chapter}
                        className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex items-start gap-2.5"
                      >
                        <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-800 font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                          {s.chapter}
                        </span>
                        <div>
                          <div className="font-bold text-slate-800">
                            {s.title} <span className="text-[10px] text-slate-400 font-normal">({s.duration_mins} mins)</span>
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">{s.summary}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className="font-bold text-slate-900 mb-1">Lesson Content &amp; SOP Guidelines</h4>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 whitespace-pre-wrap leading-relaxed text-slate-700">
                  {viewingModule.mod.lesson_content}
                </div>
              </div>

              <div className="text-[11px] text-slate-500">
                <strong>Policy Reference:</strong> {viewingModule.mod.policy_reference}
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              {viewingModule.enrollmentId && (
                <button
                  onClick={() => {
                    const { mod, enrollmentId } = viewingModule;
                    setViewingModule(null);
                    if (enrollmentId) handleOpenQuiz(enrollmentId, mod.id);
                  }}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition"
                >
                  <i className="fa-solid fa-pen-to-square mr-1" /> Take Assessment Quiz
                </button>
              )}
              <button
                onClick={() => setViewingModule(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Material Reader */}
      {viewingMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono">
                  {viewingMaterial.material_code || 'MAT-DOC'}
                </span>
                <h3 className="font-bold text-sm sm:text-base truncate">{viewingMaterial.title}</h3>
              </div>
              <button onClick={() => setViewingMaterial(null)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-700">
              <p className="text-slate-600 italic">{viewingMaterial.summary}</p>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 whitespace-pre-wrap leading-relaxed">
                {viewingMaterial.content}
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <a
                href={`/api/v1/training/materials/${viewingMaterial.id}/export-html`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition"
              >
                <i className="fa-solid fa-print mr-1" /> Printable HTML
              </a>
              <button
                onClick={() => setViewingMaterial(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Quiz Taker */}
      {quizTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSubmitQuiz}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base">
                {quizTarget.mod.module_code} &mdash; Assessment Quiz
              </h3>
              <button type="button" onClick={() => setQuizTarget(null)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {quizResult ? (
                <div
                  className={`p-4 rounded-xl border ${quizResult.passed
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                >
                  <div className="font-bold text-sm mb-1">
                    {quizResult.passed ? 'Assessment Passed!' : 'Assessment Not Passed'} ({quizResult.score_pct}%)
                  </div>
                  <p>{quizResult.feedback}</p>
                  {quizResult.certificate_id && (
                    <a
                      href={`/api/v1/training/certificates/${quizResult.certificate_id}/html`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 mt-3 px-3.5 py-1.5 bg-blue-600 text-white rounded-lg font-bold"
                    >
                      <i className="fa-solid fa-certificate" /> View Certificate ({quizResult.certificate_id})
                    </a>
                  )}
                </div>
              ) : !quizTarget.mod.quiz || quizTarget.mod.quiz.length === 0 ? (
                <div className="p-4 bg-slate-50 text-slate-600 rounded-lg text-center">
                  This course does not require a scored quiz. Click Submit to record completion.
                </div>
              ) : (
                quizTarget.mod.quiz.map((q, qIdx) => (
                  <div key={qIdx} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                    <div className="font-bold text-slate-800">
                      Question {qIdx + 1}: {q.question}
                    </div>
                    <div className="space-y-1.5 pl-2">
                      {q.options.map((opt, optIdx) => (
                        <label
                          key={optIdx}
                          className="flex items-center gap-2 text-slate-700 cursor-pointer p-1.5 rounded hover:bg-slate-100"
                        >
                          <input
                            type="radio"
                            name={`q_${qIdx}`}
                            checked={quizAnswers[qIdx] === optIdx}
                            onChange={() => setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))}
                            required
                            className="text-amber-600 focus:ring-amber-500"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuizTarget(null)}
                className="px-4 py-1.5 text-slate-600 hover:bg-slate-200 rounded-lg text-xs font-bold transition"
              >
                Close
              </button>
              {!quizResult && (
                <button
                  type="submit"
                  disabled={submittingQuiz}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition disabled:opacity-50"
                >
                  {submittingQuiz ? 'Evaluating...' : 'Submit Assessment'}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Modal: My Probation & Certificates */}
      {summaryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                <i className="fa-solid fa-id-badge text-cyan-400" /> My Probation Clearance &amp; Certificates
              </h3>
              <button onClick={() => setSummaryModalOpen(false)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {loadingSummary || !employeeSummary ? (
                <div className="text-center py-8 text-slate-500">
                  <i className="fa-solid fa-spinner fa-spin text-cyan-600 mr-2" /> Loading summary...
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Hours Completed</div>
                      <div className="text-lg font-black text-amber-600 font-mono">
                        {employeeSummary.total_hours_completed.toFixed(1)} hrs
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Min Required</div>
                      <div className="text-lg font-black text-slate-800 font-mono">
                        {employeeSummary.min_required_hours} hrs
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Completed</div>
                      <div className="text-lg font-black text-emerald-600 font-mono">
                        {employeeSummary.total_completed} / {employeeSummary.total_enrolled}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Probation Status</div>
                      <div className="text-xs font-bold text-blue-700 mt-1">{employeeSummary.compliance_status}</div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-slate-800 mb-2">Issued Statutory Certificates</h4>
                    <div className="space-y-2">
                      {employeeSummary.enrollments.filter((e) => e.certificate_id).length === 0 ? (
                        <div className="p-4 bg-slate-50 text-slate-400 text-center rounded-xl border border-dashed border-slate-200">
                          No certificates issued yet. Complete mandatory modules with &ge; 80% score.
                        </div>
                      ) : (
                        employeeSummary.enrollments
                          .filter((e) => e.certificate_id)
                          .map((c) => (
                            <div
                              key={c.id}
                              className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                            >
                              <div>
                                <span className="font-mono text-[10px] text-amber-700 font-bold">{c.certificate_id}</span>
                                <div className="font-bold text-slate-800">{c.module_title}</div>
                                <div className="text-[10px] text-slate-400">
                                  Score: {c.score_pct}% &bull; Completed:{' '}
                                  {c.completed_at ? new Date(c.completed_at).toLocaleDateString() : '--'}
                                </div>
                              </div>
                              <a
                                href={`/api/v1/training/certificates/${c.certificate_id}/html`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shrink-0"
                              >
                                <i className="fa-solid fa-print" /> Certificate
                              </a>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSummaryModalOpen(false)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-bold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add Material */}
      {addMaterialOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateMaterial}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                <i className="fa-solid fa-plus-circle text-emerald-400" /> Add Training Material &amp; Playbook
              </h3>
              <button type="button" onClick={() => setAddMaterialOpen(false)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Material Title *</label>
                <input
                  required
                  value={materialForm.title}
                  onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  placeholder="e.g., Zero-Trust API & Vault Onboarding Playbook"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department</label>
                <select
                  value={materialForm.department}
                  onChange={(e) => setMaterialForm({ ...materialForm, department: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  {DEPARTMENTS.filter((d) => d !== 'All').map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Document Type</label>
                <select
                  value={materialForm.doc_type}
                  onChange={(e) => setMaterialForm({ ...materialForm, doc_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  <option value="HANDBOOK">HANDBOOK</option>
                  <option value="PLAYBOOK">PLAYBOOK</option>
                  <option value="RUNBOOK">RUNBOOK</option>
                  <option value="LAB GUIDE">LAB GUIDE</option>
                  <option value="CHEATSHEET">CHEATSHEET</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Category</label>
                <input
                  value={materialForm.category}
                  onChange={(e) => setMaterialForm({ ...materialForm, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Reading Time (mins)</label>
                <input
                  type="number"
                  min={5}
                  value={materialForm.reading_time_mins}
                  onChange={(e) => setMaterialForm({ ...materialForm, reading_time_mins: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Executive Summary *</label>
                <input
                  required
                  value={materialForm.summary}
                  onChange={(e) => setMaterialForm({ ...materialForm, summary: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  placeholder="Concise summary of the playbook or handbook..."
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Full Content *</label>
                <textarea
                  required
                  rows={5}
                  value={materialForm.content}
                  onChange={(e) => setMaterialForm({ ...materialForm, content: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  placeholder="Detailed SOP steps, guidelines, and reference links..."
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddMaterialOpen(false)}
                className="px-4 py-1.5 text-slate-600 hover:bg-slate-200 rounded-lg text-xs font-bold transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMaterial}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition disabled:opacity-50"
              >
                {savingMaterial ? 'Publishing...' : 'Publish Material'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Create Module */}
      {createModuleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateModule}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                <i className="fa-solid fa-book-medical text-blue-400" /> Create Training Course Module
              </h3>
              <button type="button" onClick={() => setCreateModuleOpen(false)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Module Title *</label>
                <input
                  required
                  value={moduleForm.title}
                  onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  placeholder="e.g., ISO 27001:2022 & CERT-In Incident Response"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Curriculum Track</label>
                <select
                  value={moduleForm.track_id}
                  onChange={(e) => setModuleForm({ ...moduleForm, track_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  <option value="">General / Unassigned</option>
                  {(tracks.length > 0 ? tracks : overview?.tracks || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.track_code} &mdash; {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Department</label>
                <select
                  value={moduleForm.department}
                  onChange={(e) => setModuleForm({ ...moduleForm, department: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                >
                  {DEPARTMENTS.filter((d) => d !== 'All').map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Duration (Hours)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  value={moduleForm.duration_hours}
                  onChange={(e) => setModuleForm({ ...moduleForm, duration_hours: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Passing Score (%)</label>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={moduleForm.passing_score_pct}
                  onChange={(e) => setModuleForm({ ...moduleForm, passing_score_pct: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Learning Objectives *</label>
                <input
                  required
                  value={moduleForm.learning_objectives}
                  onChange={(e) => setModuleForm({ ...moduleForm, learning_objectives: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Lesson Content *</label>
                <textarea
                  required
                  rows={4}
                  value={moduleForm.lesson_content}
                  onChange={(e) => setModuleForm({ ...moduleForm, lesson_content: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-2">
                <input
                  id="trn-mod-mandatory"
                  type="checkbox"
                  checked={moduleForm.is_mandatory}
                  onChange={(e) => setModuleForm({ ...moduleForm, is_mandatory: e.target.checked })}
                />
                <label htmlFor="trn-mod-mandatory" className="font-semibold text-slate-700">
                  Mandatory for New Joinee Probation Clearance
                </label>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateModuleOpen(false)}
                className="px-4 py-1.5 text-slate-600 hover:bg-slate-200 rounded-lg text-xs font-bold transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingModule}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition disabled:opacity-50"
              >
                {savingModule ? 'Creating...' : 'Create Module'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default TrainingView;
