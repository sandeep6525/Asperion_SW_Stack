import axios from 'axios';

export interface SyllabusChapter {
  chapter: number;
  title: string;
  duration_mins: number;
  summary: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correct_idx: number;
  explanation?: string;
}

export interface TrainingSubcategory {
  id: number;
  track_id: number;
  code: string;
  name: string;
  description: string;
  sort_order: number;
  is_required: boolean;
  estimated_hours: number;
  is_archived: boolean;
  modules_count: number;
  created_at: string;
}

export interface TrainingTrack {
  id: number;
  track_code: string;
  name: string;
  target_department: string;
  target_roles: string;
  min_training_hours: number;
  max_training_hours: number;
  min_passing_score_pct: number;
  description: string;
  is_mandatory_for_probation: boolean;
  is_active: boolean;
  created_at: string;
  modules_count?: number;
  subcategories?: TrainingSubcategory[];
}

export interface TrainingModule {
  id: number;
  track_id?: number | null;
  subcategory_id?: number | null;
  subcategory_name?: string | null;
  module_code: string;
  title: string;
  category: string;
  department: string;
  duration_hours: number;
  sort_order?: number;
  level: string;
  is_mandatory: boolean;
  is_archived?: boolean;
  learning_objectives: string;
  syllabus: SyllabusChapter[];
  lesson_content: string;
  policy_reference: string;
  quiz: QuizQuestion[];
  passing_score_pct: number;
  created_at: string;
}

export interface TrainingModuleCreatePayload {
  track_id?: number | null;
  subcategory_id?: number | null;
  module_code?: string;
  title: string;
  category: string;
  department: string;
  duration_hours: number;
  sort_order?: number;
  level: string;
  is_mandatory: boolean;
  learning_objectives: string;
  lesson_content: string;
  policy_reference: string;
  passing_score_pct: number;
}

export interface TrainingMaterial {
  id: number;
  material_code?: string;
  title: string;
  category: string;
  department: string;
  target_role?: string;
  doc_type?: string;
  reading_time_mins?: number;
  access_level?: string;
  summary: string;
  content: string;
  external_link?: string;
  linked_module_code?: string;
  linked_sop_code?: string;
  download_count: number;
  created_at: string;
}

export interface TrainingMaterialCreatePayload {
  material_code?: string;
  title: string;
  category: string;
  department: string;
  target_role?: string;
  doc_type: string;
  reading_time_mins: number;
  access_level: string;
  summary: string;
  content: string;
  external_link?: string;
  linked_module_code?: string;
  linked_sop_code?: string;
}

export interface TrainingEnrollment {
  id: number;
  employee_id?: number | null;
  employee_name: string;
  employee_email: string;
  employee_role: string;
  department: string;
  module_id: number;
  module_code: string;
  module_title: string;
  module_duration: number;
  module_level: string;
  status: string;
  progress_pct: number;
  hours_spent: number;
  score_pct: number;
  quiz_attempts: number;
  completed_at?: string | null;
  certificate_id?: string | null;
  enrolled_at: string;
}

export interface TrainingAcademyOverview {
  total_modules: number;
  total_tracks: number;
  total_materials: number;
  total_enrollments: number;
  total_completed_enrollments: number;
  overall_completion_rate_pct: number;
  total_learning_hours_delivered: number;
  mandatory_modules_count: number;
  tracks: TrainingTrack[];
}

export interface EmployeeTrainingSummary {
  employee_name: string;
  employee_email?: string | null;
  employee_role: string;
  department: string;
  total_enrolled: number;
  total_completed: number;
  total_hours_completed: number;
  min_required_hours: number;
  max_recommended_hours: number;
  outstanding_hours: number;
  probation_clearance_ready: boolean;
  compliance_status: string;
  enrollments: TrainingEnrollment[];
}

export interface QuizResult {
  score_pct: number;
  passed: boolean;
  correct_count: number;
  total_questions: number;
  certificate_id?: string | null;
  feedback: string;
}

export interface LearningIntelligenceData {
  department_hours: {
    labels: string[];
    delivered_hours: number[];
    min_required_threshold: number;
  };
  track_completion: {
    labels: string[];
    completion_percentages: number[];
  };
  quiz_score_distribution: {
    labels: string[];
    counts: number[];
  };
  top_materials: Array<{
    code: string;
    title: string;
    category: string;
    doc_type: string;
    reads: number;
  }>;
}

const actorHeaders = (email?: string) => (email ? { 'X-User-Email': email } : {});

export const trainingApi = {
  getOverview: async (): Promise<TrainingAcademyOverview> => {
    const res = await axios.get<TrainingAcademyOverview>('/api/v1/training/overview');
    return res.data;
  },
  getTracks: async (params?: { query?: string; department?: string; include_archived?: boolean }): Promise<TrainingTrack[]> => {
    const res = await axios.get<TrainingTrack[]>('/api/v1/training/tracks', {
      params: {
        query: params?.query || undefined,
        department: params?.department && params.department !== 'All' ? params.department : undefined,
        include_archived: params?.include_archived || undefined,
      },
    });
    return res.data;
  },
  createTrack: async (payload: Partial<TrainingTrack>, actorEmail?: string): Promise<TrainingTrack> => {
    const res = await axios.post<TrainingTrack>('/api/v1/training/tracks', payload, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  updateTrack: async (trackId: number, payload: Partial<TrainingTrack>, actorEmail?: string): Promise<TrainingTrack> => {
    const res = await axios.patch<TrainingTrack>(`/api/v1/training/tracks/${trackId}`, payload, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  toggleArchiveTrack: async (trackId: number, actorEmail?: string): Promise<TrainingTrack> => {
    const res = await axios.patch<TrainingTrack>(`/api/v1/training/tracks/${trackId}/archive`, null, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  createSubcategory: async (payload: Partial<TrainingSubcategory>, actorEmail?: string): Promise<TrainingSubcategory> => {
    const res = await axios.post<TrainingSubcategory>('/api/v1/training/subcategories', payload, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  updateSubcategory: async (subId: number, payload: Partial<TrainingSubcategory>, actorEmail?: string): Promise<TrainingSubcategory> => {
    const res = await axios.patch<TrainingSubcategory>(`/api/v1/training/subcategories/${subId}`, payload, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  reorderSubcategories: async (trackId: number, orderedIds: number[], actorEmail?: string): Promise<TrainingSubcategory[]> => {
    const res = await axios.post<TrainingSubcategory[]>('/api/v1/training/subcategories/reorder', { track_id: trackId, ordered_ids: orderedIds }, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  toggleArchiveSubcategory: async (subId: number, actorEmail?: string): Promise<TrainingSubcategory> => {
    const res = await axios.patch<TrainingSubcategory>(`/api/v1/training/subcategories/${subId}/archive`, null, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  getModules: async (params?: { query?: string; department?: string; track_id?: number; subcategory_id?: number; include_archived?: boolean }): Promise<TrainingModule[]> => {
    const res = await axios.get<TrainingModule[]>('/api/v1/training/modules', {
      params: {
        query: params?.query || undefined,
        department: params?.department && params.department !== 'All' ? params.department : undefined,
        track_id: params?.track_id || undefined,
        subcategory_id: params?.subcategory_id || undefined,
        include_archived: params?.include_archived || undefined,
      },
    });
    return res.data;
  },
  getModule: async (moduleId: number): Promise<TrainingModule> => {
    const res = await axios.get<TrainingModule>(`/api/v1/training/modules/${moduleId}`);
    return res.data;
  },
  createModule: async (payload: TrainingModuleCreatePayload, actorEmail?: string): Promise<TrainingModule> => {
    const res = await axios.post<TrainingModule>('/api/v1/training/modules', payload, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  updateModule: async (moduleId: number, payload: Partial<TrainingModuleCreatePayload>, actorEmail?: string): Promise<TrainingModule> => {
    const res = await axios.patch<TrainingModule>(`/api/v1/training/modules/${moduleId}`, payload, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  toggleArchiveModule: async (moduleId: number, actorEmail?: string): Promise<TrainingModule> => {
    const res = await axios.patch<TrainingModule>(`/api/v1/training/modules/${moduleId}/archive`, null, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  getMaterials: async (params?: { query?: string; department?: string }): Promise<TrainingMaterial[]> => {
    const res = await axios.get<TrainingMaterial[]>('/api/v1/training/materials', {
      params: {
        query: params?.query || undefined,
        department: params?.department && params.department !== 'All' ? params.department : undefined,
      },
    });
    return res.data;
  },
  getMaterial: async (materialId: number): Promise<TrainingMaterial> => {
    const res = await axios.get<TrainingMaterial>(`/api/v1/training/materials/${materialId}`);
    return res.data;
  },
  uploadMaterialFile: async (file: File, actorEmail?: string): Promise<{ filename: string; size_bytes: number; url: string }> => {
    const fd = new FormData();
    fd.append('file', file);
    const res = await axios.post<{ filename: string; size_bytes: number; url: string }>('/api/v1/training/materials/upload', fd, {
      headers: { ...actorHeaders(actorEmail), 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },
  createMaterial: async (payload: TrainingMaterialCreatePayload, actorEmail?: string): Promise<TrainingMaterial> => {
    const res = await axios.post<TrainingMaterial>('/api/v1/training/materials', payload, { headers: actorHeaders(actorEmail) });
    return res.data;
  },
  getEnrollments: async (): Promise<TrainingEnrollment[]> => {
    const res = await axios.get<TrainingEnrollment[]>('/api/v1/training/enrollments');
    return res.data;
  },
  enroll: async (payload: {
    employee_name: string;
    employee_email: string;
    employee_role: string;
    department: string;
    module_id: number;
  }): Promise<TrainingEnrollment> => {
    const res = await axios.post<TrainingEnrollment>('/api/v1/training/enrollments', payload);
    return res.data;
  },
  submitQuiz: async (enrollmentId: number, answers: number[]): Promise<QuizResult> => {
    const res = await axios.post<QuizResult>(`/api/v1/training/enrollments/${enrollmentId}/submit-quiz`, { answers });
    return res.data;
  },
  getEmployeeSummary: async (email?: string): Promise<EmployeeTrainingSummary> => {
    const res = await axios.get<EmployeeTrainingSummary>('/api/v1/training/employee/summary', {
      params: email ? { email } : undefined,
      headers: actorHeaders(email),
    });
    return res.data;
  },
  getLearningIntelligence: async (): Promise<LearningIntelligenceData> => {
    const res = await axios.get<LearningIntelligenceData>('/api/v1/analytics/learning-intelligence');
    return res.data;
  },
};
