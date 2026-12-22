import React, { useMemo } from 'react';
import {
  Activity,
  ArrowRight,
  Brain,
  ClipboardList,
  Droplets,
  FileText,
  FolderHeart,
  Footprints,
  HeartPulse,
  Moon,
  PhoneCall,
  SearchCheck,
  ShieldAlert,
  Smile,
  Stethoscope,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppRoute, DailyHealthEntry, HealthRecord, HealthRecordType, UserProfile } from '../types/health';
import { getEmergencyDirectory } from '../utils/emergency';
import { sanitizeHealthRecord } from '../utils/storage';
import { EmptyStatePanel, SectionHeading, SummaryMetricCard } from './CommonUI';
import { FeatureCard } from './FeatureCard';

interface DashboardHomeProps {
  user: UserProfile;
  records: HealthRecord[];
  patternEntries: DailyHealthEntry[];
  aiConfigured: boolean;
  onNavigate: (route: AppRoute) => void;
  onOpenRecord: (recordId: string) => void;
}

const FEATURE_CARDS: Array<{
  num: string;
  route: AppRoute;
  title: string;
  desc: string;
  actionLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  urgent?: boolean;
}> = [
  {
    num: '01',
    route: 'symptoms',
    title: 'Smart Symptom & Risk Checker',
    desc: 'Educational risk context and urgency guidance.',
    actionLabel: 'Open Module',
    icon: Stethoscope,
  },
  {
    num: '02',
    route: 'wellness',
    title: 'Mental Wellness Assessment',
    desc: 'Six-dimension mood, stress, and sleep check-in.',
    actionLabel: 'Open Module',
    icon: Brain,
  },
  {
    num: '03',
    route: 'fact-checker',
    title: 'Health Fact Checker',
    desc: 'Separate verified evidence from health myths.',
    actionLabel: 'Open Module',
    icon: SearchCheck,
  },
  {
    num: '04',
    route: 'emergency',
    title: 'Emergency Healthcare Assistance',
    desc: 'Instant 112 access and nearby hospital lookup.',
    actionLabel: 'Open Emergency',
    icon: PhoneCall,
    urgent: true,
  },
  {
    num: '05',
    route: 'patterns',
    title: 'Health Pattern Detective',
    desc: 'Track sleep, hydration, mood, and symptoms.',
    actionLabel: 'Open Module',
    icon: TrendingUp,
  },
  {
    num: '06',
    route: 'prescriptions',
    title: 'Prescription Assistant',
    desc: 'Transcribe medicine names, dosages, and notes.',
    actionLabel: 'Open Module',
    icon: FileText,
  },
  {
    num: '07',
    route: 'doctor-visit',
    title: 'Doctor Visit Preparation',
    desc: 'Organize symptoms and questions into a brief.',
    actionLabel: 'Open Module',
    icon: ClipboardList,
  },
];

const RECORD_TYPE_LABELS: Record<HealthRecordType, string> = {
  symptom: 'Symptom Assessment',
  wellness: 'Mental Wellness Check-In',
  'fact-check': 'Health Fact Check',
  'pattern-log': 'Pattern Analysis',
  prescription: 'Prescription Review',
  'doctor-visit': 'Doctor Visit Brief',
};

export function DashboardHome({
  user,
  records,
  patternEntries,
  aiConfigured,
  onNavigate,
  onOpenRecord,
}: DashboardHomeProps) {
  const emergencyDir = getEmergencyDirectory(user.emergencyRegion);
  const firstName = user.name.trim().split(/\s+/)[0] || 'there';

  const featureCards = useMemo(
    () =>
      FEATURE_CARDS.map((card) =>
        card.route === 'emergency'
          ? {
              ...card,
              desc: `Call ${emergencyDir.primaryNumber} (${emergencyDir.country}) & locate nearby care.`,
            }
          : card,
      ),
    [emergencyDir.country, emergencyDir.primaryNumber],
  );

  const sanitizedRecords = useMemo(() => records.map(sanitizeHealthRecord), [records]);

  const sortedEntries = useMemo(
    () => [...patternEntries].sort((a, b) => a.date.localeCompare(b.date)),
    [patternEntries],
  );

  const entryCount = sortedEntries.length;

  const avgSleep =
    entryCount > 0
      ? (sortedEntries.reduce((acc, e) => acc + e.sleepHours, 0) / entryCount).toFixed(1)
      : '—';

  const avgMood =
    entryCount > 0
      ? (sortedEntries.reduce((acc, e) => acc + e.moodScore, 0) / entryCount).toFixed(1)
      : '—';

  const avgWater =
    entryCount > 0
      ? (sortedEntries.reduce((acc, e) => acc + e.waterLiters, 0) / entryCount).toFixed(1)
      : '—';

  const avgActivity =
    entryCount > 0
      ? Math.round(sortedEntries.reduce((acc, e) => acc + e.activityMinutes, 0) / entryCount)
      : 0;

  const latestWellness = sanitizedRecords.find((r) => r.type === 'wellness');
  const latestWellnessScore =
    latestWellness &&
    typeof latestWellness.payload === 'object' &&
    latestWellness.payload !== null &&
    'score' in latestWellness.payload
      ? `${String((latestWellness.payload as { score: number }).score)}/100`
      : '—';

  const latestWellnessStatus =
    latestWellness &&
    typeof latestWellness.payload === 'object' &&
    latestWellness.payload !== null &&
    'statusLabel' in latestWellness.payload
      ? String((latestWellness.payload as { statusLabel: string }).statusLabel)
      : 'Non-diagnostic self-check';

  const urgencyCounts = useMemo(() => {
    const counts = { High: 0, Moderate: 0, Low: 0 };
    for (const rec of sanitizedRecords) {
      if (rec.type !== 'symptom') continue;
      const payload =
        typeof rec.payload === 'object' && rec.payload !== null ? (rec.payload as Record<string, unknown>) : {};
      const result =
        typeof payload.result === 'object' && payload.result !== null
          ? (payload.result as Record<string, unknown>)
          : {};
      const level = result.urgencyLevel;
      if (level === 'High' || rec.title.includes('High Urgency')) counts.High += 1;
      else if (level === 'Moderate' || rec.title.includes('Moderate Urgency')) counts.Moderate += 1;
      else counts.Low += 1;
    }
    return counts;
  }, [sanitizedRecords]);

  const totalSymptomChecks = urgencyCounts.High + urgencyCounts.Moderate + urgencyCounts.Low;

  const recentSymptomCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of sortedEntries.slice(-14)) {
      for (const sym of entry.symptoms) {
        map.set(sym, (map.get(sym) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([symptom, count]) => ({ symptom, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);
  }, [sortedEntries]);

  const chartData = sortedEntries.slice(-7).map((entry) => ({
    day: entry.date.slice(5),
    sleep: entry.sleepHours,
    mood: entry.moodScore,
    water: entry.waterLiters,
  }));

  const workspaceModeLabel =
    user.authProvider === 'firebase'
      ? 'Cloud Firestore Sync Active'
      : user.isDemoUser
        ? 'Demo Workspace (Browser Storage)'
        : 'Personal Browser Workspace';

  const linkedSignInLabel = useMemo(() => {
    if (user.authProvider !== 'firebase') {
      return user.isDemoUser ? 'Demo Local' : 'Local Email';
    }
    const ids = new Set(user.authProviders ?? []);
    const hasGoogle = ids.has('google.com');
    const hasPassword = ids.has('password');
    if (hasGoogle && hasPassword) return 'Google + Email';
    if (hasGoogle) return 'Google';
    if (hasPassword) return 'Email / Password';
    return 'Cloud Account';
  }, [user.authProvider, user.authProviders, user.isDemoUser]);

  return (
    <div className="space-y-5">
      {/* 1. HERO WELCOME SECTION */}
      <section className="relative overflow-hidden rounded-3xl border border-[#C6A04A]/65 bg-gradient-to-br from-[#FAF6EC] via-[#F5EEDC] to-white p-5 sm:p-6 shadow-sm">
        <svg
          viewBox="0 0 1200 120"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 w-full h-[48px] sm:h-[58px]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="dashHeroWave" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#087A55" stopOpacity="0.10" />
              <stop offset="55%" stopColor="#C6A04A" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#087A55" stopOpacity="0.18" />
            </linearGradient>
          </defs>
          <path
            d="M0,48 C260,14 540,78 860,34 C1040,10 1120,14 1200,32 L1200,120 L0,120 Z"
            fill="url(#dashHeroWave)"
          />
          <path
            d="M0,74 C290,46 610,94 940,54 C1080,38 1140,36 1200,48"
            fill="none"
            stroke="#C6A04A"
            strokeOpacity="0.4"
            strokeWidth="1.8"
          />
        </svg>

        <div className="relative z-10 grid grid-cols-1 xl:grid-cols-12 gap-5 items-center">
          <div className="xl:col-span-8 space-y-3">
            <p className="text-[15px] sm:text-[16px] font-semibold text-[#087A55] leading-snug">
              {workspaceModeLabel} · {emergencyDir.country} ({emergencyDir.primaryNumber})
            </p>

            <h1 className="hc-title-welcome">
              Welcome back, <span className="text-[#087A55]">{user.name}</span>
            </h1>

            <p className="hc-body text-[#57534E] max-w-2xl">
              {aiConfigured
                ? 'Check symptoms, track daily habits, verify claims, or review your personal health archive.'
                : 'Your saved records, wellness scoring, pattern charts, and emergency directory are active.'}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('symptoms')}
                className="hc-btn-primary"
              >
                <Stethoscope className="h-4.5 w-4.5" />
                Check Symptoms
              </button>
              <button
                type="button"
                onClick={() => onNavigate('patterns')}
                className="hc-btn-secondary"
              >
                <Activity className="h-4.5 w-4.5 text-[#087A55]" />
                Log Daily Health
              </button>
              <button
                type="button"
                onClick={() => onNavigate('emergency')}
                className="hc-btn-burgundy"
              >
                <PhoneCall className="h-4.5 w-4.5" />
                Emergency ({emergencyDir.primaryNumber})
              </button>
            </div>
          </div>

          {/* Care Snapshot Panel */}
          <div className="xl:col-span-4 rounded-2xl border border-[#C6A04A]/65 bg-white/95 backdrop-blur-xs p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-3 border-b border-[#C6A04A]/30 pb-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087A55] border border-[#C6A04A] text-white shrink-0">
                  <HeartPulse className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="hc-title-card">Care Snapshot</p>
                  <p className="hc-supporting">Archive &amp; sign-in status</p>
                </div>
              </div>
              <svg viewBox="0 0 64 28" className="w-14 h-6 shrink-0" fill="none" aria-hidden="true">
                <path
                  d="M2 16h12l5-10 7 18 6-12 4 4h26"
                  stroke="#087A55"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <dl className="divide-y divide-[#C6A04A]/25 text-[15px]">
              <div className="py-2 flex items-center justify-between gap-3">
                <dt className="text-[#57534E]">Saved Health Records</dt>
                <dd className="text-[16px] font-bold text-[#087A55] font-mono-tabular">{sanitizedRecords.length}</dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-3">
                <dt className="text-[#57534E]">Pattern Tracking Days</dt>
                <dd className="text-[16px] font-bold text-[#1F2421] font-mono-tabular">{entryCount}</dd>
              </div>
              <div className="py-2 flex items-center justify-between gap-3">
                <dt className="text-[#57534E]">Linked Sign-In</dt>
                <dd className="text-[15px] font-bold text-[#1F2421] truncate">{linkedSignInLabel}</dd>
              </div>
              <div className="pt-2 flex items-center justify-between gap-3">
                <dt className="text-[#57534E]">Storage Consent</dt>
                <dd className={`text-[15px] font-bold ${user.consentAccepted ? 'text-[#087A55]' : 'text-[#741F36]'}`}>
                  {user.consentAccepted ? 'Active' : 'Paused'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* 2. HEALTH OVERVIEW CARDS (4 Equal Rectangular Cream/Gold Cards) */}
      <section aria-label="Health overview metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 auto-rows-fr gap-4">
        <SummaryMetricCard
          label="Saved Health Records"
          value={sanitizedRecords.length}
          note={`Private archive for ${firstName}`}
          icon={FolderHeart}
          tone="emerald"
        />
        <SummaryMetricCard
          label="Symptom Risk Checks"
          value={totalSymptomChecks}
          note={
            totalSymptomChecks > 0
              ? `${urgencyCounts.High} high · ${urgencyCounts.Moderate} mod · ${urgencyCounts.Low} low`
              : 'No saved checks yet'
          }
          icon={ShieldAlert}
          tone={urgencyCounts.High > 0 ? 'burgundy' : 'neutral'}
        />
        <SummaryMetricCard
          label="Latest Wellness Score"
          value={latestWellnessScore}
          note={latestWellnessStatus}
          icon={Brain}
          tone="burgundy"
        />
        <SummaryMetricCard
          label="Avg Sleep Logged"
          value={avgSleep === '—' ? '—' : `${avgSleep} hrs`}
          note={`Across ${entryCount} logged day${entryCount === 1 ? '' : 's'}`}
          icon={Moon}
          tone="emerald"
        />
      </section>

      {/* 3. SEVEN AI HEALTHCARE MODULES */}
      <section className="space-y-4">
        <SectionHeading
          title="Seven"
          accent="Healthcare Modules"
          subtitle="Every care tool in one connected platform"
          actions={
            <button
              type="button"
              onClick={() => onNavigate('records')}
              className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-[#741F36] hover:text-[#087A55] transition-colors whitespace-nowrap"
            >
              <FolderHeart className="h-4.5 w-4.5" />
              View All Records
              <ArrowRight className="h-4 w-4" />
            </button>
          }
        />

        <div
          data-testid="seven-feature-grid"
          className="pt-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 auto-rows-fr gap-x-4 gap-y-5"
        >
          {featureCards.map((card, idx) => (
            <div
              key={card.route}
              className={`min-w-0 h-full ${
                idx < 4 ? 'lg:col-span-3' : 'lg:col-span-4'
              }`}
            >
              <FeatureCard
                num={card.num}
                route={card.route}
                title={card.title}
                description={card.desc}
                actionLabel={card.actionLabel}
                icon={card.icon}
                urgent={card.urgent}
                onClick={() => onNavigate(card.route)}
              />
            </div>
          ))}
        </div>
      </section>

      {/* 4. HEALTH INSIGHTS SECTION */}
      <section className="space-y-3">
        <SectionHeading
          title="Personal"
          accent="Health Insights"
          subtitle="Observed from your logged entries and saved symptom assessments"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Sleep & Mood Chart + Mood/Hydration/Activity Real Summary */}
          <div className="lg:col-span-7 rounded-2xl border border-[#C6A04A]/55 bg-white p-5 flex flex-col justify-between shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="hc-title-subsection">Sleep &amp; Mood Trends</h3>
                <p className="hc-supporting">
                  {chartData.length > 0
                    ? `Latest ${chartData.length} logged day${chartData.length === 1 ? '' : 's'}`
                    : 'Log daily sleep and mood to view trends'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('patterns')}
                className="text-[15px] font-semibold text-[#087A55] hover:underline whitespace-nowrap shrink-0"
              >
                Update Logs
              </button>
            </div>

            {chartData.length > 0 ? (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dashSleepGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#087A55" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#087A55" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="dashMoodGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#741F36" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#741F36" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5DCC5" />
                    <XAxis dataKey="day" tick={{ fontSize: 13, fill: '#57534E' }} />
                    <YAxis tick={{ fontSize: 13, fill: '#57534E' }} domain={[0, 10]} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="sleep"
                      name="Sleep (hrs)"
                      stroke="#087A55"
                      strokeWidth={2.4}
                      fill="url(#dashSleepGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="mood"
                      name="Mood (1-10)"
                      stroke="#741F36"
                      strokeWidth={2.4}
                      fill="url(#dashMoodGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-56 rounded-xl border border-dashed border-[#C6A04A]/65 bg-[#FAF6EC] flex flex-col items-center justify-center p-5 text-center">
                <Activity className="h-8 w-8 text-[#087A55] mb-2" />
                <p className="hc-title-card">No daily logs yet</p>
                <p className="hc-supporting mt-1 max-w-xs">
                  Add a daily check-in in Health Pattern Detective to chart your trends.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('patterns')}
                  className="hc-btn-primary mt-4"
                >
                  Log First Entry
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-[#C6A04A]/30">
              <div className="rounded-xl bg-[#FAF6EC] border border-[#C6A04A]/35 px-4 py-3.5 flex items-center gap-3">
                <Smile className="h-5 w-5 text-[#741F36] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-[#57534E]">Avg Mood</p>
                  <p className="text-[20px] font-bold text-[#1F2421] font-mono-tabular">
                    {avgMood === '—' ? '—' : `${avgMood}/10`}
                  </p>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF6EC] border border-[#C6A04A]/35 px-4 py-3.5 flex items-center gap-3">
                <Droplets className="h-5 w-5 text-[#087A55] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-[#57534E]">Avg Hydration</p>
                  <p className="text-[20px] font-bold text-[#1F2421] font-mono-tabular">
                    {avgWater === '—' ? '—' : `${avgWater} L`}
                  </p>
                </div>
              </div>
              <div className="rounded-xl bg-[#FAF6EC] border border-[#C6A04A]/35 px-4 py-3.5 flex items-center gap-3">
                <Footprints className="h-5 w-5 text-[#087A55] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-[#57534E]">Physical Activity</p>
                  <p className="text-[20px] font-bold text-[#1F2421] font-mono-tabular">
                    {entryCount > 0 ? `${avgActivity} min` : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Insights Column */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-2xl border border-[#C6A04A]/55 bg-[#FAF6EC]/85 p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <h3 className="hc-title-subsection">Recent Health Patterns</h3>
                <button
                  type="button"
                  onClick={() => onNavigate('patterns')}
                  className="text-[15px] font-semibold text-[#087A55] hover:underline whitespace-nowrap"
                >
                  Open Detective
                </button>
              </div>

              {entryCount === 0 ? (
                <p className="hc-supporting">
                  Log daily entries to surface recurring sleep, mood, and symptom patterns.
                </p>
              ) : recentSymptomCounts.length === 0 ? (
                <p className="text-[15px] leading-[1.55] text-[#087A55] font-medium">
                  No symptoms logged across your recent {Math.min(entryCount, 14)} days.
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="text-[15px] text-[#57534E]">
                    Most logged symptoms (last {Math.min(entryCount, 14)} entries):
                  </p>
                  <ul className="divide-y divide-[#C6A04A]/25 text-[15px]">
                    {recentSymptomCounts.map((item) => (
                      <li key={item.symptom} className="py-2 flex items-center justify-between gap-3">
                        <span className="font-semibold text-[#1F2421] truncate">{item.symptom}</span>
                        <span className="font-mono-tabular font-bold text-[#741F36] shrink-0">
                          {item.count} day{item.count === 1 ? '' : 's'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex-1 rounded-2xl border border-[#C6A04A]/55 bg-white p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="hc-title-subsection flex items-center gap-2">
                    <ShieldAlert className="h-5 w-5 text-[#741F36]" />
                    Symptom Urgency Summary
                  </h3>
                  <p className="hc-supporting mt-0.5">
                    {totalSymptomChecks} saved symptom check{totalSymptomChecks === 1 ? '' : 's'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('symptoms')}
                  className="text-[15px] font-semibold text-[#087A55] hover:underline whitespace-nowrap shrink-0"
                >
                  New Check
                </button>
              </div>

              {totalSymptomChecks === 0 ? (
                <div className="rounded-xl border border-dashed border-[#C6A04A]/60 bg-[#FAF6EC] p-4 flex items-center justify-between gap-3">
                  <p className="hc-supporting">No saved symptom checks yet.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('symptoms')}
                    className="hc-btn-primary py-2 px-4"
                  >
                    Check Now
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {[
                    { label: 'Low Urgency', count: urgencyCounts.Low, barClass: 'bg-[#087A55]', textClass: 'text-[#087A55]' },
                    { label: 'Moderate Urgency', count: urgencyCounts.Moderate, barClass: 'bg-[#C6A04A]', textClass: 'text-[#8C6D23]' },
                    { label: 'High Urgency', count: urgencyCounts.High, barClass: 'bg-[#741F36]', textClass: 'text-[#741F36]' },
                  ].map((row) => {
                    const pct = Math.round((row.count / totalSymptomChecks) * 100);
                    return (
                      <div key={row.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[15px]">
                          <span className="font-semibold text-[#1F2421]">{row.label}</span>
                          <span className={`font-bold font-mono-tabular ${row.textClass}`}>
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[#F5EEDC] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${row.barClass}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 5. RECENT ACTIVITY SECTION */}
      <section className="rounded-2xl border border-[#C6A04A]/55 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#C6A04A]/30 pb-3">
          <div>
            <h2 className="hc-title-section">Recent Activity</h2>
            <p className="hc-supporting mt-0.5">Latest saved assessments and care briefs</p>
          </div>
          <div className="flex items-center gap-4 text-[15px]">
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="font-medium text-[#57534E] hover:text-[#1F2421] whitespace-nowrap"
            >
              Retention &amp; Consent
            </button>
            <button
              type="button"
              onClick={() => onNavigate('records')}
              className="inline-flex items-center gap-1 font-semibold text-[#087A55] hover:underline whitespace-nowrap"
            >
              Open Full Archive
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {sanitizedRecords.length === 0 ? (
          <EmptyStatePanel
            icon={FolderHeart}
            title="No saved health activity yet"
            description="Saved results from Symptom Checker, Wellness, Fact Checker, Prescriptions, or Doctor Visit Prep appear here."
            actions={
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('symptoms')}
                  className="hc-btn-primary"
                >
                  Start Symptom Assessment
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('wellness')}
                  className="hc-btn-secondary"
                >
                  Take Wellness Check-In
                </button>
              </>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 auto-rows-fr gap-4">
            {sanitizedRecords.slice(0, 6).map((rec) => (
              <div
                key={rec.id}
                className="box-border w-full h-full min-h-[144px] rounded-2xl border border-[#C6A04A]/45 bg-[#FAF6EC]/60 p-4 sm:p-5 flex flex-col justify-between gap-2.5 hover:border-[#087A55] transition-colors"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[15px] text-[#57534E]">
                    <span className="font-semibold text-[#741F36] truncate">
                      {RECORD_TYPE_LABELS[rec.type] || rec.type}
                    </span>
                    <span className="font-mono-tabular shrink-0">
                      {new Date(rec.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h3 className="hc-title-card line-clamp-2">{rec.title}</h3>
                  <p className="hc-supporting line-clamp-2">{rec.subtitle}</p>
                </div>

                <div className="pt-2.5 border-t border-[#C6A04A]/25 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onOpenRecord(rec.id)}
                    className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-[#087A55] hover:underline whitespace-nowrap"
                  >
                    View Details
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. EMERGENCY QUICK-ACCESS SECTION */}
      <section
        aria-label="Emergency quick access"
        className="relative overflow-hidden rounded-3xl border-2 border-[#C6A04A] bg-[#741F36] text-[#F5EEDC] p-5 sm:p-6 shadow-md"
      >
        <div
          className="pointer-events-none absolute inset-2.5 rounded-2xl border border-[#C6A04A]/35"
          aria-hidden="true"
        />

        <svg
          viewBox="0 0 360 80"
          className="hidden lg:block absolute right-10 top-3 w-72 h-20 opacity-20 pointer-events-none"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M0 44h70l18-28 24 54 20-38 15 12h213"
            stroke="#C6A04A"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#087A55] border border-[#C6A04A] text-white shrink-0">
                <PhoneCall className="h-5.5 w-5.5" />
              </span>
              <span className="text-[15px] font-semibold text-[#C6A04A]">
                Urgent Care Access · {emergencyDir.country}
              </span>
            </div>

            <h2 className="font-display text-[26px] sm:text-[30px] font-extrabold text-white leading-tight">
              Need immediate medical help? Call{' '}
              <span className="text-[#C6A04A] font-mono-tabular">{emergencyDir.primaryNumber}</span>
            </h2>

            <p className="text-[16px] text-[#F5EEDC]/95 leading-[1.6]">
              Direct Emergency: <strong className="font-mono-tabular text-white">{emergencyDir.primaryNumber}</strong>
              {' · '}Ambulance: <strong className="font-mono-tabular text-white">{emergencyDir.ambulanceNumber}</strong>
              {' · '}Mental Health: <strong className="text-white">{emergencyDir.mentalHealthLabel}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={`tel:${emergencyDir.primaryNumber}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#C6A04A] bg-[#5E182B] px-6 py-3.5 text-[16px] font-bold text-white hover:bg-[#4c1322] transition-colors whitespace-nowrap shrink-0"
            >
              <PhoneCall className="h-4.5 w-4.5 text-[#C6A04A]" />
              Call {emergencyDir.primaryNumber}
            </a>
            <button
              type="button"
              onClick={() => onNavigate('emergency')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#087A55] border border-[#C6A04A] px-6 py-3.5 text-[16px] font-bold text-white hover:bg-[#066345] transition-colors whitespace-nowrap shrink-0 shadow-sm"
            >
              Open Emergency Assistance
              <ArrowRight className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
