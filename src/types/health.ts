export type AppRoute =
  | 'landing'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'privacy'
  | 'dashboard'
  | 'symptoms'
  | 'wellness'
  | 'fact-checker'
  | 'emergency'
  | 'patterns'
  | 'prescriptions'
  | 'doctor-visit'
  | 'records'
  | 'profile'
  | 'settings'
  | 'admin';

export type EmergencyRegion = 'IN' | 'US' | 'UK' | 'EU';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  age?: number;
  gender?: string;
  emergencyRegion: EmergencyRegion;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  phone?: string;
  authProviders?: string[];
  consentAccepted: boolean;
  consentAcceptedAt?: string;
  createdAt: string;
  updatedAt?: string;
  isDemoUser?: boolean;
  authProvider?: 'firebase' | 'local';
  role?: 'patient' | 'admin';
  photoUrl?: string;
}

export interface SymptomResult {
  urgencyLevel: 'Low' | 'Moderate' | 'High';
  summary: string;
  possibleExplanations: Array<{
    title: string;
    overview: string;
    likelihoodContext: string;
  }>;
  influencingFactors: string[];
  selfCareGuidance: string[];
  whenToSeekCare: string[];
  emergencyWarnings: string[];
  disclaimer: string;
}

export interface WellnessResult {
  summary: string;
  moodAndStressInsight: string;
  relaxationTechniques: Array<{
    title: string;
    duration: string;
    steps: string;
  }>;
  habitSuggestions: string[];
  professionalSupportNote: string;
}

export interface FactCheckResult {
  extractedClaim: string;
  verdict: 'Supported' | 'Misleading' | 'False' | 'Uncertain';
  confidenceNote: string;
  plainLanguageReasoning: string;
  supportedPoints: string[];
  unsupportedOrMissing: string[];
  verificationNotice: string;
  guidance: string;
}

export interface DailyHealthEntry {
  id: string;
  date: string;
  symptoms: string[];
  sleepHours: number;
  moodScore: number;
  stressScore: number;
  foodSummary: string;
  waterLiters: number;
  activityMinutes: number;
}

export interface PatternAnalysisResult {
  overview: string;
  patterns: Array<{
    observedPattern: string;
    relevantEntries: string;
    possibleInterpretation: string;
    suggestedTrackingAction: string;
  }>;
  correlationCaveat: string;
}

export interface PrescriptionMedicine {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  specialInstructions: string;
  confidence: 'clear' | 'needs_verification';
  verificationReason: string;
  source?: 'extracted' | 'manual';
  edited?: boolean;
}

export type RetentionPolicy = 'forever' | '90' | '30';

export interface WorkspacePreferences {
  notificationsEnabled: boolean;
  retentionDays: RetentionPolicy;
}

export interface DoctorVisitResult {
  conciseSummary: string;
  symptomTimeline: string[];
  importantDetails: string[];
  questionsToAsk: string[];
  visitChecklist: string[];
  preparationNote: string;
}

export interface DoctorVisitPrefill {
  mainConcern?: string;
  symptoms?: string;
  duration?: string;
  medicalHistory?: string;
  medications?: string;
  questions?: string;
}

export type HealthRecordType =
  | 'symptom'
  | 'wellness'
  | 'fact-check'
  | 'pattern-log'
  | 'prescription'
  | 'doctor-visit';

export interface HealthRecord {
  id: string;
  userId: string;
  type: HealthRecordType;
  title: string;
  subtitle: string;
  createdAt: string;
  payload: unknown;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  targetRoute?: AppRoute;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  message?: string;
}
