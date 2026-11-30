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
  created_at: string;
  modules_count?: number;
}

export interface TrainingModule {
  id: number;
  track_id?: number | null;
  module_code: string;
  title: string;
  category: string;
  department: string;
  duration_hours: number;
  level: string;
  is_mandatory: boolean;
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
  module_code?: string;
  title: string;
  category: string;
  department: string;
  duration_hours: number;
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
  employee_role: string;
  department: string;
  total_enrolled: number;
  total_completed: number;
  total_hours_completed: number;
  min_required_hours: number;
  max_recommended_hours: number;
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

export const trainingApi = {
  getOverview: async (): Promise<TrainingAcademyOverview> => {
    const res = await axios.get<TrainingAcademyOverview>('/api/v1/training/overview');
    return res.data;
  },
  getTracks: async (params?: { query?: string; department?: string }): Promise<TrainingTrack[]> => {
    const res = await axios.get<TrainingTrack[]>('/api/v1/training/tracks', {
      params: {
        query: params?.query || undefined,
        department: params?.department && params.department !== 'All' ? params.department : undefined,
      },
    });
    return res.data;
  },
  getModules: async (params?: { query?: string; department?: string; track_id?: number }): Promise<TrainingModule[]> => {
    const res = await axios.get<TrainingModule[]>('/api/v1/training/modules', {
      params: {
        query: params?.query || undefined,
        department: params?.department && params.department !== 'All' ? params.department : undefined,
        track_id: params?.track_id || undefined,
      },
    });
    return res.data;
  },
  getModule: async (moduleId: number): Promise<TrainingModule> => {
    const res = await axios.get<TrainingModule>(`/api/v1/training/modules/${moduleId}`);
    return res.data;
  },
  createModule: async (payload: TrainingModuleCreatePayload): Promise<TrainingModule> => {
    const res = await axios.post<TrainingModule>('/api/v1/training/modules', payload);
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
  createMaterial: async (payload: TrainingMaterialCreatePayload): Promise<TrainingMaterial> => {
    const res = await axios.post<TrainingMaterial>('/api/v1/training/materials', payload);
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
  getEmployeeSummary: async (email = 'siddharth.kulkarni@asperion.in'): Promise<EmployeeTrainingSummary> => {
    const res = await axios.get<EmployeeTrainingSummary>('/api/v1/training/employee/summary', { params: { email } });
    return res.data;
  },
  getLearningIntelligence: async (): Promise<LearningIntelligenceData> => {
    const res = await axios.get<LearningIntelligenceData>('/api/v1/analytics/learning-intelligence');
    return res.data;
  },
};
