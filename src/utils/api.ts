import type {
  DailyHealthEntry,
  DoctorVisitResult,
  FactCheckResult,
  PatternAnalysisResult,
  PrescriptionMedicine,
  SymptomResult,
  WellnessResult,
} from '../types/health';

export interface ServerHealthStatus {
  status: string;
  aiConfigured: boolean;
  firebaseConfigured?: boolean;
  model: string;
}

export interface NearbyFacility {
  id: string;
  name: string;
  type: string;
  emergencyUnit: boolean;
  phone: string | null;
  address: string | null;
  lat: number;
  lng: number;
  distanceKm: number;
}

export class ApiRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string } & T;
  if (!res.ok) {
    throw new ApiRequestError(data.error || `Request failed with status ${res.status}`, res.status, data.code);
  }
  return data;
}

export async function fetchServerHealth(): Promise<ServerHealthStatus> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    return { status: 'error', aiConfigured: false, model: 'gemini-4-hydrogen' };
  }
  return (await res.json()) as ServerHealthStatus;
}

export function analyzeSymptoms(payload: {
  age: number;
  gender: string;
  symptoms: string[];
  duration: string;
  severity: 'Mild' | 'Moderate' | 'Severe';
  details: string;
}): Promise<SymptomResult> {
  return postJson<SymptomResult>('/api/ai/symptoms', payload);
}

export function analyzeMentalWellness(payload: {
  mood: string;
  stress: string;
  sleepQuality: string;
  anxietyFrequency: string;
  emotionalWellbeing: string;
  energyLevel: string;
  computedScore: number;
  notes: string;
}): Promise<WellnessResult> {
  return postJson<WellnessResult>('/api/ai/wellness', payload);
}

export function analyzeHealthClaim(claim: string): Promise<FactCheckResult> {
  return postJson<FactCheckResult>('/api/ai/fact-check', { claim });
}

export function analyzeHealthPatterns(entries: DailyHealthEntry[]): Promise<PatternAnalysisResult> {
  return postJson<PatternAnalysisResult>('/api/ai/patterns', { entries });
}

export async function extractPrescription(payload: {
  fileBase64: string;
  mimeType: string;
  fileName: string;
}): Promise<{
  medicines: PrescriptionMedicine[];
  generalNotes: string;
  safetyReminder: string;
}> {
  const raw = await postJson<{
    medicines: Array<Omit<PrescriptionMedicine, 'id'>>;
    generalNotes: string;
    safetyReminder: string;
  }>('/api/ai/prescription', payload);
  return {
    ...raw,
    medicines: (raw.medicines ?? []).map((m, idx) => ({
      ...m,
      id: `med_${Date.now()}_${idx}`,
      source: 'extracted',
      edited: false,
    })),
  };
}

export function generateDoctorVisitSummary(payload: {
  mainConcern: string;
  symptoms: string;
  duration: string;
  medicalHistory: string;
  medications: string;
  questions: string;
}): Promise<DoctorVisitResult> {
  return postJson<DoctorVisitResult>('/api/ai/doctor-visit', payload);
}

export async function fetchNearbyHospitals(lat: number, lng: number): Promise<{
  facilities: NearbyFacility[];
  error?: string;
}> {
  const res = await fetch(`/api/nearby-hospitals?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
  const data = (await res.json().catch(() => ({ facilities: [], error: 'Unable to reach facility lookup.' }))) as {
    facilities: NearbyFacility[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to query nearby hospitals.');
  }
  return data;
}
