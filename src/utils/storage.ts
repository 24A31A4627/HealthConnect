import type {
  AppNotification,
  DailyHealthEntry,
  HealthRecord,
  HealthRecordType,
  RetentionPolicy,
  UserProfile,
  WorkspacePreferences,
} from '../types/health';

const ACCOUNTS_KEY = 'dh_local_accounts_v1';
const SESSION_KEY = 'dh_active_session_v1';

interface StoredAccount {
  profile: UserProfile;
  passwordHash: string;
}

function simpleHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `lh_${(h >>> 0).toString(16)}`;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function getDemoAccount(): UserProfile {
  const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  const demoId = 'user_demo_local';
  const existing = accounts.find((a) => a.profile.id === demoId);
  if (existing) return existing.profile;

  const demoProfile: UserProfile = {
    id: demoId,
    name: 'Aarav Mehta',
    email: 'demo@digitalhealth.local',
    age: 31,
    gender: 'Male',
    emergencyRegion: 'IN',
    emergencyContactName: 'Priya Mehta',
    emergencyContactPhone: '+91 98110 42108',
    consentAccepted: true,
    consentAcceptedAt: new Date().toISOString(),
    createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
    isDemoUser: true,
  };

  accounts.push({
    profile: demoProfile,
    passwordHash: simpleHash('DemoPass123!'),
  });
  writeJson(ACCOUNTS_KEY, accounts);
  seedDemoUserData(demoId);
  return demoProfile;
}

function seedDemoUserData(userId: string): void {
  const patternKey = `dh_patterns_${userId}`;
  if (readJson<DailyHealthEntry[]>(patternKey, []).length === 0) {
    const today = Date.now();
    const dayMs = 86400000;
    const fmt = (offset: number) => new Date(today - offset * dayMs).toISOString().slice(0, 10);

    const sampleLogs: DailyHealthEntry[] = [
      {
        id: 'log_d7',
        date: fmt(6),
        symptoms: ['Mild Headache', 'Eye Strain'],
        sleepHours: 5.5,
        moodScore: 6,
        stressScore: 7,
        foodSummary: 'Oats breakfast, light dal rice, late coffee',
        waterLiters: 1.5,
        activityMinutes: 20,
      },
      {
        id: 'log_d6',
        date: fmt(5),
        symptoms: ['Fatigue'],
        sleepHours: 6.0,
        moodScore: 6,
        stressScore: 6,
        foodSummary: 'Idli sambar, grilled vegetables, green tea',
        waterLiters: 2.0,
        activityMinutes: 30,
      },
      {
        id: 'log_d5',
        date: fmt(4),
        symptoms: [],
        sleepHours: 7.5,
        moodScore: 8,
        stressScore: 4,
        foodSummary: 'Balanced protein bowl, salad, fruit',
        waterLiters: 2.5,
        activityMinutes: 45,
      },
      {
        id: 'log_d4',
        date: fmt(3),
        symptoms: ['Mild Headache'],
        sleepHours: 5.0,
        moodScore: 5,
        stressScore: 8,
        foodSummary: 'Skipped lunch, takeout dinner',
        waterLiters: 1.2,
        activityMinutes: 15,
      },
      {
        id: 'log_d3',
        date: fmt(2),
        symptoms: [],
        sleepHours: 8.0,
        moodScore: 9,
        stressScore: 3,
        foodSummary: 'Home-cooked meals, herbal tea',
        waterLiters: 2.8,
        activityMinutes: 50,
      },
      {
        id: 'log_d2',
        date: fmt(1),
        symptoms: ['Neck Tension'],
        sleepHours: 6.5,
        moodScore: 7,
        stressScore: 5,
        foodSummary: 'Poha, lentil soup, roasted nuts',
        waterLiters: 2.2,
        activityMinutes: 35,
      },
      {
        id: 'log_d1',
        date: fmt(0),
        symptoms: [],
        sleepHours: 7.5,
        moodScore: 8,
        stressScore: 4,
        foodSummary: 'Whole grain toast, vegetables, yogurt',
        waterLiters: 2.6,
        activityMinutes: 40,
      },
    ];
    writeJson(patternKey, sampleLogs);
  }

  const recordsKey = `dh_records_${userId}`;
  if (readJson<HealthRecord[]>(recordsKey, []).length === 0) {
    const sampleRecords: HealthRecord[] = [
      {
        id: 'rec_demo_wellness',
        userId,
        type: 'wellness',
        title: 'Mental Wellness Check-In (Score 74/100)',
        subtitle: 'Balanced mood with mild end-of-week work stress',
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
        payload: {
          score: 74,
          mood: 'Calm',
          stress: 'Moderate',
          sleepQuality: 'Good',
          note: 'Felt much clearer after a 40-minute evening walk.',
        },
      },
      {
        id: 'rec_demo_visit',
        userId,
        type: 'doctor-visit',
        title: 'Annual Preventive Checkup Brief',
        subtitle: 'Prepared summary & 4 questions for primary care physician',
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
        payload: {
          conciseSummary:
            '31-year-old adult scheduling routine annual checkup, noting occasional tension headaches on days with under 6 hours of sleep.',
          questionsToAsk: [
            'Should I check baseline Vitamin D and B12 levels this year?',
            'Are my current screen-break habits sufficient for eye-strain headaches?',
          ],
        },
      },
    ];
    writeJson(recordsKey, sampleRecords);
  }

  const notifKey = `dh_notifications_${userId}`;
  if (readJson<AppNotification[]>(notifKey, []).length === 0) {
    writeJson<AppNotification[]>(notifKey, [
      {
        id: 'notif_1',
        title: 'Local Demo Mode Active',
        message: 'Your sample records are stored locally in this browser. Visit Settings to export or clear data anytime.',
        createdAt: new Date().toISOString(),
        read: false,
        targetRoute: 'settings',
      },
      {
        id: 'notif_2',
        title: '7-Day Pattern Data Ready',
        message: 'View your Sleep, Mood, and Symptom trends inside Health Pattern Detective.',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
        read: false,
        targetRoute: 'patterns',
      },
    ]);
  }
}

export function getActiveUser(): UserProfile | null {
  const sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) return null;
  const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  const found = accounts.find((a) => a.profile.id === sessionId);
  return found ? found.profile : null;
}

export function loginWithCredentials(email: string, password: string): UserProfile {
  const normalized = email.trim().toLowerCase();
  const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  const match = accounts.find((a) => a.profile.email.toLowerCase() === normalized);
  if (!match || match.passwordHash !== simpleHash(password)) {
    throw new Error('Invalid email or password. Use "Continue with Demo Account" or create a new local account.');
  }
  localStorage.setItem(SESSION_KEY, match.profile.id);
  return match.profile;
}

export function loginDemoUser(): UserProfile {
  const demo = getDemoAccount();
  localStorage.setItem(SESSION_KEY, demo.id);
  return demo;
}

export function registerLocalAccount(params: {
  name: string;
  email: string;
  password: string;
  consentAccepted: boolean;
}): UserProfile {
  const normalized = params.email.trim().toLowerCase();
  const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  if (accounts.some((a) => a.profile.email.toLowerCase() === normalized)) {
    throw new Error('An account with this email already exists in this browser.');
  }

  const profile: UserProfile = {
    id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: params.name.trim(),
    email: normalized,
    emergencyRegion: 'IN',
    consentAccepted: params.consentAccepted,
    consentAcceptedAt: params.consentAccepted ? new Date().toISOString() : undefined,
    createdAt: new Date().toISOString(),
    isDemoUser: false,
  };

  accounts.push({
    profile,
    passwordHash: simpleHash(params.password),
  });
  writeJson(ACCOUNTS_KEY, accounts);
  localStorage.setItem(SESSION_KEY, profile.id);
  addNotification(profile.id, {
    title: 'Welcome to HealthConnect',
    message: 'Your private local workspace is ready. Start with any of the seven health modules.',
    targetRoute: 'dashboard',
  });
  return profile;
}

export function resetLocalPassword(email: string, newPassword: string): boolean {
  const normalized = email.trim().toLowerCase();
  const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  const idx = accounts.findIndex((a) => a.profile.email.toLowerCase() === normalized);
  if (idx === -1) return false;
  accounts[idx].passwordHash = simpleHash(newPassword);
  writeJson(ACCOUNTS_KEY, accounts);
  return true;
}

export function updateUserProfile(updated: UserProfile): UserProfile {
  const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  const idx = accounts.findIndex((a) => a.profile.id === updated.id);
  if (idx !== -1) {
    accounts[idx].profile = updated;
    writeJson(ACCOUNTS_KEY, accounts);
  }
  return updated;
}

export function logoutUser(): void {
  localStorage.removeItem(SESSION_KEY);
}

export function sanitizeHealthRecord(rec: HealthRecord): HealthRecord {
  let cleanTitle = typeof rec.title === 'string' && rec.title.trim() ? rec.title.trim() : 'Health Record';
  if (/undefined\s+urgency/i.test(cleanTitle)) {
    const payload = rec.payload as { result?: { urgencyLevel?: unknown } } | undefined;
    const u = payload?.result?.urgencyLevel;
    const validU = u === 'Low' || u === 'Moderate' || u === 'High' ? u : 'Moderate';
    cleanTitle = cleanTitle.replace(/undefined\s+urgency/gi, `${validU} Urgency`);
  }
  const cleanSubtitle = typeof rec.subtitle === 'string' ? rec.subtitle.trim() : '';
  return {
    ...rec,
    title: cleanTitle,
    subtitle: cleanSubtitle,
  };
}

export function getHealthRecords(userId: string): HealthRecord[] {
  const list = readJson<HealthRecord[]>(`dh_records_${userId}`, []).map(sanitizeHealthRecord);
  return [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function saveHealthRecord(params: {
  userId: string;
  type: HealthRecordType;
  title: string;
  subtitle: string;
  payload: unknown;
}): HealthRecord {
  const records = getHealthRecords(params.userId);
  const newRec = sanitizeHealthRecord({
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId: params.userId,
    type: params.type,
    title: params.title,
    subtitle: params.subtitle,
    createdAt: new Date().toISOString(),
    payload: params.payload,
  });
  writeJson(`dh_records_${params.userId}`, [newRec, ...records]);
  return newRec;
}

export function deleteHealthRecord(userId: string, recordId: string): HealthRecord[] {
  const filtered = getHealthRecords(userId).filter((r) => r.id !== recordId);
  writeJson(`dh_records_${userId}`, filtered);
  return filtered;
}

export function getPatternEntries(userId: string): DailyHealthEntry[] {
  const list = readJson<DailyHealthEntry[]>(`dh_patterns_${userId}`, []);
  return [...list].sort((a, b) => a.date.localeCompare(b.date));
}

export function savePatternEntry(userId: string, entry: DailyHealthEntry): DailyHealthEntry[] {
  const current = getPatternEntries(userId).filter((e) => e.id !== entry.id && e.date !== entry.date);
  const next = [...current, entry].sort((a, b) => a.date.localeCompare(b.date));
  writeJson(`dh_patterns_${userId}`, next);
  return next;
}

export function deletePatternEntry(userId: string, entryId: string): DailyHealthEntry[] {
  const next = getPatternEntries(userId).filter((e) => e.id !== entryId);
  writeJson(`dh_patterns_${userId}`, next);
  return next;
}

export function loadSamplePatternEntries(userId: string): DailyHealthEntry[] {
  const today = Date.now();
  const dayMs = 86400000;
  const fmt = (offset: number) => new Date(today - offset * dayMs).toISOString().slice(0, 10);
  const sampleLogs: DailyHealthEntry[] = [
    {
      id: 'sample_7',
      date: fmt(6),
      symptoms: ['Mild Headache', 'Eye Strain'],
      sleepHours: 5.5,
      moodScore: 6,
      stressScore: 7,
      foodSummary: 'Oats, lentil rice, evening coffee',
      waterLiters: 1.5,
      activityMinutes: 20,
    },
    {
      id: 'sample_6',
      date: fmt(5),
      symptoms: ['Fatigue'],
      sleepHours: 6.0,
      moodScore: 6,
      stressScore: 6,
      foodSummary: 'Steamed breakfast, roasted vegetables',
      waterLiters: 2.0,
      activityMinutes: 30,
    },
    {
      id: 'sample_5',
      date: fmt(4),
      symptoms: [],
      sleepHours: 7.5,
      moodScore: 8,
      stressScore: 4,
      foodSummary: 'Protein bowl, mixed greens, fruit',
      waterLiters: 2.5,
      activityMinutes: 45,
    },
    {
      id: 'sample_4',
      date: fmt(3),
      symptoms: ['Mild Headache'],
      sleepHours: 5.0,
      moodScore: 5,
      stressScore: 8,
      foodSummary: 'Skipped lunch, late dinner',
      waterLiters: 1.2,
      activityMinutes: 15,
    },
    {
      id: 'sample_3',
      date: fmt(2),
      symptoms: [],
      sleepHours: 8.0,
      moodScore: 9,
      stressScore: 3,
      foodSummary: 'Home-cooked meals, herbal tea',
      waterLiters: 2.8,
      activityMinutes: 50,
    },
    {
      id: 'sample_2',
      date: fmt(1),
      symptoms: ['Neck Tension'],
      sleepHours: 6.5,
      moodScore: 7,
      stressScore: 5,
      foodSummary: 'Light breakfast, soup, almonds',
      waterLiters: 2.2,
      activityMinutes: 35,
    },
    {
      id: 'sample_1',
      date: fmt(0),
      symptoms: [],
      sleepHours: 7.5,
      moodScore: 8,
      stressScore: 4,
      foodSummary: 'Whole grain toast, greens, yogurt',
      waterLiters: 2.6,
      activityMinutes: 40,
    },
  ];
  writeJson(`dh_patterns_${userId}`, sampleLogs);
  return sampleLogs;
}

export function getNotifications(userId: string): AppNotification[] {
  return readJson<AppNotification[]>(`dh_notifications_${userId}`, []);
}

export function addNotification(
  userId: string,
  item: Omit<AppNotification, 'id' | 'createdAt' | 'read'>,
): AppNotification[] {
  const existing = getNotifications(userId);
  const next: AppNotification[] = [
    {
      ...item,
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      createdAt: new Date().toISOString(),
      read: false,
    },
    ...existing,
  ].slice(0, 20);
  writeJson(`dh_notifications_${userId}`, next);
  return next;
}

export function markAllNotificationsRead(userId: string): AppNotification[] {
  const next = getNotifications(userId).map((n) => ({ ...n, read: true }));
  writeJson(`dh_notifications_${userId}`, next);
  return next;
}

export function clearUserHealthData(userId: string): void {
  localStorage.removeItem(`dh_records_${userId}`);
  localStorage.removeItem(`dh_patterns_${userId}`);
  localStorage.removeItem(`dh_notifications_${userId}`);
}

export function getWorkspacePreferences(userId: string): WorkspacePreferences {
  const raw = readJson<Partial<WorkspacePreferences>>(`dh_prefs_${userId}`, {});
  const retentionDays: RetentionPolicy =
    raw.retentionDays === '30' || raw.retentionDays === '90' || raw.retentionDays === 'forever'
      ? raw.retentionDays
      : 'forever';
  return {
    notificationsEnabled: typeof raw.notificationsEnabled === 'boolean' ? raw.notificationsEnabled : true,
    retentionDays,
  };
}

export function saveWorkspacePreferences(userId: string, prefs: WorkspacePreferences): WorkspacePreferences {
  writeJson(`dh_prefs_${userId}`, prefs);
  return prefs;
}

export function isWithinRetentionWindow(isoOrDate: string, retentionDays: RetentionPolicy): boolean {
  if (retentionDays === 'forever') return true;
  const maxDays = Number(retentionDays);
  const parsed = new Date(isoOrDate).getTime();
  if (!Number.isFinite(parsed)) return true;
  const ageDays = (Date.now() - parsed) / 86400000;
  return ageDays <= maxDays;
}

export function applyLocalRetentionPolicy(
  userId: string,
  retentionDays: RetentionPolicy,
): { records: HealthRecord[]; entries: DailyHealthEntry[]; removedCount: number } {
  const records = getHealthRecords(userId);
  const entries = getPatternEntries(userId);
  if (retentionDays === 'forever') {
    return { records, entries, removedCount: 0 };
  }
  const keptRecords = records.filter((r) => isWithinRetentionWindow(r.createdAt, retentionDays));
  const keptEntries = entries.filter((e) => isWithinRetentionWindow(e.date, retentionDays));
  const removedCount =
    records.length - keptRecords.length + (entries.length - keptEntries.length);

  if (keptRecords.length !== records.length) {
    writeJson(`dh_records_${userId}`, keptRecords);
  }
  if (keptEntries.length !== entries.length) {
    writeJson(`dh_patterns_${userId}`, keptEntries);
  }
  return { records: keptRecords, entries: keptEntries, removedCount };
}

export function savePendingConsentIntent(email: string, consentAccepted: boolean): void {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return;
  localStorage.setItem(`dh_pending_consent_${normalized}`, consentAccepted ? '1' : '0');
}

export function consumePendingConsentIntent(email: string): boolean | null {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const key = `dh_pending_consent_${normalized}`;
  const val = localStorage.getItem(key);
  if (val === null) return null;
  localStorage.removeItem(key);
  return val === '1';
}

export interface MigratableLocalAccountData {
  profile: UserProfile;
  records: HealthRecord[];
  patternEntries: DailyHealthEntry[];
}

export function getLocalAccountsForMigration(email: string): MigratableLocalAccountData[] {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];
  const accounts = readJson<StoredAccount[]>(ACCOUNTS_KEY, []);
  return accounts
    .filter((acc) => !acc.profile.isDemoUser && acc.profile.email.trim().toLowerCase() === normalized)
    .map((acc) => ({
      profile: acc.profile,
      records: getHealthRecords(acc.profile.id),
      patternEntries: getPatternEntries(acc.profile.id),
    }));
}

export function isLocalAccountMigrated(localUserId: string, firebaseUid: string): boolean {
  return localStorage.getItem(`dh_migrated_${localUserId}_to_${firebaseUid}`) === '1';
}

export function markLocalAccountMigrated(localUserId: string, firebaseUid: string): void {
  localStorage.setItem(`dh_migrated_${localUserId}_to_${firebaseUid}`, '1');
}

