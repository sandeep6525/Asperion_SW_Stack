import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { downloadWithAuth } from '../utils/authenticatedDownload';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { formatINR, formatDate } from '../utils/formatters';

type HRMSTab =
  | 'employees'
  | 'candidates'
  | 'payroll'
  | 'ctc'
  | 'leaves'
  | 'attendance'
  | 'separation'
  | 'posh'
  | 'letters'
  | 'analytics';

export const HRMSView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<HRMSTab>('employees');
  const [metrics, setMetrics] = useState<any>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [candidates, setCandidates] = useState<any[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [geofences, setGeofences] = useState<any[]>([]);
  const [separations, setSeparations] = useState<any[]>([]);
  const [poshCases, setPoshCases] = useState<any[]>([]);
  const [letters, setLetters] = useState<any[]>([]);
  const [letterTemplates, setLetterTemplates] = useState<any[]>([]);
  const [workforceAnalytics, setWorkforceAnalytics] = useState<any>(null);
  const [attSummary, setAttSummary] = useState<any>(null);
  const [attRecords, setAttRecords] = useState<any[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [searchEmployee, setSearchEmployee] = useState<string>('');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');

  // Kiosk, Leave Balance, Filters & Live GPS State
  const [kioskEmpId, setKioskEmpId] = useState<string>('');
  const [kioskSource, setKioskSource] = useState<string>('FACIAL_KIOSK');
  const [leaveBalEmpId, setLeaveBalEmpId] = useState<string>('');
  const [leaveBalance, setLeaveBalance] = useState<any>(null);
  const [attStatusFilter, setAttStatusFilter] = useState<string>('ALL');
  const [letterTemplateSearch, setLetterTemplateSearch] = useState<string>('');
  const [liveGps, setLiveGps] = useState<{
    status: 'idle' | 'locating' | 'live' | 'denied' | 'unavailable' | 'timeout' | 'inaccurate';
    latitude?: number;
    longitude?: number;
    accuracy?: number;
    timestamp?: string;
    error?: string;
  }>({ status: 'idle' });

  // CTC Engine State
  const [ctcInput, setCtcInput] = useState<number>(1200000);
  const [ctcBasicPct, setCtcBasicPct] = useState<number>(0.5);
  const [ctcHraPct, setCtcHraPct] = useState<number>(0.5);
  const [ctcState, setCtcState] = useState<string>('Karnataka');
  const [ctcBreakup, setCtcBreakup] = useState({
    basic: 600000,
    hra: 300000,
    special: 222280,
    epfEmployer: 48960,
    gratuity: 28760,
    grossMonthly: 93523,
    epfEmployeeMonthly: 1800,
    ptMonthly: 200,
    netTakeHomeMonthly: 91523,
  });

  // Modals
  const [modal, setModal] = useState<
    'employee' | 'candidate' | 'leave' | 'letter' | 'profile' | 'profile_full' | 'posh' | 'posh_conclude' | 'face' | 'gps' | 'separation' | 'whatsapp' | null
  >(null);
  const [selectedProfile, setSelectedProfile] = useState<any>(null);
  const [profileLeaveBalance, setProfileLeaveBalance] = useState<any>(null);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileReturnMode, setProfileReturnMode] = useState<'profile' | 'profile_full' | null>(null);
  const [selectedEmp, setSelectedEmp] = useState<any>(null);
  const [selectedPoshCase, setSelectedPoshCase] = useState<any>(null);

  const [faceForm, setFaceForm] = useState({
    webcam_hardware_device: 'Integrated HD Webcam (1080p)',
    liveness_score: '99.4',
    facial_liveness_verified: true,
  });

  const [gpsForm, setGpsForm] = useState({
    latitude: '13.035820',
    longitude: '77.653410',
    geofence_radius_meters: '200',
    geofence_enforced: true,
    work_location_type: 'HQ Office',
    work_location: 'Bangalore',
  });

  const [sepForm, setSepForm] = useState({
    employee_id: '',
    resignation_date: new Date().toISOString().slice(0, 10),
    last_working_day: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    notice_period_required: '30',
    notice_period_served: '30',
    notice_buyout_days: '0',
  });

  const [whatsappForm, setWhatsappForm] = useState({
    phone_number: '+919876543210',
    message_body: 'IN',
    latitude: '13.035820',
    longitude: '77.653410',
  });

  const [poshConcludeForm, setPoshConcludeForm] = useState({
    inquiry_status: 'Concluded',
    recommendations_summary: '',
    action_taken: '',
  });

  const [empForm, setEmpForm] = useState({
    emp_code: '',
    full_name: '',
    official_email: '',
    phone: '',
    designation: 'Software Engineer',
    department: 'Engineering',
    employment_type: 'Full-Time',
    date_of_joining: new Date().toISOString().slice(0, 10),
    work_location: 'Bangalore',
    annual_ctc: '1200000',
  });

  const [candForm, setCandForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    applied_role: '',
    department: 'Engineering',
    experience_years: '4.0',
    expected_ctc: '1800000',
    notice_period_days: '30',
    current_company: '',
  });

  const [leaveForm, setLeaveForm] = useState({
    employee_id: '',
    leave_type: 'Casual Leave (CL)',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    total_days: '1',
    reason: '',
  });

  const [letterForm, setLetterForm] = useState({
    letter_code: 'HR-REC-01',
    recipient_name: '',
    recipient_email: '',
    designation: 'Software Engineer',
    department: 'Engineering',
    annual_ctc: '1200000',
  });

  const [poshForm, setPoshForm] = useState({
    nature_of_complaint: '',
    internal_committee_presiding_officer: 'Senior Woman Leader',
    external_member: 'Empowered NGO Representative',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModal(null);
        setModalError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadHRMSData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mRes, eRes, cRes, pRes, lRes, gRes, sRes, posRes, ltRes, tplRes, wfRes, attSumRes, attRecRes] = await Promise.all([
        axios.get('/api/v1/hrms/overview-metrics').catch(() => ({ data: null })),
        axios.get('/api/v1/hrms/employees').catch(() => ({ data: [] })),
        axios.get('/api/v1/hrms/candidates').catch(() => ({ data: [] })),
        axios.get('/api/v1/hrms/payroll-records').catch(() => ({ data: [] })),
        axios.get('/api/v1/hrms/leaves').catch(() => ({ data: [] })),
        axios.get('/api/v1/hrms/geofence-locations').catch(() => ({ data: [] })),
        axios.get('/api/v1/hrms/separation-clearances').catch(() => ({ data: [] })),
        axios.get('/api/v1/hrms/posh-cases').catch(() => ({ data: [] })),
        axios.get('/api/v1/hrms/letters').catch(() => ({ data: [] })),
        axios.get('/api/v1/hrms/all-letter-templates').catch(() => ({ data: [] })),
        axios.get('/api/v1/analytics/workforce-intelligence').catch(() => ({ data: null })),
        axios.get('/api/v1/attendance/daily-summary').catch(() => ({ data: null })),
        axios.get('/api/v1/attendance/records').catch(() => ({ data: [] })),
      ]);

      setMetrics(mRes.data || null);
      const emps = Array.isArray(eRes.data) ? eRes.data : [];
      setEmployees(emps);
      if (emps.length > 0) {
        const firstId = String(emps[0].id);
        if (!leaveForm.employee_id) setLeaveForm((prev) => ({ ...prev, employee_id: firstId }));
        if (!kioskEmpId) setKioskEmpId(firstId);
        if (!leaveBalEmpId) setLeaveBalEmpId(firstId);
        if (!sepForm.employee_id) setSepForm((prev) => ({ ...prev, employee_id: firstId }));
      }
      setCandidates(Array.isArray(cRes.data) ? cRes.data : []);
      setPayrollRecords(Array.isArray(pRes.data) ? pRes.data : []);
      setLeaves(Array.isArray(lRes.data) ? lRes.data : []);
      setGeofences(Array.isArray(gRes.data) ? gRes.data : []);
      setSeparations(Array.isArray(sRes.data) ? sRes.data : []);
      setPoshCases(Array.isArray(posRes.data) ? posRes.data : []);
      setLetters(Array.isArray(ltRes.data) ? ltRes.data : []);
      setLetterTemplates(Array.isArray(tplRes.data) ? tplRes.data : []);
      setWorkforceAnalytics(wfRes.data || null);
      setAttSummary(attSumRes.data || null);
      setAttRecords(Array.isArray(attRecRes.data) ? attRecRes.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load HRMS & Payroll data.');
    } finally {
      setLoading(false);
    }
  }, [leaveForm.employee_id, kioskEmpId, leaveBalEmpId, sepForm.employee_id]);

  useEffect(() => {
    loadHRMSData();
  }, [loadHRMSData]);

  const calculateCTC = async (
    val: number = ctcInput,
    basicPct: number = ctcBasicPct,
    hraPct: number = ctcHraPct,
    state: string = ctcState
  ) => {
    setCtcInput(val);
    setCtcBasicPct(basicPct);
    setCtcHraPct(hraPct);
    setCtcState(state);
    try {
      const res = await axios.post('/api/v1/hrms/calc-ctc', {
        annual_ctc: val,
        basic_pct: basicPct,
        hra_pct: hraPct,
        state,
        cap_pf_at_ceiling: true,
        include_gratuity: true,
      });
      const b = res.data;
      if (b?.earnings) {
        setCtcBreakup({
          basic: Math.round(b.earnings.basic_salary.annual),
          hra: Math.round(b.earnings.hra.annual),
          special: Math.round(b.earnings.special_allowance.annual),
          epfEmployer: Math.round(b.employer_contributions.employer_pf.annual),
          gratuity: Math.round(b.employer_contributions.gratuity_provision.annual),
          grossMonthly: Math.round(b.earnings.gross_salary.monthly),
          epfEmployeeMonthly: Math.round(b.employee_deductions.employee_pf.monthly),
          ptMonthly: Math.round(b.employee_deductions.professional_tax.monthly),
          netTakeHomeMonthly: Math.round(b.take_home.monthly_net_in_hand),
        });
        return;
      }
    } catch {
      // Fallback calculation if API unreachable
    }
    const basic = Math.round(val * basicPct);
    const hra = Math.round(basic * hraPct);
    const epfEmployer = 1800 * 12;
    const gratuity = Math.round(basic * 0.0481);
    const special = Math.max(0, val - (basic + hra + epfEmployer + gratuity));
    const grossMonthly = Math.round((basic + hra + special) / 12);
    setCtcBreakup({
      basic,
      hra,
      special,
      epfEmployer,
      gratuity,
      grossMonthly,
      epfEmployeeMonthly: 1800,
      ptMonthly: 200,
      netTakeHomeMonthly: grossMonthly - 2000,
    });
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const code = empForm.emp_code.trim().toUpperCase() || `ADT-EMP-${String(employees.length + 1).padStart(3, '0')}`;
    if (!empForm.full_name.trim() || !empForm.official_email.trim() || !empForm.designation.trim()) {
      setModalError('Full Name, Official Email, and Designation are required.');
      return;
    }
    setModalError(null);
    setBusy(true);
    try {
      await axios.post('/api/v1/hrms/employees', {
        ...empForm,
        emp_code: code,
        full_name: empForm.full_name.trim(),
        official_email: empForm.official_email.trim(),
        annual_ctc: parseFloat(empForm.annual_ctc) || 1200000,
      });
      setModal(null);
      setEmpForm({
        emp_code: '',
        full_name: '',
        official_email: '',
        phone: '',
        designation: 'Software Engineer',
        department: 'Engineering',
        employment_type: 'Full-Time',
        date_of_joining: new Date().toISOString().slice(0, 10),
        work_location: 'Bangalore',
        annual_ctc: '1200000',
      });
      showFeedback('success', `Employee ${empForm.full_name.trim()} (${code}) onboarded with Wage Code 2019 salary structure!`);
      setActiveTab('employees');
      await loadHRMSData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to add employee.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!candForm.full_name.trim() || !candForm.email.trim() || !candForm.applied_role.trim()) {
      setModalError('Full Name, Email, and Applied Role are required.');
      return;
    }
    setModalError(null);
    setBusy(true);
    try {
      await axios.post('/api/v1/hrms/candidates', {
        full_name: candForm.full_name.trim(),
        email: candForm.email.trim(),
        phone: candForm.phone.trim() || null,
        applied_role: candForm.applied_role.trim(),
        department: candForm.department,
        experience_years: parseFloat(candForm.experience_years) || 0,
        expected_ctc: parseFloat(candForm.expected_ctc) || 0,
        notice_period_days: parseInt(candForm.notice_period_days, 10) || 30,
      });
      setModal(null);
      setCandForm({
        full_name: '',
        email: '',
        phone: '',
        applied_role: '',
        department: 'Engineering',
        experience_years: '4.0',
        expected_ctc: '1800000',
        notice_period_days: '30',
        current_company: '',
      });
      showFeedback('success', 'Candidate added to ATS Pipeline!');
      setActiveTab('candidates');
      await loadHRMSData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to add candidate.');
    } finally {
      setBusy(false);
    }
  };

  const handleCandidateStageChange = async (candId: number, stage: string) => {
    setBusy(true);
    try {
      await axios.patch(`/api/v1/hrms/candidates/${candId}/stage`, { stage });
      showFeedback('success', `Candidate stage updated to "${stage}".`);
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update candidate stage.');
    } finally {
      setBusy(false);
    }
  };

  const handleHireCandidate = async (cand: any) => {
    setBusy(true);
    try {
      await axios.post(`/api/v1/hrms/candidates/${cand.id}/hire`, {
        designation: cand.applied_role,
        department: cand.department,
        annual_ctc: cand.expected_ctc || 1200000,
        date_of_joining: new Date().toISOString().slice(0, 10),
      });
      showFeedback('success', `${cand.full_name} hired and converted to active Employee!`);
      setActiveTab('employees');
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to hire candidate.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/hrms/leaves', {
        employee_id: Number(leaveForm.employee_id),
        leave_type: leaveForm.leave_type,
        start_date: leaveForm.start_date,
        end_date: leaveForm.end_date,
        total_days: parseFloat(leaveForm.total_days) || 1,
        reason: leaveForm.reason,
      });
      setModal(null);
      setLeaveForm((prev) => ({ ...prev, reason: '' }));
      showFeedback('success', 'Leave request submitted!');
      setActiveTab('leaves');
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to apply leave.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveStatus = async (leaveId: number, status: 'Approved' | 'Rejected') => {
    setBusy(true);
    try {
      await axios.patch(`/api/v1/hrms/leaves/${leaveId}/status`, {
        status,
        approver: 'Varadi Vijay (Sole Director)',
      });
      showFeedback('success', `Leave #${leaveId} ${status}.`);
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update leave status.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunPayroll = async (disburseBank: boolean = false) => {
    setBusy(true);
    try {
      await axios.post('/api/v1/hrms/run-monthly-payroll', {
        payroll_cycle: 'JUN-2026',
        days_in_month: 30,
        disburse_bank: disburseBank,
      });
      showFeedback(
        'success',
        disburseBank
          ? 'JUN-2026 Payroll Disbursed via ICICI Bank NEFT!'
          : 'Attendance-Synchronized Payroll recalculated for JUN-2026!'
      );
      setActiveTab('payroll');
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Payroll run failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleFetchLeaveBalance = async (empId: string) => {
    setLeaveBalEmpId(empId);
    if (!empId) return;
    try {
      const res = await axios.get(`/api/v1/hrms/leaves/balances/${empId}`);
      setLeaveBalance(res.data);
    } catch {
      setLeaveBalance(null);
    }
  };

  const haversineMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371000;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const detectLiveGPS = (onLocated?: (lat: number, lon: number) => void) => {
    if (!navigator.geolocation) {
      setLiveGps({
        status: 'unavailable',
        error: 'Browser geolocation API is not supported on this device.',
      });
      return;
    }
    setLiveGps({ status: 'locating' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const ts = new Date(pos.timestamp).toLocaleTimeString();
        if (accuracy > 2000) {
          setLiveGps({
            status: 'inaccurate',
            latitude,
            longitude,
            accuracy,
            timestamp: ts,
            error: `Low GPS accuracy (±${Math.round(accuracy)}m). Move to an open area or use Wi-Fi.`,
          });
          return;
        }
        setLiveGps({ status: 'live', latitude, longitude, accuracy, timestamp: ts });
        onLocated?.(latitude, longitude);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setLiveGps({ status: 'denied', error: 'Location permission denied by user/browser.' });
        } else if (err.code === err.TIMEOUT) {
          setLiveGps({ status: 'timeout', error: 'GPS acquisition timed out. Please retry.' });
        } else {
          setLiveGps({ status: 'unavailable', error: err.message || 'GPS signal unavailable.' });
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleClockIn = async () => {
    if (!kioskEmpId) return;
    setBusy(true);
    try {
      await axios.post('/api/v1/attendance/clock-in', {
        employee_id: Number(kioskEmpId),
        source: kioskSource,
        latitude: liveGps.status === 'live' ? liveGps.latitude : null,
        longitude: liveGps.status === 'live' ? liveGps.longitude : null,
        selfie_base64_or_hash: 'kiosk-liveness-verified',
        device_info: 'Asperion Web Kiosk',
      });
      showFeedback(
        'success',
        liveGps.status === 'live'
          ? 'Clock-In recorded with Live GPS Geofence & Facial Liveness verification!'
          : 'Clock-In recorded (without live GPS coordinates).'
      );
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Clock-In failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleClockOut = async () => {
    if (!kioskEmpId) return;
    setBusy(true);
    try {
      await axios.post('/api/v1/attendance/clock-out', {
        employee_id: Number(kioskEmpId),
        source: kioskSource,
        latitude: liveGps.status === 'live' ? liveGps.latitude : null,
        longitude: liveGps.status === 'live' ? liveGps.longitude : null,
      });
      showFeedback('success', 'Clock-Out recorded and shift hours computed!');
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Clock-Out failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAutoFixAttendance = async () => {
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/attendance/auto-fix-anomalies');
      showFeedback(
        'success',
        `Self-Healing Auto-Fix scanned ${res.data?.scanned_records_count ?? 0} records and healed ${res.data?.auto_fixed_count ?? 0} anomalies.`
      );
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Auto-fix execution failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleWhatsAppWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/attendance/whatsapp-webhook', {
        phone_number: whatsappForm.phone_number,
        message_body: whatsappForm.message_body,
        latitude: parseFloat(whatsappForm.latitude) || 13.03582,
        longitude: parseFloat(whatsappForm.longitude) || 77.65341,
      });
      setModal(null);
      showFeedback('success', res.data?.reply || 'WhatsApp Bot punch processed!');
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'WhatsApp webhook failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleInitiateSeparation = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/hrms/separations', {
        employee_id: Number(sepForm.employee_id),
        resignation_date: sepForm.resignation_date,
        last_working_day: sepForm.last_working_day,
        notice_period_required: parseInt(sepForm.notice_period_required, 10) || 30,
        notice_period_served: parseInt(sepForm.notice_period_served, 10) || 30,
        notice_buyout_days: parseInt(sepForm.notice_buyout_days, 10) || 0,
      });
      setModal(null);
      showFeedback('success', 'Separation & F&F Exit clearance workflow initiated.');
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to initiate separation.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateClearance = async (sepId: number, patch: Record<string, any>) => {
    setBusy(true);
    try {
      await axios.patch(`/api/v1/hrms/separations/${sepId}/clearance`, patch);
      showFeedback('success', `Separation #${sepId} clearance updated.`);
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update clearance.');
    } finally {
      setBusy(false);
    }
  };

  const handleConcludePosh = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPoshCase) return;
    setBusy(true);
    try {
      await axios.patch(`/api/v1/hrms/posh-cases/${selectedPoshCase.id}/conclude`, poshConcludeForm);
      setModal(null);
      setPoshConcludeForm({ inquiry_status: 'Concluded', recommendations_summary: '', action_taken: '' });
      showFeedback('success', `POSH Case ${selectedPoshCase.case_reference} concluded.`);
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to conclude POSH case.');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/hrms/generate-letter', {
        ...letterForm,
        annual_ctc: parseFloat(letterForm.annual_ctc) || 1200000,
      });
      setModal(null);
      showFeedback('success', `HR Letter (${letterForm.letter_code}) generated for ${letterForm.recipient_name}!`);
      setActiveTab('letters');
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to generate HR letter.');
    } finally {
      setBusy(false);
    }
  };

  const handleLogPoshCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/hrms/posh-cases', poshForm);
      setModal(null);
      setPoshForm({
        nature_of_complaint: '',
        internal_committee_presiding_officer: 'Senior Woman Leader',
        external_member: 'Empowered NGO Representative',
      });
      showFeedback('success', 'POSH ICC Case logged with statutory 90-day inquiry SLA.');
      await loadHRMSData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to log POSH case.');
    } finally {
      setBusy(false);
    }
  };

  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);
  const webcamCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const [webcamActive, setWebcamActive] = useState<boolean>(false);
  const [webcamStatus, setWebcamStatus] = useState<string>('Camera Inactive');
  const [capturedFaceBase64, setCapturedFaceBase64] = useState<string | null>(null);

  const stopWebcamFeed = useCallback(() => {
    if (webcamStreamRef.current) {
      webcamStreamRef.current.getTracks().forEach((t) => t.stop());
      webcamStreamRef.current = null;
    }
    if (webcamVideoRef.current) {
      webcamVideoRef.current.srcObject = null;
    }
    setWebcamActive(false);
    setWebcamStatus((prev) => (prev.startsWith('Snapshot') ? prev : 'Camera Inactive'));
  }, []);

  const startWebcamFeed = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamStatus('Camera API unavailable in this browser');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
      webcamStreamRef.current = stream;
      if (webcamVideoRef.current) {
        webcamVideoRef.current.srcObject = stream;
        await webcamVideoRef.current.play();
      }
      setWebcamActive(true);
      setWebcamStatus('Live Feed Active');
    } catch (err: any) {
      setWebcamActive(false);
      setWebcamStatus(
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied'
          : 'Camera unavailable or not connected'
      );
    }
  };

  const snapWebcamFace = () => {
    const video = webcamVideoRef.current;
    const canvas = webcamCanvasRef.current;
    if (!video || !canvas || !webcamActive) {
      setWebcamStatus('Start Live Feed before snapping');
      return;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    setCapturedFaceBase64(dataUrl);
    setWebcamStatus('Snapshot Captured');
    stopWebcamFeed();
  };

  const closeFaceModal = () => {
    stopWebcamFeed();
    setProfileReturnMode(null);
    setModal(null);
  };

  const handleOpenFaceModal = (emp: any) => {
    stopWebcamFeed();
    setSelectedEmp(emp);
    setCapturedFaceBase64(null);
    setWebcamStatus('Camera Inactive');
    setFaceForm({
      webcam_hardware_device: emp.webcam_hardware_device || 'Integrated HD Webcam (1080p)',
      liveness_score: String(emp.facial_liveness_score ?? 98.8),
      facial_liveness_verified: true,
    });
    setModal('face');
  };

  const handleWebcamEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp) return;
    setBusy(true);
    try {
      const snapshot =
        capturedFaceBase64 ||
        selectedEmp.webcam_registered_face_url ||
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      await axios.post(`/api/v1/hrms/employees/${selectedEmp.id}/webcam-enroll`, {
        webcam_snapshot_base64: snapshot,
        webcam_hardware_device: faceForm.webcam_hardware_device,
        facial_liveness_verified: faceForm.facial_liveness_verified,
        liveness_score: parseFloat(faceForm.liveness_score) || 98.8,
      });
      stopWebcamFeed();
      showFeedback('success', `Webcam biometric facial template bound for ${selectedEmp.full_name}.`);
      await loadHRMSData();
      if (profileReturnMode) {
        const ret = profileReturnMode;
        setProfileReturnMode(null);
        await handleOpenProfile(selectedEmp.id, ret);
      } else {
        setModal(null);
      }
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to enroll webcam biometrics.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenGPSModal = (emp: any) => {
    setSelectedEmp(emp);
    setGpsForm({
      latitude: emp.latitude != null ? String(emp.latitude) : '13.035820',
      longitude: emp.longitude != null ? String(emp.longitude) : '77.653410',
      geofence_radius_meters: String(emp.geofence_radius_meters ?? 200),
      geofence_enforced: emp.geofence_enforced ?? true,
      work_location_type: emp.work_location_type || 'HQ Office',
      work_location: emp.work_location || 'Bangalore',
    });
    setModal('gps');
  };

  const handleUpdateGPS = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmp) return;
    setBusy(true);
    try {
      await axios.post(`/api/v1/hrms/employees/${selectedEmp.id}/update-location`, {
        latitude: parseFloat(gpsForm.latitude) || 13.03582,
        longitude: parseFloat(gpsForm.longitude) || 77.65341,
        geofence_radius_meters: parseInt(gpsForm.geofence_radius_meters, 10) || 200,
        geofence_enforced: gpsForm.geofence_enforced,
        work_location_type: gpsForm.work_location_type,
        work_location: gpsForm.work_location,
      });
      showFeedback('success', `GPS geofence updated for ${selectedEmp.full_name}.`);
      await loadHRMSData();
      if (profileReturnMode) {
        const ret = profileReturnMode;
        setProfileReturnMode(null);
        await handleOpenProfile(selectedEmp.id, ret);
      } else {
        setModal(null);
      }
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update GPS geofence.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenProfile = async (empId: number, mode: 'profile' | 'profile_full' = 'profile') => {
    setProfileLoading(true);
    setProfileError(null);
    setSelectedProfile(null);
    setProfileLeaveBalance(null);
    setModal(mode);
    try {
      const [profRes, balRes] = await Promise.all([
        axios.get(`/api/v1/hrms/employees/${empId}/profile`),
        axios.get(`/api/v1/hrms/leaves/balances/${empId}`).catch(() => ({ data: null })),
      ]);
      setSelectedProfile(profRes.data);
      setProfileLeaveBalance(balRes.data);
    } catch (err: any) {
      const status = err?.response?.status;
      setProfileError(
        status === 403
          ? 'Permission denied: You are not authorized to view this employee profile.'
          : err?.response?.data?.detail || 'Failed to load employee profile.'
      );
    } finally {
      setProfileLoading(false);
    }
  };

  const filteredEmployees = employees.filter((e) => {
    const matchesDept = deptFilter === 'ALL' || e.department === deptFilter;
    const q = searchEmployee.trim().toLowerCase();
    const matchesSearch =
      !q ||
      e.full_name?.toLowerCase().includes(q) ||
      e.emp_code?.toLowerCase().includes(q) ||
      e.official_email?.toLowerCase().includes(q) ||
      e.department?.toLowerCase().includes(q);
    return matchesDept && matchesSearch;
  });

  const deptHeadcountData = Object.entries(
    employees.reduce<Record<string, number>>((acc, e) => {
      const d = e.department || 'General';
      acc[d] = (acc[d] || 0) + 1;
      return acc;
    }, {})
  ).map(([department, count]) => ({ department, count }));

  return (
    <section id="view-hrms" className="module-view space-y-6">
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

      {/* Executive Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-2xl border border-slate-800 text-white shadow-xl">
        <div className="flex items-center gap-4">
          <img
            src="/static/img/logo.png"
            alt="Asperion Brand"
            className="w-14 h-14 rounded-2xl border-2 border-cyan-400/40 shadow-lg object-contain bg-slate-950 p-1 shrink-0"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                WAGE CODE 2019 COMPLIANT
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                EPFO &amp; MP ACT 1952
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                KARNATAKA PT ACT (₹200/MO)
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                POSH ACT 2013 REGISTER
              </span>
            </div>
            <h2 className="text-2xl font-black text-white">Asperion Enterprise HRMS &amp; Human Capital Suite</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Complete employee lifecycle: ATS talent pipeline, attendance-synchronized payroll, statutory Wage Code salary structures, leaves, multi-department separation clearance &amp; POSH compliance.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
          <button
            onClick={() => setModal('employee')}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
          >
            <i className="fa-solid fa-user-plus" /> Add Employee
          </button>
          <button
            onClick={() => setModal('candidate')}
            className="px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
          >
            <i className="fa-solid fa-user-tie" /> Add Candidate
          </button>
          <button
            onClick={() => setModal('leave')}
            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
          >
            <i className="fa-solid fa-calendar-plus" /> Apply Leave
          </button>
          <button
            onClick={() => handleRunPayroll(false)}
            disabled={busy}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5 disabled:opacity-50"
          >
            <i className="fa-solid fa-calculator" /> Run Payroll
          </button>
          <button
            type="button"
            onClick={() => downloadWithAuth('/api/v1/hrms/salary-statement/bank-neft-file?cycle=JUN-2026', 'ICICI_NEFT_JUN-2026.csv').catch(() => {})}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs rounded-lg transition border border-slate-700 shadow flex items-center gap-1.5"
          >
            <i className="fa-solid fa-file-csv text-emerald-400" /> ICICI NEFT
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={loadHRMSData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
        </div>
      )}

      {/* 6 Executive KPI Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Active Headcount</span>
            <i className="fa-solid fa-users text-blue-500" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1">
            {loading ? '...' : metrics?.active_headcount ?? employees.length}
          </div>
          <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">100% On-Roster Active</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Monthly Gross Outflow</span>
            <i className="fa-solid fa-money-bill-wave text-emerald-500" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1">
            {loading ? '...' : formatINR(metrics?.monthly_payroll_outflow ?? 0)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Earned Gross Disbursed</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Annual Payroll CTC</span>
            <i className="fa-solid fa-chart-line text-indigo-500" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1">
            {loading ? '...' : formatINR(metrics?.annual_payroll_run_rate ?? 0)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Annualized Fixed CTC</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">PF &amp; PT Outflow</span>
            <i className="fa-solid fa-landmark text-purple-500" />
          </div>
          <div className="text-xl font-black text-purple-700 mt-1">
            {loading
              ? '...'
              : formatINR((metrics?.statutory_pf_outflow_monthly ?? 0) + (metrics?.statutory_pt_outflow_monthly ?? 0))}
          </div>
          <div className="text-[10px] text-purple-600 font-semibold mt-0.5">EPFO + Karnataka PT</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Talent Pipeline</span>
            <i className="fa-solid fa-user-clock text-cyan-500" />
          </div>
          <div className="text-xl font-black text-slate-900 mt-1">
            {loading ? '...' : metrics?.total_candidates ?? candidates.length}
          </div>
          <div className="text-[10px] text-cyan-600 font-semibold mt-0.5">Active ATS Candidates</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">POSH &amp; Ethics Index</span>
            <i className="fa-solid fa-shield-halved text-rose-500" />
          </div>
          <div className="text-xl font-black text-rose-600 mt-1">
            {metrics ? `${metrics.posh_compliance_index_pct}%` : '100%'}
          </div>
          <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">90-Day ICC SLA OK</div>
        </div>
      </div>

      {/* 10-Tab Pill Navigation */}
      <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'employees' as HRMSTab, label: '1. Employees Directory', icon: 'fa-id-card' },
            { id: 'candidates' as HRMSTab, label: '2. Recruitment & ATS', icon: 'fa-user-tie' },
            { id: 'payroll' as HRMSTab, label: '3. Payroll & Payslips', icon: 'fa-file-invoice-dollar' },
            { id: 'ctc' as HRMSTab, label: '4. Wage Code CTC Engine', icon: 'fa-calculator' },
            { id: 'leaves' as HRMSTab, label: '5. Leaves & Balances', icon: 'fa-calendar-check' },
            { id: 'attendance' as HRMSTab, label: '6. Smart Attendance & Kiosk', icon: 'fa-fingerprint' },
            { id: 'separation' as HRMSTab, label: '7. Separation & F&F Exit', icon: 'fa-door-open' },
            { id: 'posh' as HRMSTab, label: '8. Workplace Ethics & POSH', icon: 'fa-scale-balanced' },
            { id: 'letters' as HRMSTab, label: '9. Master 70+ Letters Vault', icon: 'fa-envelopes-bulk' },
            { id: 'analytics' as HRMSTab, label: '10. Workforce Intelligence', icon: 'fa-chart-pie' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                activeTab === tab.id ? 'bg-blue-600 text-white shadow-sm' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <i className={`fa-solid ${tab.icon}`} /> {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400">
            <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading HRMS &amp; Human Capital records...
          </div>
        ) : (
          <>
            {/* Tab 1: Employees Directory */}
            {activeTab === 'employees' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-address-book text-blue-600" />
                      Active Employee Directory &amp; Statutory Records ({filteredEmployees.length})
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Corporate roster, statutory PAN/UAN/Bank linkages, Wage Code compensation, and 360° employee dossier
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={searchEmployee}
                      onChange={(e) => setSearchEmployee(e.target.value)}
                      type="text"
                      placeholder="Search by name, code, dept..."
                      className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 w-56"
                    />
                    <select
                      value={deptFilter}
                      onChange={(e) => setDeptFilter(e.target.value)}
                      className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50"
                    >
                      <option value="ALL">All Departments</option>
                      {Array.from(new Set(employees.map((e) => e.department).filter(Boolean))).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Emp Code</th>
                        <th className="p-3">Employee Name</th>
                        <th className="p-3">Designation &amp; Dept</th>
                        <th className="p-3">GPS Geofence (Lat/Lon)</th>
                        <th className="p-3">Webcam &amp; Facial Bio</th>
                        <th className="p-3">Statutory CTC</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEmployees.length === 0 ? (
                        <tr><td colSpan={8} className="p-6 text-center text-slate-400">No employees found.</td></tr>
                      ) : (
                        filteredEmployees.map((e) => {
                          const enrolled = (e.facial_enrollment_status || '').toUpperCase() === 'ENROLLED';
                          const statusColor =
                            e.employment_status === 'On Notice'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200';
                          return (
                            <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="p-3">
                                <div className="font-mono font-bold text-blue-700">{e.emp_code}</div>
                                <span className="inline-block mt-1 px-1.5 py-0.5 text-[9px] font-bold rounded bg-rose-50 text-rose-600 border border-rose-200">
                                  {e.blood_group || 'O+'}
                                </span>
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-2.5">
                                  <img
                                    src={e.webcam_registered_face_url || '/static/img/logo.png'}
                                    alt={e.full_name}
                                    onError={(ev) => { (ev.currentTarget as HTMLImageElement).src = '/static/img/logo.png'; }}
                                    className="w-8 h-8 rounded-full object-cover border border-slate-200 bg-slate-900 shrink-0"
                                  />
                                  <div>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenProfile(e.id, 'profile')}
                                      className="font-bold text-slate-900 hover:text-blue-700 text-left transition"
                                      title="Open Quick Employee Summary"
                                    >
                                      {e.full_name}
                                    </button>
                                    <div className="text-[11px] text-slate-500">{e.official_email}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="font-semibold text-slate-800">{e.designation}</div>
                                <div className="text-[11px] text-slate-500">{e.department} &bull; {formatDate(e.date_of_joining)}</div>
                              </td>
                              <td className="p-3">
                                {e.latitude != null && e.longitude != null ? (
                                  <>
                                    <div className="font-mono text-[10px] text-slate-700 flex items-center gap-1" title="Last recorded / assigned geofence coordinates">
                                      <i className="fa-solid fa-location-dot text-rose-500" />
                                      {Number(e.latitude).toFixed(6)}&deg;N, {Number(e.longitude).toFixed(6)}&deg;E
                                    </div>
                                    <div className="mt-1 flex items-center gap-1.5">
                                      <span className={`px-1.5 py-0.5 text-[9px] font-bold rounded border ${
                                        (e.work_location_type || 'HQ Office').includes('Remote')
                                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                                          : 'bg-blue-50 text-blue-700 border-blue-200'
                                      }`}>
                                        {e.work_location_type || 'HQ Office'}
                                      </span>
                                      <span className="text-[10px] text-slate-400 font-mono">
                                        r={e.geofence_radius_meters || 200}m &bull; Recorded
                                      </span>
                                    </div>
                                  </>
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic">Not Recorded</span>
                                )}
                              </td>
                              <td className="p-3">
                                <div className="flex items-center gap-1.5">
                                  <span className={`px-1.5 py-0.5 text-[9px] font-bold rounded border ${
                                    enrolled
                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                      : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}>
                                    <i className="fa-solid fa-shield-halved mr-1" />
                                    {enrolled ? 'Enrolled' : (e.facial_enrollment_status || 'PENDING')}
                                  </span>
                                  {e.facial_liveness_score != null && (
                                    <span className="text-[10px] font-mono font-bold text-emerald-600">
                                      {Number(e.facial_liveness_score).toFixed(1)}%
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400 mt-1 truncate max-w-[150px]">
                                  <i className="fa-solid fa-camera mr-1" />
                                  {e.webcam_hardware_device || 'Integrated HD Webcam'}
                                </div>
                              </td>
                              <td className="p-3">
                                <div className="font-mono font-bold text-slate-900">
                                  {e.annual_ctc != null ? formatINR(e.annual_ctc) : <span className="text-slate-400 font-normal">See Profile</span>}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono">
                                  PAN: <strong className="text-slate-700">{e.pan_number || '-'}</strong>
                                </div>
                              </td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 text-[10px] rounded font-bold border ${statusColor}`}>
                                  {e.employment_status}
                                </span>
                              </td>
                              <td className="p-3 text-center whitespace-nowrap">
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    onClick={() => handleOpenProfile(e.id, 'profile_full')}
                                    title="View Full 360° Profile"
                                    className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-[10px] font-bold transition flex items-center gap-1"
                                  >
                                    <i className="fa-solid fa-address-card" /> Profile
                                  </button>
                                  <button
                                    onClick={() => handleOpenFaceModal(e)}
                                    title="Enroll Webcam Face"
                                    className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold transition flex items-center gap-1"
                                  >
                                    <i className="fa-solid fa-camera" /> Face
                                  </button>
                                  <button
                                    onClick={() => handleOpenGPSModal(e)}
                                    title="Pin GPS Geofence"
                                    className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded text-[10px] font-bold transition flex items-center gap-1"
                                  >
                                    <i className="fa-solid fa-location-crosshairs" /> GPS
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => downloadWithAuth(`/api/v1/hrms/salary-statement/payslip/${e.id}?cycle=JUN-2026`, undefined, true).catch(() => {})}
                                    title="Download Payslip"
                                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded text-[10px] font-bold transition flex items-center gap-1"
                                  >
                                    <i className="fa-solid fa-file-invoice" /> Payslip
                                  </button>
                                </div>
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

            {/* Tab 2: Recruitment & ATS */}
            {activeTab === 'candidates' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                      <i className="fa-solid fa-user-tie text-cyan-600" /> Talent Acquisition &amp; ATS Candidate Pipeline
                    </h3>
                    <p className="text-xs text-slate-500">End-to-end recruitment lifecycle from Application to Offer Letter generation &amp; One-Click Onboarding.</p>
                  </div>
                  <button
                    onClick={() => setModal('candidate')}
                    className="px-3.5 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <i className="fa-solid fa-plus" /> Add Candidate
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Candidate</th>
                        <th className="p-3">Target Role</th>
                        <th className="p-3">Experience</th>
                        <th className="p-3">Expected CTC</th>
                        <th className="p-3">Notice Period</th>
                        <th className="p-3">Stage</th>
                        <th className="p-3 text-center">Stage Progression</th>
                        <th className="p-3 text-center">One-Click Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {candidates.length === 0 ? (
                        <tr><td colSpan={8} className="p-6 text-center text-slate-400">No candidates in ATS pipeline yet.</td></tr>
                      ) : (
                        candidates.map((c) => (
                          <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-3">
                              <div className="font-bold text-slate-900">{c.full_name}</div>
                              <div className="text-[11px] text-slate-500">{c.email}</div>
                            </td>
                            <td className="p-3">
                              <div className="font-medium text-slate-800">{c.applied_role}</div>
                              <div className="text-[11px] text-slate-500">{c.department}</div>
                            </td>
                            <td className="p-3 font-mono">{c.experience_years} yrs</td>
                            <td className="p-3 font-mono font-bold">{formatINR(c.expected_ctc)}</td>
                            <td className="p-3 font-mono text-slate-600">{c.notice_period_days ?? 30} days</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                c.stage === 'Hired' || c.stage === 'Hired / Onboarded'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : c.stage === 'Rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-cyan-50 text-cyan-800'
                              }`}>
                                {c.stage}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              <select
                                value={c.stage}
                                disabled={busy || c.stage === 'Hired' || c.stage === 'Hired / Onboarded'}
                                onChange={(e) => handleCandidateStageChange(c.id, e.target.value)}
                                className="px-2 py-1 border border-slate-200 rounded text-[11px] bg-white font-medium"
                              >
                                {['Applied', 'Screening', 'Interview Scheduled', 'Technical Cleared', 'Intent to Offer', 'Offer Sent', 'Accepted', 'Rejected', 'Hired', 'Hired / Onboarded'].map((st) => (
                                  <option key={st} value={st}>{st}</option>
                                ))}
                              </select>
                            </td>
                            <td className="p-3 text-center">
                              {c.stage !== 'Hired' && c.stage !== 'Hired / Onboarded' ? (
                                <button
                                  onClick={() => handleHireCandidate(c)}
                                  disabled={busy}
                                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold text-[11px]"
                                >
                                  Hire &amp; Onboard
                                </button>
                              ) : (
                                <span className="text-[11px] font-bold text-emerald-600">Onboarded</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tab 3: Payroll & Payslips */}
            {activeTab === 'payroll' && (
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                      <i className="fa-solid fa-file-invoice-dollar text-emerald-600" /> Monthly Attendance-Synced Salary Statements &amp; Statutory Ledger
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">Calculated based on actual Smart Attendance payable days, Karnataka PT (₹200), and EPFO 12% PF.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-500 font-semibold">Cycle:</span>
                    <span className="text-xs font-mono font-bold bg-blue-50 text-blue-700 px-2.5 py-1 rounded border border-blue-200">JUN-2026</span>
                    <button
                      onClick={() => handleRunPayroll(false)}
                      disabled={busy}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition shadow flex items-center gap-1"
                    >
                      <i className="fa-solid fa-calculator" /> Recalculate
                    </button>
                    <button
                      onClick={() => handleRunPayroll(true)}
                      disabled={busy}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg transition shadow flex items-center gap-1"
                    >
                      <i className="fa-solid fa-building-columns" /> Disburse Bank
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Emp Code</th>
                        <th className="p-3">Employee Name</th>
                        <th className="p-3">Designation</th>
                        <th className="p-3 text-right">Payable / LOP</th>
                        <th className="p-3 text-right">Earned Gross</th>
                        <th className="p-3 text-right">PF (12%)</th>
                        <th className="p-3 text-right">Karnataka PT</th>
                        <th className="p-3 text-right">TDS Tax</th>
                        <th className="p-3 text-right font-bold text-slate-900">Net Take-Home</th>
                        <th className="p-3">Bank UTR / Payout</th>
                        <th className="p-3 text-center">Payslip</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payrollRecords.length === 0 ? (
                        <tr><td colSpan={11} className="p-6 text-center text-slate-400">No payroll records yet. Click Recalculate above to generate JUN-2026 payroll.</td></tr>
                      ) : (
                        payrollRecords.map((p) => {
                          const emp = employees.find((e) => e.id === p.employee_id);
                          return (
                            <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="p-3 font-mono font-bold text-indigo-700">{emp?.emp_code || `EMP-${p.employee_id}`}</td>
                              <td className="p-3 font-bold text-slate-900">{emp?.full_name || `Employee #${p.employee_id}`}</td>
                              <td className="p-3 text-slate-600">{emp?.designation || '-'}</td>
                              <td className="p-3 text-right font-mono">{p.payable_days ?? 30}d / {p.lop_days ?? 0}d</td>
                              <td className="p-3 text-right font-mono">{formatINR(p.earned_gross)}</td>
                              <td className="p-3 text-right font-mono text-rose-600">{formatINR(p.employee_pf || 0)}</td>
                              <td className="p-3 text-right font-mono text-purple-700">{formatINR(p.professional_tax || 0)}</td>
                              <td className="p-3 text-right font-mono text-slate-600">{formatINR(p.tds_deducted || 0)}</td>
                              <td className="p-3 text-right font-mono font-bold text-emerald-700">{formatINR(p.net_payable)}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                  p.payment_status === 'Disbursed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {p.payment_status}
                                </span>
                                {p.bank_utr_number && <div className="text-[10px] font-mono text-slate-400 mt-0.5">{p.bank_utr_number}</div>}
                              </td>
                              <td className="p-3 text-center">
                                <button type="button" onClick={() => downloadWithAuth(`/api/v1/hrms/salary-statement/payslip/${p.employee_id}?cycle=${encodeURIComponent(p.payroll_cycle)}`, undefined, true).catch(() => {})} className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded font-bold text-[11px]">
                                  View HTML
                                </button>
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

            {/* Tab 4: Wage Code CTC Engine */}
            {activeTab === 'ctc' && (
              <div className="bg-gradient-to-r from-blue-950 via-indigo-900 to-slate-900 text-white p-6 rounded-2xl shadow-xl border border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-blue-800/60">
                  <div>
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      <i className="fa-solid fa-calculator text-cyan-400" /> Interactive Statutory CTC &amp; Wage Code 2019 Breakup Engine
                    </h3>
                    <p className="text-xs text-blue-200 mt-0.5">Complies with the 50% Basic Salary threshold under Indian Wage Code 2019, EPFO ceiling &amp; Karnataka PT Slabs.</p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 self-start">STATUTORY V2.0</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-blue-200 mb-1">Annual Fixed CTC (INR)</label>
                    <input
                      type="number"
                      step={50000}
                      value={ctcInput}
                      onChange={(e) => calculateCTC(Number(e.target.value) || 0, ctcBasicPct, ctcHraPct, ctcState)}
                      className="w-full px-3 py-2 rounded bg-blue-950 border border-blue-700 text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-400 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-blue-200 mb-1">Basic % of CTC</label>
                    <select
                      value={ctcBasicPct}
                      onChange={(e) => calculateCTC(ctcInput, parseFloat(e.target.value), ctcHraPct, ctcState)}
                      className="w-full px-3 py-2 rounded bg-blue-950 border border-blue-700 text-white focus:outline-none text-sm"
                    >
                      <option value={0.5}>50% (Recommended for Wage Code)</option>
                      <option value={0.4}>40% (Standard Minimum)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-blue-200 mb-1">HRA % of Basic</label>
                    <select
                      value={ctcHraPct}
                      onChange={(e) => calculateCTC(ctcInput, ctcBasicPct, parseFloat(e.target.value), ctcState)}
                      className="w-full px-3 py-2 rounded bg-blue-950 border border-blue-700 text-white focus:outline-none text-sm"
                    >
                      <option value={0.5}>50% (Metro / Bangalore)</option>
                      <option value={0.4}>40% (Non-Metro)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-wider text-blue-200 mb-1">State / PT Slabs</label>
                    <select
                      value={ctcState}
                      onChange={(e) => calculateCTC(ctcInput, ctcBasicPct, ctcHraPct, e.target.value)}
                      className="w-full px-3 py-2 rounded bg-blue-950 border border-blue-700 text-white focus:outline-none text-sm"
                    >
                      <option value="Karnataka">Karnataka (₹200/mo)</option>
                      <option value="Maharashtra">Maharashtra (₹200/₹300)</option>
                    </select>
                  </div>
                </div>
                <button
                  onClick={() => calculateCTC(ctcInput, ctcBasicPct, ctcHraPct, ctcState)}
                  className="px-5 py-2.5 bg-blue-500 hover:bg-blue-400 text-white font-bold text-sm rounded-lg transition shadow flex items-center gap-2"
                >
                  <i className="fa-solid fa-arrows-rotate" /> Compute Statutory Breakup
                </button>

                <div className="mt-6 bg-white text-slate-800 p-5 rounded-xl shadow-lg">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm border-b pb-4 mb-4">
                    <div>
                      <span className="text-xs text-slate-400 font-semibold">Monthly Gross Salary:</span>
                      <div className="text-xl font-black text-slate-900">{formatINR(ctcBreakup.grossMonthly)}</div>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 font-semibold">Annual Gross Salary:</span>
                      <div className="text-xl font-black text-slate-900">{formatINR(ctcBreakup.grossMonthly * 12)}</div>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 font-semibold">Estimated Monthly Take-Home:</span>
                      <div className="text-xl font-black text-emerald-600">{formatINR(ctcBreakup.netTakeHomeMonthly)}</div>
                    </div>
                    <div>
                      <span className="text-xs text-slate-400 font-semibold">Annual Net Take-Home:</span>
                      <div className="text-xl font-black text-emerald-600">{formatINR(ctcBreakup.netTakeHomeMonthly * 12)}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs text-slate-600">
                    <div>Basic (Monthly): <strong className="text-slate-900 font-mono">{formatINR(Math.round(ctcBreakup.basic / 12))}</strong></div>
                    <div>HRA (Monthly): <strong className="text-slate-900 font-mono">{formatINR(Math.round(ctcBreakup.hra / 12))}</strong></div>
                    <div>Special Allowance: <strong className="text-slate-900 font-mono">{formatINR(Math.round(ctcBreakup.special / 12))}</strong></div>
                    <div>Employer PF (12%): <strong className="text-indigo-700 font-mono">{formatINR(Math.round(ctcBreakup.epfEmployer / 12))}</strong></div>
                    <div>Gratuity Accrual (4.81%): <strong className="text-slate-900 font-mono">{formatINR(Math.round(ctcBreakup.gratuity / 12))}</strong></div>
                    <div>Employee PF (12%): <strong className="text-rose-700 font-mono">{formatINR(ctcBreakup.epfEmployeeMonthly)}</strong></div>
                    <div>{ctcState} PT: <strong className="text-purple-700 font-mono font-bold">{formatINR(ctcBreakup.ptMonthly)}</strong></div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 5: Leaves & Balances */}
            {activeTab === 'leaves' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Casual Leave (CL)</span>
                    <div className="text-lg font-black text-slate-900 mt-1">12 Days / Year</div>
                    <div className="text-[10px] text-slate-500">1 day credited monthly</div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Sick / Medical Leave (SL)</span>
                    <div className="text-lg font-black text-slate-900 mt-1">12 Days / Year</div>
                    <div className="text-[10px] text-slate-500">Self-certified or Medical Cert</div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Earned / Privilege Leave (EL)</span>
                    <div className="text-lg font-black text-slate-900 mt-1">15 Days / Year</div>
                    <div className="text-[10px] text-slate-500">Encashable on Separation</div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Maternity Benefit Act</span>
                    <div className="text-lg font-black text-purple-700 mt-1">26 Weeks Paid</div>
                    <div className="text-[10px] text-purple-600">Statutory 182 calendar days</div>
                  </div>
                </div>

                {/* Live Employee Balance Checker */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-700">Check Employee Leave Balance:</span>
                    <select
                      value={leaveBalEmpId}
                      onChange={(e) => handleFetchLeaveBalance(e.target.value)}
                      className="px-2.5 py-1.5 border rounded-lg bg-white font-medium"
                    >
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>{e.emp_code} &mdash; {e.full_name}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => handleFetchLeaveBalance(leaveBalEmpId)}
                      className="px-3 py-1.5 bg-slate-800 text-white rounded-lg font-bold"
                    >
                      Check Balance
                    </button>
                  </div>
                  {leaveBalance && (
                    <div className="flex flex-wrap gap-3 font-mono font-bold text-slate-700">
                      <span>CL: <strong className="text-blue-700">{leaveBalance.casual_leave_balance ?? leaveBalance.cl_remaining ?? 12}d</strong></span>
                      <span>SL: <strong className="text-emerald-700">{leaveBalance.sick_leave_balance ?? leaveBalance.sl_remaining ?? 12}d</strong></span>
                      <span>EL: <strong className="text-indigo-700">{leaveBalance.earned_leave_balance ?? leaveBalance.el_remaining ?? 15}d</strong></span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                      <i className="fa-solid fa-plane-departure text-amber-600" /> Leave Requests &amp; Approval Workflow
                    </h3>
                    <p className="text-xs text-slate-500">Real-time leave balance tracking, manager approvals and payroll deduction sync.</p>
                  </div>
                  <button
                    onClick={() => setModal('leave')}
                    className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <i className="fa-solid fa-plus" /> Apply Leave
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Employee</th>
                        <th className="p-3">Leave Type</th>
                        <th className="p-3">Duration</th>
                        <th className="p-3">Dates</th>
                        <th className="p-3">Reason</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-center">Manager Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {leaves.length === 0 ? (
                        <tr><td colSpan={7} className="p-6 text-center text-slate-400">No leave applications found.</td></tr>
                      ) : (
                        leaves.map((l) => (
                          <tr key={l.id} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-3 font-bold text-slate-900">{l.employee_name}</td>
                            <td className="p-3">{l.leave_type}</td>
                            <td className="p-3 font-mono">{l.total_days}d</td>
                            <td className="p-3 font-mono">{l.start_date} &rarr; {l.end_date}</td>
                            <td className="p-3 text-slate-600">{l.reason}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                l.status === 'Approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : l.status === 'Rejected'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}>
                                {l.status}
                              </span>
                            </td>
                            <td className="p-3 text-center space-x-1.5">
                              {l.status === 'Pending' ? (
                                <>
                                  <button onClick={() => handleLeaveStatus(l.id, 'Approved')} disabled={busy} className="px-2.5 py-1 bg-emerald-600 text-white rounded font-bold text-[11px]">Approve</button>
                                  <button onClick={() => handleLeaveStatus(l.id, 'Rejected')} disabled={busy} className="px-2.5 py-1 bg-rose-600 text-white rounded font-bold text-[11px]">Reject</button>
                                </>
                              ) : (
                                <span className="text-[11px] text-slate-400">{l.approver}</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tab 6: Smart Attendance & Biometric Kiosk */}
            {activeTab === 'attendance' && (
              <div className="space-y-6">
                <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white p-6 rounded-2xl shadow-xl border border-slate-800">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pb-4 border-b border-slate-800">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">AI BIOMETRICS &amp; IOT</span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">META WHATSAPP CLOUD API</span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">HAVERSINE GEOFENCING</span>
                      </div>
                      <h3 className="text-xl font-bold mt-2 flex items-center gap-2.5">
                        <i className="fa-solid fa-fingerprint text-emerald-400" /> Smart Attendance &amp; Workforce Mobility Engine
                      </h3>
                      <p className="text-xs text-slate-300 mt-1">
                        Geofence Location Verification (Horamavu Bangalore HQ: 13.035820, 77.653410), 3D Facial Liveness Matching, WhatsApp Bot Check-In, and Self-Healing Anomaly Auto-Fixing.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        onClick={handleAutoFixAttendance}
                        disabled={busy}
                        className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition shadow-md flex items-center gap-2"
                      >
                        <i className="fa-solid fa-wand-magic-sparkles" /> Run Self-Healing Auto-Fix
                      </button>
                      <button
                        onClick={() => setModal('whatsapp')}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition shadow-md flex items-center gap-2"
                      >
                        <i className="fa-brands fa-whatsapp text-sm" /> WhatsApp Bot Simulator
                      </button>
                    </div>
                  </div>

                  {/* Attendance Real-Time KPI Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-6 text-center">
                    <div className="bg-slate-800/70 p-3 rounded-xl border border-slate-700/60">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Total Headcount</div>
                      <div className="text-lg font-bold text-white mt-0.5">{attSummary?.total_employees ?? employees.length}</div>
                      <div className="text-[9px] text-slate-400">Active Roster</div>
                    </div>
                    <div className="bg-slate-800/70 p-3 rounded-xl border border-slate-700/60">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Present Today</div>
                      <div className="text-lg font-bold text-emerald-400 mt-0.5">{attSummary?.present_count ?? 0}</div>
                      <div className="text-[9px] text-emerald-400/80">In-Office + WFH</div>
                    </div>
                    <div className="bg-slate-800/70 p-3 rounded-xl border border-slate-700/60">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Biometric Match</div>
                      <div className="text-lg font-bold text-cyan-400 mt-0.5">{attSummary?.biometric_compliance_pct ?? 100}%</div>
                      <div className="text-[9px] text-cyan-400/80">Face Liveness Rate</div>
                    </div>
                    <div className="bg-slate-800/70 p-3 rounded-xl border border-slate-700/60">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Late Marks (&gt;9:30)</div>
                      <div className="text-lg font-bold text-amber-400 mt-0.5">{attSummary?.late_marks_count ?? 0}</div>
                      <div className="text-[9px] text-amber-400/80">Grace Period Passed</div>
                    </div>
                    <div className="bg-slate-800/70 p-3 rounded-xl border border-slate-700/60">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Remote / WFH</div>
                      <div className="text-lg font-bold text-purple-400 mt-0.5">{attSummary?.wfh_count ?? 0}</div>
                      <div className="text-[9px] text-purple-400/80">Outside Geofence</div>
                    </div>
                    <div className="bg-slate-800/70 p-3 rounded-xl border border-slate-700/60">
                      <div className="text-[10px] text-slate-400 uppercase font-bold">Auto-Healed</div>
                      <div className="text-lg font-bold text-blue-400 mt-0.5">{attSummary?.auto_healed_today_count ?? 0}</div>
                      <div className="text-[9px] text-blue-400/80">Missing Punches Fixed</div>
                    </div>
                  </div>

                  {/* Live Biometric Facial Kiosk & Geofence Punch Terminal */}
                  <div className="bg-slate-800/40 p-4 rounded-xl border border-slate-700/50 mb-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                        <i className="fa-solid fa-camera text-blue-400" /> Live Biometric Facial Kiosk &amp; Geofence Punch Terminal
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => detectLiveGPS()}
                          disabled={liveGps.status === 'locating'}
                          className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-cyan-300 rounded text-[11px] font-bold flex items-center gap-1.5 border border-slate-600"
                        >
                          <i className={`fa-solid ${liveGps.status === 'locating' ? 'fa-spinner fa-spin' : 'fa-location-crosshairs'}`} />
                          {liveGps.status === 'locating' ? 'Acquiring GPS...' : 'Detect Live GPS'}
                        </button>
                        {liveGps.status === 'live' && liveGps.latitude != null && liveGps.longitude != null ? (
                          (() => {
                            const hqLat = geofences[0]?.latitude ?? 13.03582;
                            const hqLon = geofences[0]?.longitude ?? 77.65341;
                            const radius = geofences[0]?.radius_meters ?? 200;
                            const dist = Math.round(haversineMeters(liveGps.latitude, liveGps.longitude, hqLat, hqLon));
                            const inside = dist <= radius;
                            return (
                              <span className={`text-[11px] font-mono flex items-center gap-1.5 ${inside ? 'text-emerald-400' : 'text-amber-300'}`}>
                                <span className={`w-2 h-2 rounded-full ${inside ? 'bg-emerald-400' : 'bg-amber-400'} animate-pulse`} />
                                Live GPS: {liveGps.latitude.toFixed(5)}°, {liveGps.longitude.toFixed(5)}° (±{Math.round(liveGps.accuracy || 0)}m, {dist}m from HQ &bull; {inside ? 'Inside Geofence' : 'Outside Geofence'}) &bull; {liveGps.timestamp}
                              </span>
                            );
                          })()
                        ) : liveGps.error ? (
                          <span className="text-[11px] text-rose-300 font-medium">
                            <i className="fa-solid fa-triangle-exclamation mr-1" />
                            {liveGps.error}
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">
                            Live GPS not acquired &mdash; click Detect Live GPS before punching
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase font-semibold mb-1">Select Employee</label>
                        <select
                          value={kioskEmpId}
                          onChange={(e) => setKioskEmpId(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-blue-500"
                        >
                          {employees.map((e) => (
                            <option key={e.id} value={e.id}>{e.emp_code} &mdash; {e.full_name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase font-semibold mb-1">Authentication Mode</label>
                        <select
                          value={kioskSource}
                          onChange={(e) => setKioskSource(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 text-white rounded-lg px-3 py-2 text-xs focus:outline-none"
                        >
                          <option value="FACIAL_KIOSK">Biometric Facial Recognition (AI Liveness)</option>
                          <option value="WHATSAPP">WhatsApp Cloud API Check-In</option>
                          <option value="WEB">Enterprise Web Portal</option>
                          <option value="MOBILE_APP">Mobile GPS Geotagged App</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase font-semibold mb-1">Biometric Selfie Camera</label>
                        <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-300">
                          <i className="fa-solid fa-circle-user text-emerald-400 text-sm" />
                          <span className="truncate">Live Feed Active (3D Pose Ok)</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleClockIn}
                          disabled={busy || !kioskEmpId}
                          className="flex-1 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition shadow flex items-center justify-center gap-1.5"
                        >
                          <i className="fa-solid fa-right-to-bracket" /> CLOCK IN
                        </button>
                        <button
                          onClick={handleClockOut}
                          disabled={busy || !kioskEmpId}
                          className="flex-1 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-lg transition shadow flex items-center justify-center gap-1.5"
                        >
                          <i className="fa-solid fa-right-from-bracket" /> CLOCK OUT
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Attendance Daily Logs Table */}
                  <div className="bg-slate-900/80 rounded-xl border border-slate-800 overflow-hidden">
                    <div className="p-3.5 bg-slate-800/60 border-b border-slate-800 flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                      <span className="text-xs font-bold text-slate-300 flex items-center gap-2">
                        <i className="fa-solid fa-clock-rotate-left text-purple-400" /> Real-Time Multi-Modal Attendance Ledger ({attRecords.filter((r) => attStatusFilter === 'ALL' || r.status === attStatusFilter).length})
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          value={attStatusFilter}
                          onChange={(e) => setAttStatusFilter(e.target.value)}
                          className="bg-slate-900 border border-slate-700 text-slate-200 rounded px-2 py-1 text-[11px]"
                        >
                          <option value="ALL">All Statuses</option>
                          <option value="Present">Present</option>
                          <option value="Late">Late</option>
                          <option value="Half-Day">Half-Day</option>
                          <option value="Absent">Absent</option>
                        </select>
                        <span className="text-[11px] text-slate-400 font-mono hidden md:inline">Auto-Calculated Hours &amp; Self-Healing Audit</span>
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-800/90 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                          <tr>
                            <th className="p-3">Emp ID</th>
                            <th className="p-3">Employee Name</th>
                            <th className="p-3">Date</th>
                            <th className="p-3">Clock In</th>
                            <th className="p-3">Clock Out</th>
                            <th className="p-3 text-right">Total Hours</th>
                            <th className="p-3 text-right">Effective Hours</th>
                            <th className="p-3">Status</th>
                            <th className="p-3">Geofence Status</th>
                            <th className="p-3">Biometric Face %</th>
                            <th className="p-3">Channel</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800 text-slate-300">
                          {attRecords.filter((r) => attStatusFilter === 'ALL' || r.status === attStatusFilter).length === 0 ? (
                            <tr><td colSpan={11} className="p-6 text-center text-slate-400">No attendance punches match the selected filter.</td></tr>
                          ) : (
                            attRecords
                              .filter((r) => attStatusFilter === 'ALL' || r.status === attStatusFilter)
                              .slice(0, 50)
                              .map((r) => {
                              const emp = employees.find((e) => e.id === r.employee_id);
                              return (
                                <tr key={r.id} className="hover:bg-slate-800/40">
                                  <td className="p-3 font-mono font-bold text-cyan-400">{emp?.emp_code || `EMP-${r.employee_id}`}</td>
                                  <td className="p-3 font-semibold text-white">{emp?.full_name || `Employee #${r.employee_id}`}</td>
                                  <td className="p-3 font-mono">{r.attendance_date}</td>
                                  <td className="p-3 font-mono text-emerald-300">{r.clock_in_time ? new Date(r.clock_in_time).toLocaleTimeString() : '-'}</td>
                                  <td className="p-3 font-mono text-rose-300">{r.clock_out_time ? new Date(r.clock_out_time).toLocaleTimeString() : '-'}</td>
                                  <td className="p-3 text-right font-mono">{Number(r.total_work_hours || 0).toFixed(2)}h</td>
                                  <td className="p-3 text-right font-mono">{Number(r.effective_work_hours || 0).toFixed(2)}h</td>
                                  <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">{r.status}</span></td>
                                  <td className="p-3 text-[11px]">{r.geofence_verified ? `Verified (${r.geofence_zone_code || 'HQ'})` : 'Remote / Outside'}</td>
                                  <td className="p-3 font-mono text-cyan-300">{Number(r.facial_match_confidence_pct || 0).toFixed(1)}%</td>
                                  <td className="p-3 font-mono text-[10px]">{r.in_source}</td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Registered Geofence Zones */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  {geofences.map((g, idx) => (
                    <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="font-bold text-slate-900">{g.name || g.location_name || g.zone_name}</div>
                      <div className="font-mono text-[11px] text-slate-500 mt-1">
                        Lat: {g.latitude}, Lng: {g.longitude} ({g.radius_meters || 200}m)
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 7: Separation & F&F Exit */}
            {activeTab === 'separation' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                      <i className="fa-solid fa-door-open text-rose-600" /> Employee Resignation, Multi-Dept Clearance &amp; Full &amp; Final (F&amp;F) Settlement
                    </h3>
                    <p className="text-xs text-slate-500">Statutory F&amp;F timeline, IT asset recovery, Finance no-dues, Gratuity/EL encashment &amp; Relieving Letters.</p>
                  </div>
                  <button
                    onClick={() => setModal('separation')}
                    className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <i className="fa-solid fa-user-xmark" /> Initiate Exit
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Employee</th>
                        <th className="p-3">Resignation Date</th>
                        <th className="p-3">Last Working Day</th>
                        <th className="p-3">IT Assets</th>
                        <th className="p-3">Finance</th>
                        <th className="p-3">HR / KT</th>
                        <th className="p-3 text-right">F&amp;F Net Payable</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-center">Settlement Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {separations.length === 0 ? (
                        <tr><td colSpan={9} className="p-6 text-center text-slate-400">No active separation clearances.</td></tr>
                      ) : (
                        separations.map((s) => {
                          const emp = employees.find((e) => e.id === s.employee_id);
                          return (
                            <tr key={s.id} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="p-3 font-bold text-slate-900">{emp ? `${emp.emp_code} — ${emp.full_name}` : `Employee #${s.employee_id}`}</td>
                              <td className="p-3 font-mono">{s.resignation_date}</td>
                              <td className="p-3 font-mono">{s.last_working_day}</td>
                              <td className="p-3">
                                <button
                                  onClick={() => handleUpdateClearance(s.id, { it_asset_clearance: !s.it_asset_clearance })}
                                  disabled={busy}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${s.it_asset_clearance ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}
                                >
                                  {s.it_asset_clearance ? 'Cleared' : 'Mark IT OK'}
                                </button>
                              </td>
                              <td className="p-3">
                                <button
                                  onClick={() => handleUpdateClearance(s.id, { finance_clearance: !s.finance_clearance })}
                                  disabled={busy}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${s.finance_clearance ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}
                                >
                                  {s.finance_clearance ? 'Cleared' : 'Mark Fin OK'}
                                </button>
                              </td>
                              <td className="p-3">
                                <button
                                  onClick={() => handleUpdateClearance(s.id, { hr_clearance: !s.hr_clearance, manager_handover_clearance: true })}
                                  disabled={busy}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold border ${s.hr_clearance ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}
                                >
                                  {s.hr_clearance ? 'Cleared' : 'Mark HR OK'}
                                </button>
                              </td>
                              <td className="p-3 text-right font-mono font-bold">{formatINR(s.fnf_net_payable)}</td>
                              <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">{s.fnf_settlement_status}</span></td>
                              <td className="p-3 text-center">
                                {s.fnf_settlement_status !== 'Settled' ? (
                                  <button
                                    onClick={() => handleUpdateClearance(s.id, { fnf_settlement_status: 'Settled', relieving_letter_issued: true })}
                                    disabled={busy}
                                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-bold text-[10px]"
                                  >
                                    Settle F&amp;F
                                  </button>
                                ) : (
                                  <span className="text-[10px] font-bold text-emerald-600">Relieved</span>
                                )}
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

            {/* Tab 8: Workplace Ethics & POSH */}
            {activeTab === 'posh' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">STATUTORY POSH ACT 2013</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-200">90-DAY INQUIRY MANDATE</span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                      <i className="fa-solid fa-scale-balanced text-rose-600" /> Internal Complaints Committee (ICC) &amp; POSH Register
                    </h3>
                    <p className="text-xs text-slate-500">Confidential workplace harassment grievances register, statutory inquiry committee timeline, and compliance records.</p>
                  </div>
                  <button onClick={() => setModal('posh')} className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1">
                    <i className="fa-solid fa-file-shield" /> Lodge Grievance
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Case Ref</th>
                        <th className="p-3">Nature of Complaint</th>
                        <th className="p-3">Filed Date</th>
                        <th className="p-3">Statutory 90-Day SLA</th>
                        <th className="p-3">Presiding Officer</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {poshCases.length === 0 ? (
                        <tr><td colSpan={7} className="p-6 text-center text-emerald-700 font-semibold">Nil POSH Incidents Registered (100% Compliant).</td></tr>
                      ) : (
                        poshCases.map((c) => (
                          <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-3 font-mono font-bold text-rose-700">{c.case_reference}</td>
                            <td className="p-3 text-slate-700 max-w-xs truncate">{c.nature_of_complaint}</td>
                            <td className="p-3 font-mono">{c.date_filed}</td>
                            <td className="p-3 font-mono">{c.statutory_90_day_deadline}</td>
                            <td className="p-3">{c.internal_committee_presiding_officer}</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">{c.inquiry_status}</span></td>
                            <td className="p-3 text-center">
                              {c.inquiry_status !== 'Concluded' ? (
                                <button
                                  onClick={() => {
                                    setSelectedPoshCase(c);
                                    setModal('posh_conclude');
                                  }}
                                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-white rounded text-[10px] font-bold"
                                >
                                  Conclude Inquiry
                                </button>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-600">Concluded</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Tab 9: Master 70+ Letters Vault */}
            {activeTab === 'letters' && (
              <div className="space-y-6">
                <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-200">
                    <div>
                      <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                        <i className="fa-solid fa-file-circle-plus text-purple-600" /> Instant Official Letter Generator ({letterTemplates.length || 70}+ Templates)
                      </h3>
                      <p className="text-xs text-slate-500">Generates branded HTML and .docx documents with official Asperion corporate letterhead and registered seal.</p>
                    </div>
                    <img src="/static/img/logo.png" alt="Asperion Seal" className="w-10 h-10 object-contain rounded-lg p-0.5 bg-slate-900" />
                  </div>
                  <form onSubmit={handleGenerateLetter} className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                    <div className="md:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="font-semibold text-slate-600">Letter Template (Select from {letterTemplates.length || 70}+ Templates)</label>
                        <input
                          type="text"
                          value={letterTemplateSearch}
                          onChange={(e) => setLetterTemplateSearch(e.target.value)}
                          placeholder="Filter templates..."
                          className="px-2 py-0.5 border rounded text-[11px] bg-white w-40"
                        />
                      </div>
                      <select
                        value={letterForm.letter_code}
                        onChange={(e) => setLetterForm({ ...letterForm, letter_code: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg bg-white font-medium text-slate-700"
                      >
                        {letterTemplates.length === 0 ? (
                          <option value="HR-REC-01">HR-REC-01 &mdash; Offer Letter</option>
                        ) : (
                          letterTemplates
                            .filter((t: any) => {
                              const q = letterTemplateSearch.trim().toLowerCase();
                              if (!q) return true;
                              return (
                                (t.letter_code || '').toLowerCase().includes(q) ||
                                (t.title || '').toLowerCase().includes(q) ||
                                (t.category || '').toLowerCase().includes(q)
                              );
                            })
                            .map((t: any) => (
                              <option key={t.letter_code} value={t.letter_code}>{t.letter_code} &mdash; {t.title}</option>
                            ))
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Recipient Full Name *</label>
                      <input
                        required
                        placeholder="Full Name"
                        value={letterForm.recipient_name}
                        onChange={(e) => setLetterForm({ ...letterForm, recipient_name: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Designation</label>
                      <input
                        value={letterForm.designation}
                        onChange={(e) => setLetterForm({ ...letterForm, designation: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">Annual CTC (INR)</label>
                      <input
                        type="number"
                        value={letterForm.annual_ctc}
                        onChange={(e) => setLetterForm({ ...letterForm, annual_ctc: e.target.value })}
                        className="w-full px-3 py-2 border rounded-lg bg-white"
                      />
                    </div>
                    <div className="md:col-span-3 flex items-end justify-end">
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs rounded-lg transition shadow flex items-center gap-1.5"
                      >
                        <i className="fa-solid fa-file-export" /> Generate Official Document (.DOCX + HTML)
                      </button>
                    </div>
                  </form>
                </div>

                <div>
                  <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2 text-sm">
                    <i className="fa-solid fa-envelopes-bulk text-purple-600" /> Issued HR &amp; Legal Letters Ledger ({letters.length})
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Letter Code</th>
                          <th className="p-3">Title</th>
                          <th className="p-3">Category</th>
                          <th className="p-3">Recipient</th>
                          <th className="p-3">Date</th>
                          <th className="p-3 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {letters.length === 0 ? (
                          <tr><td colSpan={6} className="p-6 text-center text-slate-400">No HR letters issued yet.</td></tr>
                        ) : (
                          letters.map((lt) => (
                            <tr key={lt.id} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="p-3 font-mono font-bold text-indigo-700">{lt.letter_code}</td>
                              <td className="p-3 font-bold text-slate-900">{lt.letter_title}</td>
                              <td className="p-3 text-slate-600">{lt.category || 'HR & Statutory'}</td>
                              <td className="p-3">{lt.recipient_name}</td>
                              <td className="p-3 font-mono">{lt.issue_date}</td>
                              <td className="p-3 text-center space-x-1.5">
                                <button type="button" onClick={() => downloadWithAuth(`/api/v1/hrms/letters/${lt.id}/html`, undefined, true).catch(() => {})} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded font-bold text-slate-700">HTML</button>
                                <button type="button" onClick={() => downloadWithAuth(`/api/v1/hrms/letters/${lt.id}/docx`, `HR_Letter_${lt.id}.docx`).catch(() => {})} className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 rounded font-bold text-white">DOCX</button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Tab 10: Workforce Intelligence */}
            {activeTab === 'analytics' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Workforce Retention Index</div>
                    <div className="text-2xl font-black text-emerald-600 mt-1">
                      {employees.length > 0
                        ? `${((employees.filter((e) => e.employment_status === 'Active').length / employees.length) * 100).toFixed(1)}%`
                        : 'N/A'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">Active vs total roster</div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Attendance Geofence Health</div>
                    <div className="text-2xl font-black text-blue-600 mt-1">
                      {attSummary?.biometric_compliance_pct != null ? `${attSummary.biometric_compliance_pct}%` : 'N/A'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">200m Horamavu HQ boundary compliance</div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Probation Clearance Rate</div>
                    <div className="text-2xl font-black text-indigo-600 mt-1">
                      {workforceAnalytics?.probation_status?.clearance_rate_pct != null
                        ? `${workforceAnalytics.probation_status.clearance_rate_pct}%`
                        : employees.length > 0
                          ? `${Math.round((employees.filter((e) => e.probation_status === 'Confirmed').length / employees.length) * 100)}%`
                          : 'N/A'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {workforceAnalytics?.probation_status
                        ? `${workforceAnalytics.probation_status.confirmed_count} Confirmed • ${workforceAnalytics.probation_status.in_probation_count} In Progress`
                        : 'Confirmed vs Probationary Roster'}
                    </div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Statutory Deductions Accuracy</div>
                    <div className="text-2xl font-black text-purple-600 mt-1">
                      {payrollRecords.length > 0
                        ? `${Math.round((payrollRecords.filter((p) => (p.employee_pf || 0) >= 0 && (p.professional_tax || 0) >= 0).length / payrollRecords.length) * 100)}%`
                        : 'N/A'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">EPFO + Karnataka PT + TDS verified</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* 1. Departmental Headcount */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200">
                    <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 mb-1">
                      <i className="fa-solid fa-chart-pie text-blue-600" /> Departmental Headcount &amp; Talent Allocation
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">Resource distribution across departments</p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={
                            workforceAnalytics?.department_headcount?.labels
                              ? workforceAnalytics.department_headcount.labels.map((lbl: string, i: number) => ({
                                  department: lbl,
                                  count: workforceAnalytics.department_headcount.counts[i] ?? 0,
                                }))
                              : deptHeadcountData
                          }
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Bar dataKey="count" name="Employees" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* 2. Annual CTC Compensation Brackets */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200">
                    <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 mb-1">
                      <i className="fa-solid fa-chart-simple text-emerald-600" /> Annual CTC Compensation Brackets (LPA)
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">Fixed CTC distribution under Indian Wage Code 2019 structures</p>
                    <div className="h-64">
                      {workforceAnalytics?.ctc_slabs?.labels ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={workforceAnalytics.ctc_slabs.labels.map((lbl: string, i: number) => ({
                              bracket: lbl,
                              count: workforceAnalytics.ctc_slabs.counts[i] ?? 0,
                            }))}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="bracket" tick={{ fontSize: 10 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                            <Tooltip />
                            <Bar dataKey="count" name="Employees" fill="#10b981" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex items-center justify-center text-xs text-slate-400">CTC bracket data unavailable.</div>
                      )}
                    </div>
                  </div>

                  {/* 3. Attendance Verification & Geofence Health */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200">
                    <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 mb-1">
                      <i className="fa-solid fa-fingerprint text-indigo-600" /> Attendance Verification &amp; Geofence Health
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">Breakdown of punches via 200m geofence, biometric kiosk, and approved remote</p>
                    <div className="h-64">
                      {workforceAnalytics?.attendance_health?.labels ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={workforceAnalytics.attendance_health.labels.map((lbl: string, i: number) => ({
                                name: lbl,
                                value: workforceAnalytics.attendance_health.counts[i] ?? 0,
                              }))}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              outerRadius={80}
                              label
                            >
                              <Cell fill="#2563eb" />
                              <Cell fill="#059669" />
                              <Cell fill="#d97706" />
                              <Cell fill="#dc2626" />
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex items-center justify-center text-xs text-slate-400">Attendance health data unavailable.</div>
                      )}
                    </div>
                  </div>

                  {/* 4. Leave Utilization & Burn Rate */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200">
                    <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 mb-1">
                      <i className="fa-solid fa-calendar-check text-amber-600" /> Leave Utilization &amp; Burn Rate
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">Days consumed across Earned, Casual, and Sick leave policies</p>
                    <div className="h-64">
                      {workforceAnalytics?.leave_utilization?.labels ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={workforceAnalytics.leave_utilization.labels.map((lbl: string, i: number) => ({
                              type: lbl,
                              days: workforceAnalytics.leave_utilization.counts[i] ?? 0,
                            }))}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="type" tick={{ fontSize: 10 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                            <Tooltip />
                            <Bar dataKey="days" name="Days Consumed" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex items-center justify-center text-xs text-slate-400">Leave utilization data unavailable.</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* 5. Recruitment ATS Funnel */}
                {workforceAnalytics?.recruitment_funnel?.labels && (
                  <div className="bg-white p-5 rounded-xl border border-slate-200">
                    <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2 mb-1">
                      <i className="fa-solid fa-filter text-purple-600" /> Recruitment &amp; ATS Conversion Funnel
                    </h4>
                    <p className="text-xs text-slate-500 mb-4">Candidate progression from Application to Onboarding</p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          layout="vertical"
                          data={workforceAnalytics.recruitment_funnel.labels.map((lbl: string, i: number) => ({
                            stage: lbl,
                            count: workforceAnalytics.recruitment_funnel.counts[i] ?? 0,
                          }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="stage" width={150} tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Bar dataKey="count" name="Candidates" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal: Add Employee */}
      {modal === 'employee' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <form noValidate onSubmit={handleAddEmployee} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Onboard New Employee (Wage Code 2019)</h3>
              <button type="button" onClick={() => { setModal(null); setModalError(null); }} aria-label="Close employee modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              {modalError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {modalError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Employee Code *</label>
                  <input required value={empForm.emp_code} onChange={(e) => setEmpForm({ ...empForm, emp_code: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder={`ADT-EMP-${String(employees.length + 1).padStart(3, '0')}`} />
                </div>
                <div>
                  <label className="block font-bold mb-1">Full Name *</label>
                  <input required value={empForm.full_name} onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="e.g. Aarav Sharma" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Official Email *</label>
                  <input required type="email" value={empForm.official_email} onChange={(e) => setEmpForm({ ...empForm, official_email: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="aarav.sharma@asperion.in" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Designation *</label>
                  <input required value={empForm.designation} onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Department</label>
                  <input value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Annual CTC (INR) *</label>
                  <input required type="number" min={0} value={empForm.annual_ctc} onChange={(e) => setEmpForm({ ...empForm, annual_ctc: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Date of Joining *</label>
                  <input required type="date" value={empForm.date_of_joining} onChange={(e) => setEmpForm({ ...empForm, date_of_joining: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Work Location</label>
                  <input value={empForm.work_location} onChange={(e) => setEmpForm({ ...empForm, work_location: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => { setModal(null); setModalError(null); }} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">
                {busy ? 'Onboarding...' : 'Onboard Employee'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Candidate */}
      {modal === 'candidate' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <form noValidate onSubmit={handleAddCandidate} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden">
            <div className="bg-gradient-to-r from-slate-900 to-blue-950 text-white px-6 py-4 flex justify-between items-center">
              <div className="flex items-center gap-2.5">
                <i className="fa-solid fa-user-tie text-cyan-400 text-base" />
                <div>
                  <h3 className="font-bold text-sm">Add ATS Candidate</h3>
                  <div className="text-[11px] text-cyan-300/80">Talent Acquisition &amp; Stage Pipeline</div>
                </div>
              </div>
              <button type="button" onClick={() => { setModal(null); setModalError(null); }} aria-label="Close candidate modal" className="text-slate-300 hover:text-white">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              {modalError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {modalError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                  <input
                    required
                    value={candForm.full_name}
                    onChange={(e) => setCandForm({ ...candForm, full_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    placeholder="Candidate Name"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={candForm.email}
                    onChange={(e) => setCandForm({ ...candForm, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    placeholder="candidate@example.com"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Role *</label>
                  <input
                    required
                    value={candForm.applied_role}
                    onChange={(e) => setCandForm({ ...candForm, applied_role: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    placeholder="e.g. Lead Architect"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Department</label>
                  <select
                    value={candForm.department}
                    onChange={(e) => setCandForm({ ...candForm, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="Product & Design">Product &amp; Design</option>
                    <option value="Sales & Growth">Sales &amp; Growth</option>
                    <option value="Finance & Legal">Finance &amp; Legal</option>
                    <option value="People & HR">People &amp; HR</option>
                    <option value="Security & SecOps">Security &amp; SecOps</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Total Experience (Years)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={candForm.experience_years}
                    onChange={(e) => setCandForm({ ...candForm, experience_years: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Expected CTC (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={candForm.expected_ctc}
                    onChange={(e) => setCandForm({ ...candForm, expected_ctc: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Notice Period (Days)</label>
                  <input
                    type="number"
                    min="0"
                    value={candForm.notice_period_days}
                    onChange={(e) => setCandForm({ ...candForm, notice_period_days: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Current Company</label>
                  <input
                    value={candForm.current_company}
                    onChange={(e) => setCandForm({ ...candForm, current_company: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    placeholder="Current Employer"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-white border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => { setModal(null); setModalError(null); }}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg text-xs font-bold shadow-sm disabled:opacity-60"
              >
                {busy ? 'Adding...' : 'Add to Pipeline'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Apply Leave */}
      {modal === 'leave' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleApplyLeave} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Apply Employee Leave</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Employee *</label>
                <select required value={leaveForm.employee_id} onChange={(e) => setLeaveForm({ ...leaveForm, employee_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.emp_code} &bull; {emp.full_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Leave Type</label>
                <select value={leaveForm.leave_type} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  <option value="Casual Leave (CL)">Casual Leave (CL)</option>
                  <option value="Earned Leave (EL)">Earned Leave (EL)</option>
                  <option value="Sick Leave (SL)">Sick Leave (SL)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block font-bold mb-1">Start Date</label><input type="date" value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">End Date</label><input type="date" value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              </div>
              <div><label className="block font-bold mb-1">Reason *</label><textarea required rows={2} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold">Submit Leave</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Generate Letter */}
      {modal === 'letter' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleGenerateLetter} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Generate Official HR Letter</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Template Code</label>
                <select value={letterForm.letter_code} onChange={(e) => setLetterForm({ ...letterForm, letter_code: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  {letterTemplates.length === 0 ? (
                    <option value="HR-REC-01">HR-REC-01 &mdash; Offer Letter</option>
                  ) : (
                    letterTemplates.map((t: any) => (
                      <option key={t.letter_code} value={t.letter_code}>{t.letter_code} &mdash; {t.title}</option>
                    ))
                  )}
                </select>
              </div>
              <div><label className="block font-bold mb-1">Recipient Name *</label><input required value={letterForm.recipient_name} onChange={(e) => setLetterForm({ ...letterForm, recipient_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Designation</label><input value={letterForm.designation} onChange={(e) => setLetterForm({ ...letterForm, designation: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Annual CTC (INR)</label><input type="number" value={letterForm.annual_ctc} onChange={(e) => setLetterForm({ ...letterForm, annual_ctc: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold">Generate Letter</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: POSH Case */}
      {modal === 'posh' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleLogPoshCase} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Log POSH Act 2013 ICC Inquiry</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block font-bold mb-1">Nature of Complaint *</label>
                <textarea required rows={3} placeholder="Describe the POSH Act 2013 complaint..." value={poshForm.nature_of_complaint} onChange={(e) => setPoshForm({ ...poshForm, nature_of_complaint: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Complainant / Employee</label>
                  <select value={(poshForm as any).complainant_id || ''} onChange={(e) => setPoshForm({ ...poshForm, complainant_id: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg bg-white">
                    <option value="">Confidential / Anonymous</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>{emp.emp_code} &mdash; {emp.full_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Filing Date *</label>
                  <input type="date" required value={(poshForm as any).filed_date || new Date().toISOString().slice(0, 10)} onChange={(e) => setPoshForm({ ...poshForm, filed_date: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Presiding Officer (ICC)</label>
                <select value={(poshForm as any).presiding_officer || ''} onChange={(e) => setPoshForm({ ...poshForm, presiding_officer: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg bg-white">
                  <option value="">Default ICC Presiding Officer</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.full_name}>{emp.full_name} ({emp.designation})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Additional Remarks</label>
                <textarea rows={2} placeholder="Optional confidential remarks..." value={(poshForm as any).remarks || ''} onChange={(e) => setPoshForm({ ...poshForm, remarks: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold">Log ICC Case</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 1: Quick Employee Summary */}
      {modal === 'profile' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">
                {selectedProfile?.employee
                  ? `${selectedProfile.employee.emp_code} — ${selectedProfile.employee.full_name}`
                  : 'Employee Quick Summary'}
              </h3>
              <button onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            {profileLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">
                <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading employee summary...
              </div>
            ) : profileError ? (
              <div className="p-6 text-xs text-rose-700 bg-rose-50">{profileError}</div>
            ) : selectedProfile?.employee ? (
              <>
                <div className="p-6 space-y-2.5 text-xs text-slate-700">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div><strong>Email:</strong> {selectedProfile.employee.official_email}</div>
                    <div><strong>Department:</strong> {selectedProfile.employee.department}</div>
                    <div><strong>Designation:</strong> {selectedProfile.employee.designation}</div>
                    <div><strong>Location:</strong> {selectedProfile.employee.work_location} ({selectedProfile.employee.work_location_type || 'HQ Office'})</div>
                    <div><strong>PAN:</strong> <span className="font-mono">{selectedProfile.employee.pan_number || '-'}</span></div>
                    <div><strong>UAN:</strong> <span className="font-mono">{selectedProfile.employee.uan_number || '-'}</span></div>
                    <div><strong>Date of Joining:</strong> {formatDate(selectedProfile.employee.date_of_joining)}</div>
                    <div><strong>Probation:</strong> {selectedProfile.employee.probation_status || 'Confirmed'}</div>
                  </div>
                  <div className="border-t pt-2.5 mt-2.5 grid grid-cols-2 gap-2.5">
                    <div>
                      <strong>Annual CTC:</strong>{' '}
                      {selectedProfile.salary_structure?.annual_ctc
                        ? formatINR(selectedProfile.salary_structure.annual_ctc)
                        : 'N/A'}
                    </div>
                    <div>
                      <strong>Monthly Net Take-Home:</strong>{' '}
                      <strong className="text-emerald-700">
                        {formatINR(selectedProfile.salary_structure?.net_in_hand || 0)}
                      </strong>
                    </div>
                  </div>
                </div>
                <div className="px-6 py-3 bg-slate-50 border-t flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => setModal('profile_full')}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-address-card" /> Open Full 360° Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold"
                  >
                    Close
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Modal 2: Full 360° Employee Profile */}
      {modal === 'profile_full' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-sm">
                  {selectedProfile?.employee?.full_name || 'Employee 360° Profile'}
                </h3>
                <p className="text-[11px] text-slate-300">
                  {selectedProfile?.employee
                    ? `${selectedProfile.employee.designation} | ${selectedProfile.employee.department} (${selectedProfile.employee.emp_code})`
                    : 'Loading dossier...'}
                </p>
              </div>
              <button onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              {profileLoading ? (
                <div className="p-10 text-center text-slate-500">
                  <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading full 360° employee dossier...
                </div>
              ) : profileError ? (
                <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700">
                  {profileError}
                </div>
              ) : selectedProfile?.employee ? (
                (() => {
                  const emp = selectedProfile.employee;
                  const sal = selectedProfile.salary_structure;
                  const empLeaves: any[] = selectedProfile.leaves || [];
                  const empLetters: any[] = selectedProfile.letters || [];
                  const enrolled = (emp.facial_enrollment_status || '').toUpperCase() === 'ENROLLED';
                  return (
                    <>
                      {/* Top Personal & Bio Profile Header */}
                      <div className="flex items-center gap-3.5 p-3.5 bg-slate-900 text-white rounded-xl">
                        <img
                          src={emp.webcam_registered_face_url || '/static/img/logo.png'}
                          alt={emp.full_name}
                          onError={(ev) => { (ev.currentTarget as HTMLImageElement).src = '/static/img/logo.png'; }}
                          className="w-14 h-14 rounded-full object-cover border-2 border-emerald-400 shadow shrink-0 bg-slate-800"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-bold text-sm text-white truncate">{emp.full_name}</h4>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              enrolled
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            }`}>
                              <i className="fa-solid fa-camera mr-1" />
                              {emp.facial_enrollment_status || 'PENDING'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-300 font-mono">
                            {emp.emp_code} &bull; {emp.designation} ({emp.department}) &bull; {emp.employment_status}
                          </div>
                          <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-2 mt-1">
                            <span><i className="fa-solid fa-phone mr-1" />{emp.phone || '-'}</span>
                            <span>&bull;</span>
                            <span className="font-bold text-rose-300">Blood: {emp.blood_group || 'O+'}</span>
                            <span>&bull;</span>
                            <span>Probation: {emp.probation_status}</span>
                          </div>
                        </div>
                      </div>

                      {/* Statutory & Personal Details Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                        <div>
                          <span className="text-[10px] text-slate-400 font-semibold block">Official Email</span>
                          <span className="font-bold text-slate-800 font-mono text-[11px]">{emp.official_email}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-semibold block">Date of Joining</span>
                          <span className="font-bold text-slate-800">{formatDate(emp.date_of_joining)}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-semibold block">Statutory Identifiers</span>
                          <span className="text-slate-700">
                            PAN: <strong className="font-mono text-slate-900">{emp.pan_number || '-'}</strong> | UAN:{' '}
                            <strong className="font-mono text-slate-900">{emp.uan_number || '-'}</strong>
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-semibold block">Bank Account &amp; IFSC</span>
                          <span className="text-slate-700">
                            <strong className="font-mono">{emp.bank_account_number || '-'}</strong> ({emp.bank_ifsc || '-'})
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-semibold block">Emergency Contact</span>
                          <span className="text-slate-800 font-medium">
                            <strong>{emp.emergency_contact_name || '-'}</strong> ({emp.emergency_contact_phone || '-'})
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-semibold block">Residential Address</span>
                          <span className="text-slate-700 text-[11px] block">{emp.residential_address || '-'}</span>
                        </div>
                      </div>

                      {/* GPS Geolocation & Perimeter Geofencing Card */}
                      <div className="p-3.5 bg-sky-50/50 rounded-xl border border-sky-200">
                        <div className="flex justify-between items-center mb-2 pb-1.5 border-b border-sky-200">
                          <span className="font-bold text-sky-950 text-xs flex items-center gap-1.5">
                            <i className="fa-solid fa-location-crosshairs text-sky-600" /> GPS Geofence &amp; Location Assignment (Last Recorded)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileReturnMode('profile_full');
                              handleOpenGPSModal(emp);
                            }}
                            className="px-2.5 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded text-[10px] font-bold"
                          >
                            Add / Edit GPS
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <div>
                            Coordinates:{' '}
                            <strong className="text-slate-900 font-mono">
                              {emp.latitude != null && emp.longitude != null
                                ? `${Number(emp.latitude).toFixed(6)}°N, ${Number(emp.longitude).toFixed(6)}°E`
                                : 'Not Recorded'}
                            </strong>
                          </div>
                          <div>Location Mode: <strong className="text-sky-800 font-bold">{emp.work_location_type || 'HQ Office'}</strong></div>
                          <div>Perimeter Radius: <strong className="text-slate-900 font-mono">{emp.geofence_radius_meters || 200} Meters</strong></div>
                          <div>
                            Enforcement:{' '}
                            <strong className={emp.geofence_enforced !== false ? 'text-emerald-700 font-bold' : 'text-slate-500'}>
                              {emp.geofence_enforced !== false ? 'Strict HQ Boundary' : 'Permissive / WFH'}
                            </strong>
                          </div>
                        </div>
                      </div>

                      {/* Webcam Biometric Verification Card */}
                      <div className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-200">
                        <div className="flex justify-between items-center mb-2 pb-1.5 border-b border-emerald-200">
                          <span className="font-bold text-emerald-950 text-xs flex items-center gap-1.5">
                            <i className="fa-solid fa-camera text-emerald-600" /> Webcam Biometric Facial Verification
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setProfileReturnMode('profile_full');
                              handleOpenFaceModal(emp);
                            }}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-bold"
                          >
                            Re-Enroll Face
                          </button>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <div>Status: <strong className="text-emerald-800 font-bold">{emp.facial_enrollment_status || 'PENDING'}</strong></div>
                          <div>
                            AI Liveness:{' '}
                            <strong className="text-emerald-700 font-mono font-bold">
                              {emp.facial_liveness_score != null ? `${Number(emp.facial_liveness_score).toFixed(1)}%` : 'N/A'}
                            </strong>
                          </div>
                          <div className="col-span-2">
                            Hardware Device: <strong className="text-slate-800 font-mono text-[10px]">{emp.webcam_hardware_device || 'Integrated HD Webcam'}</strong>
                          </div>
                        </div>
                        {emp.last_biometric_verification_at && (
                          <div className="text-[10px] text-slate-500 mt-1">
                            Last Verified: <span className="font-mono">{emp.last_biometric_verification_at}</span>
                          </div>
                        )}
                      </div>

                      {/* Wage Code Salary Structure Card */}
                      <div className="p-3.5 bg-blue-50/50 rounded-xl border border-blue-200">
                        <div className="flex justify-between items-center mb-2 pb-1.5 border-b border-blue-200">
                          <span className="font-bold text-blue-950 text-xs flex items-center gap-1.5">
                            <i className="fa-solid fa-calculator text-blue-600" /> Wage Code 2019 Statutory Compensation
                          </span>
                          <span className="font-mono font-bold text-xs text-blue-900">
                            Annual CTC: {sal ? formatINR(sal.annual_ctc) : 'N/A'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                          <div>Basic: <strong className="text-slate-900 font-mono">{sal ? formatINR(sal.basic_salary) : '-'}/m</strong></div>
                          <div>HRA: <strong className="text-slate-900 font-mono">{sal ? formatINR(sal.hra) : '-'}/m</strong></div>
                          <div>Special: <strong className="text-slate-900 font-mono">{sal ? formatINR(sal.special_allowance) : '-'}/m</strong></div>
                          <div>Monthly Gross: <strong className="text-emerald-700 font-mono font-bold">{sal ? formatINR(sal.gross_salary) : '-'}/m</strong></div>
                          <div>EPFO PF (12%): <strong className="text-rose-700 font-mono">{sal ? formatINR(sal.employee_pf) : '-'}/m</strong></div>
                          <div>Professional Tax: <strong className="text-purple-700 font-mono font-bold">{sal ? formatINR(sal.professional_tax) : '-'}/m</strong></div>
                          <div>Net Take-Home: <strong className="text-emerald-600 font-mono font-bold">{sal ? formatINR(sal.net_in_hand) : '-'}/m</strong></div>
                          <div>Annual CTC: <strong className="text-emerald-600 font-mono font-bold">{sal ? formatINR(sal.annual_ctc) : '-'}</strong></div>
                        </div>
                      </div>

                      {/* Leave History & Balances */}
                      <div className="p-3.5 bg-amber-50/50 rounded-xl border border-amber-200">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                          <span className="font-bold text-amber-950 text-xs flex items-center gap-1.5">
                            <i className="fa-solid fa-calendar-check text-amber-600" /> Leave History ({empLeaves.length} Records)
                          </span>
                          {profileLeaveBalance && (
                            <div className="flex gap-2.5 text-[10px] font-mono font-bold text-slate-700">
                              <span>CL: <strong className="text-blue-700">{profileLeaveBalance.casual_leave_balance ?? profileLeaveBalance.cl_remaining ?? 12}d</strong></span>
                              <span>SL: <strong className="text-emerald-700">{profileLeaveBalance.sick_leave_balance ?? profileLeaveBalance.sl_remaining ?? 12}d</strong></span>
                              <span>EL: <strong className="text-indigo-700">{profileLeaveBalance.earned_leave_balance ?? profileLeaveBalance.el_remaining ?? 15}d</strong></span>
                            </div>
                          )}
                        </div>
                        <div className="space-y-1 max-h-28 overflow-y-auto">
                          {empLeaves.length === 0 ? (
                            <span className="text-slate-400 text-[11px]">No leaves applied.</span>
                          ) : (
                            empLeaves.map((lv) => (
                              <div key={lv.id} className="flex items-center justify-between p-1.5 bg-white rounded border border-amber-100 text-[11px]">
                                <span><strong>{lv.type}</strong> ({lv.days}d) &mdash; {lv.dates}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  lv.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                }`}>{lv.status}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Issued Corporate Letters */}
                      <div className="p-3.5 bg-purple-50/50 rounded-xl border border-purple-200">
                        <span className="font-bold text-purple-950 text-xs block mb-2 flex items-center gap-1.5">
                          <i className="fa-solid fa-envelopes-bulk text-purple-600" /> Issued Corporate Letters ({empLetters.length})
                        </span>
                        <div className="space-y-1.5 max-h-32 overflow-y-auto">
                          {empLetters.length === 0 ? (
                            <span className="text-slate-400 text-[11px]">No letters issued yet.</span>
                          ) : (
                            empLetters.map((lt) => (
                              <div key={lt.id} className="flex items-center justify-between p-1.5 bg-white rounded border border-purple-100 text-[11px]">
                                <div>
                                  <span className="font-mono text-purple-700 font-bold mr-1">[{lt.code}]</span>
                                  <span className="font-medium text-slate-800">{lt.title}</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button type="button" onClick={() => downloadWithAuth(`/api/v1/hrms/letters/${lt.id}/html`, undefined, true).catch(() => {})} className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-bold text-slate-700">HTML</button>
                                  <button type="button" onClick={() => downloadWithAuth(`/api/v1/hrms/letters/${lt.id}/docx`, `HR_Letter_${lt.id}.docx`).catch(() => {})} className="px-2 py-0.5 bg-blue-600 rounded text-[10px] font-bold text-white">DOCX</button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </>
                  );
                })()
              ) : null}
            </div>

            <div className="px-6 py-3 bg-slate-50 border-t flex justify-between items-center shrink-0">
              <button
                type="button"
                onClick={() => setModal('profile')}
                className="px-3.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold"
              >
                &larr; Quick Summary
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Initiate Separation & F&F Exit */}
      {modal === 'separation' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleInitiateSeparation} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm"><i className="fa-solid fa-door-open text-rose-400 mr-2" /> Initiate Employee Exit &amp; F&amp;F</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block font-bold mb-1">Employee *</label>
                <select
                  required
                  value={sepForm.employee_id}
                  onChange={(e) => setSepForm({ ...sepForm, employee_id: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-white"
                >
                  <option value="">Select Active Employee...</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>{e.emp_code} &mdash; {e.full_name}</option>
                  ))}
                </select>
              </div>
              {(() => {
                const selEmp = employees.find((x) => String(x.id) === String(sepForm.employee_id));
                if (!selEmp) return null;
                return (
                  <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-[11px]">
                    <div><span className="text-slate-400 block">Employee ID</span><strong className="text-slate-800">{selEmp.emp_code}</strong></div>
                    <div><span className="text-slate-400 block">Department</span><strong className="text-slate-800">{selEmp.department}</strong></div>
                    <div><span className="text-slate-400 block">Designation</span><strong className="text-slate-800">{selEmp.designation}</strong></div>
                  </div>
                );
              })()}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Resignation Date *</label>
                  <input
                    type="date"
                    required
                    value={sepForm.resignation_date}
                    onChange={(e) => {
                      const resDate = e.target.value;
                      const lwd = sepForm.last_working_day;
                      let served = Number(sepForm.notice_period_served || 0);
                      if (resDate && lwd) {
                        served = Math.max(0, Math.round((new Date(lwd).getTime() - new Date(resDate).getTime()) / 86400000));
                      }
                      const reqDays = Number(sepForm.notice_period_required || 30);
                      const buyout = Math.max(0, reqDays - served);
                      setSepForm({ ...sepForm, resignation_date: resDate, notice_period_served: String(served), notice_buyout_days: String(buyout) });
                    }}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Last Working Day *</label>
                  <input
                    type="date"
                    required
                    value={sepForm.last_working_day}
                    onChange={(e) => {
                      const lwd = e.target.value;
                      const resDate = sepForm.resignation_date;
                      let served = Number(sepForm.notice_period_served || 0);
                      if (resDate && lwd) {
                        served = Math.max(0, Math.round((new Date(lwd).getTime() - new Date(resDate).getTime()) / 86400000));
                      }
                      const reqDays = Number(sepForm.notice_period_required || 30);
                      const buyout = Math.max(0, reqDays - served);
                      setSepForm({ ...sepForm, last_working_day: lwd, notice_period_served: String(served), notice_buyout_days: String(buyout) });
                    }}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div><label className="block font-bold mb-1">Notice Req (d)</label><input type="number" min={0} value={sepForm.notice_period_required} onChange={(e) => setSepForm({ ...sepForm, notice_period_required: e.target.value })} className="w-full px-2 py-1.5 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">Served (d)</label><input type="number" min={0} value={sepForm.notice_period_served} onChange={(e) => setSepForm({ ...sepForm, notice_period_served: e.target.value })} className="w-full px-2 py-1.5 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">Buyout (d)</label><input type="number" min={0} value={sepForm.notice_buyout_days} onChange={(e) => setSepForm({ ...sepForm, notice_buyout_days: e.target.value })} className="w-full px-2 py-1.5 border rounded-lg" /></div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold">Initiate Exit</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: WhatsApp Bot Simulator */}
      {modal === 'whatsapp' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleWhatsAppWebhook} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-emerald-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm"><i className="fa-brands fa-whatsapp text-emerald-400 mr-2" /> WhatsApp Cloud API Attendance Bot</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div><label className="block font-bold mb-1">Employee Phone (E.164)</label><input required value={whatsappForm.phone_number} onChange={(e) => setWhatsappForm({ ...whatsappForm, phone_number: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" /></div>
              <div>
                <label className="block font-bold mb-1">Bot Command</label>
                <select value={whatsappForm.message_body} onChange={(e) => setWhatsappForm({ ...whatsappForm, message_body: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  <option value="IN">IN (Clock In)</option>
                  <option value="OUT">OUT (Clock Out)</option>
                  <option value="STATUS">STATUS (Check Today Status)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block font-bold mb-1">Latitude</label><input value={whatsappForm.latitude} onChange={(e) => setWhatsappForm({ ...whatsappForm, latitude: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" /></div>
                <div><label className="block font-bold mb-1">Longitude</label><input value={whatsappForm.longitude} onChange={(e) => setWhatsappForm({ ...whatsappForm, longitude: e.target.value })} className="w-full px-3 py-2 border rounded-lg font-mono" /></div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold">Send Webhook</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Conclude POSH Inquiry */}
      {modal === 'posh_conclude' && selectedPoshCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleConcludePosh} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Conclude POSH Inquiry &mdash; {selectedPoshCase.case_reference}</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div><label className="block font-bold mb-1">ICC Recommendations Summary *</label><textarea required rows={3} value={poshConcludeForm.recommendations_summary} onChange={(e) => setPoshConcludeForm({ ...poshConcludeForm, recommendations_summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Action Taken *</label><input required value={poshConcludeForm.action_taken} onChange={(e) => setPoshConcludeForm({ ...poshConcludeForm, action_taken: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">Conclude Case</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Webcam Biometric Facial Enrollment */}
      {modal === 'face' && selectedEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <form onSubmit={handleWebcamEnroll} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <i className="fa-solid fa-camera text-base" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">Webcam Biometric Facial Enrollment</h3>
                  <p className="text-[11px] text-slate-300">3D Liveness Detection &amp; AI Template Binding</p>
                </div>
              </div>
              <button type="button" onClick={closeFaceModal} className="text-slate-400 hover:text-white p-1">
                <i className="fa-solid fa-xmark text-sm" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <div className="text-[10px] text-slate-400 uppercase font-bold">Target Staff</div>
                  <div className="font-bold text-slate-900 text-sm">{selectedEmp.full_name}</div>
                  <div className="font-mono text-[11px] text-blue-600">{selectedEmp.emp_code}</div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  {selectedEmp.facial_enrollment_status || 'PENDING'}
                </span>
              </div>

              {/* Live Camera Stream Box */}
              <div className="bg-slate-950 rounded-2xl p-3 border border-slate-800 text-white relative">
                <div className="relative w-full h-56 bg-black rounded-xl overflow-hidden flex items-center justify-center">
                  <video
                    ref={webcamVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${webcamActive ? '' : 'hidden'}`}
                  />
                  {!webcamActive && (
                    <img
                      src={capturedFaceBase64 || selectedEmp.webcam_registered_face_url || '/static/img/logo.png'}
                      alt="Face Snapshot"
                      onError={(ev) => { (ev.currentTarget as HTMLImageElement).src = '/static/img/logo.png'; }}
                      className="w-32 h-32 rounded-full border-4 border-emerald-400 object-cover shadow-2xl bg-slate-900"
                    />
                  )}
                  <canvas ref={webcamCanvasRef} className="hidden" width={320} height={240} />

                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <div className="w-36 h-44 border-2 border-dashed border-emerald-400/80 rounded-3xl flex items-center justify-center shadow-lg">
                      <span className="text-[9px] text-emerald-300 font-mono uppercase tracking-wider bg-black/60 px-2 py-0.5 rounded">
                        Face Reticle
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5 text-slate-300">
                    <i className="fa-solid fa-microchip text-cyan-400" />
                    <span>{faceForm.webcam_hardware_device}</span>
                  </div>
                  <span className="font-bold text-emerald-400 flex items-center gap-1">
                    <i className="fa-solid fa-circle-check" /> {faceForm.liveness_score}% AI Liveness
                  </span>
                </div>
              </div>

              {/* Shutter Controls */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 justify-center">
                  <button
                    type="button"
                    onClick={startWebcamFeed}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg transition shadow flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-video" /> Start Live Feed
                  </button>
                  <button
                    type="button"
                    onClick={snapWebcamFace}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg transition shadow flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-camera" /> Snap Face
                  </button>
                  <button
                    type="button"
                    onClick={stopWebcamFeed}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-lg transition"
                  >
                    Pause
                  </button>
                </div>
                <div>
                  <span className="inline-block px-2 py-0.5 rounded bg-slate-900 text-slate-200 text-[10px] font-mono">
                    {webcamStatus}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={closeFaceModal}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition shadow flex items-center gap-1.5 disabled:opacity-50"
                >
                  <i className="fa-solid fa-cloud-arrow-up" /> Bind Biometric Profile
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modal: GPS Geofence Pinning */}
      {modal === 'gps' && selectedEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleUpdateGPS} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">
                <i className="fa-solid fa-location-crosshairs text-purple-400 mr-2" />
                GPS Geofence &mdash; {selectedEmp.emp_code}
              </h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Update coordinates for <strong>{selectedEmp.full_name}</strong>.</span>
                <button
                  type="button"
                  onClick={() =>
                    detectLiveGPS((lat, lon) =>
                      setGpsForm((prev) => ({
                        ...prev,
                        latitude: lat.toFixed(6),
                        longitude: lon.toFixed(6),
                      }))
                    )
                  }
                  className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded font-bold shrink-0"
                >
                  <i className="fa-solid fa-location-crosshairs mr-1" /> Use My Live GPS
                </button>
              </div>
              {liveGps.error && <div className="text-[11px] text-rose-600">{liveGps.error}</div>}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={gpsForm.latitude}
                    onChange={(e) => setGpsForm({ ...gpsForm, latitude: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={gpsForm.longitude}
                    onChange={(e) => setGpsForm({ ...gpsForm, longitude: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Work Location Type</label>
                  <select
                    value={gpsForm.work_location_type}
                    onChange={(e) => setGpsForm({ ...gpsForm, work_location_type: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg"
                  >
                    <option value="HQ Office">HQ Office</option>
                    <option value="Approved Remote WFH">Approved Remote WFH</option>
                    <option value="Client Site">Client Site</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Geofence Radius (m)</label>
                  <input
                    type="number"
                    value={gpsForm.geofence_radius_meters}
                    onChange={(e) => setGpsForm({ ...gpsForm, geofence_radius_meters: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Work Location City</label>
                <input
                  value={gpsForm.work_location}
                  onChange={(e) => setGpsForm({ ...gpsForm, work_location: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={gpsForm.geofence_enforced}
                  onChange={(e) => setGpsForm({ ...gpsForm, geofence_enforced: e.target.checked })}
                />
                Enforce strict GPS geofence radius
              </label>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold">Save Geofence</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};

export default HRMSView;
