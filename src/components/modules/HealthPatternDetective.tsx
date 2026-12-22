import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookmarkCheck,
  Calendar,
  Droplets,
  FolderHeart,
  Moon,
  Pencil,
  PlusCircle,
  Smile,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppRoute, DailyHealthEntry, PatternAnalysisResult } from '../../types/health';
import { analyzeHealthPatterns } from '../../utils/api';
import {
  AiErrorAlert,
  EmptyStatePanel,
  MedicalDisclaimerBanner,
  ModulePageHeader,
  SectionHeading,
  SkeletonBlock,
  StatusBadge,
  SummaryMetricCard,
  UniformCard,
  scrollElementIntoView,
} from '../CommonUI';

const QUICK_LOG_SYMPTOMS = [
  'Mild Headache',
  'Fatigue',
  'Eye Strain',
  'Neck Tension',
  'Digestive Discomfort',
  'Restless Sleep',
];

interface HealthPatternDetectiveProps {
  entries: DailyHealthEntry[];
  onSaveEntry: (entry: DailyHealthEntry) => Promise<boolean>;
  onDeleteEntry: (id: string) => void;
  onLoadSample: () => void;
  onSavePatternRecord?: (title: string, subtitle: string, payload: unknown) => Promise<boolean>;
  onNavigate?: (route: AppRoute) => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

function getDateDaysAgo(daysBack: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysBack);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isSampleEntry(entry: DailyHealthEntry): boolean {
  return entry.id.startsWith('sample_') || /^log_d\d+$/.test(entry.id);
}

function buildLocalStatisticalFallback(entries: DailyHealthEntry[]): PatternAnalysisResult {
  const count = entries.length;
  const avgSleep = entries.reduce((acc, e) => acc + e.sleepHours, 0) / count;
  const avgMood = entries.reduce((acc, e) => acc + e.moodScore, 0) / count;
  const avgStress = entries.reduce((acc, e) => acc + e.stressScore, 0) / count;
  const avgWater = entries.reduce((acc, e) => acc + e.waterLiters, 0) / count;
  const avgActivity = entries.reduce((acc, e) => acc + e.activityMinutes, 0) / count;

  const withSymptoms = entries.filter((e) => e.symptoms.length > 0);
  const withoutSymptoms = entries.filter((e) => e.symptoms.length === 0);

  const patterns: PatternAnalysisResult['patterns'] = [];

  if (withSymptoms.length > 0 && withoutSymptoms.length > 0) {
    const symSleep = withSymptoms.reduce((acc, e) => acc + e.sleepHours, 0) / withSymptoms.length;
    const clearSleep = withoutSymptoms.reduce((acc, e) => acc + e.sleepHours, 0) / withoutSymptoms.length;
    const symDates = withSymptoms.map((e) => `${e.date} (${e.sleepHours}h)`).join(', ');
    patterns.push({
      observedPattern:
        symSleep < clearSleep
          ? 'Lower Sleep on Symptom Days'
          : 'Sleep Comparison Across Symptom vs. Symptom-Free Days',
      relevantEntries: symDates,
      possibleInterpretation: `Across your logged dates, average sleep was ${symSleep.toFixed(1)} hrs on days with symptoms vs. ${clearSleep.toFixed(1)} hrs on symptom-free days.`,
      suggestedTrackingAction:
        'Keep logging bedtime consistency and morning energy to share with your clinician.',
    });
  }

  const highStressDays = entries.filter((e) => e.stressScore >= 7);
  if (highStressDays.length > 0) {
    patterns.push({
      observedPattern: 'Higher-Stress Days Logged (Stress ≥ 7/10)',
      relevantEntries: highStressDays.map((e) => `${e.date} (Stress ${e.stressScore}/10, Mood ${e.moodScore}/10)`).join(', '),
      possibleInterpretation: `On ${highStressDays.length} of ${count} logged days, stress was 7/10 or higher, averaging ${(highStressDays.reduce((a, e) => a + e.moodScore, 0) / highStressDays.length).toFixed(1)}/10 mood.`,
      suggestedTrackingAction:
        'Note whether heavy workload, caffeine timing, or short sleep preceded high-stress logs.',
    });
  }

  const lowWaterDays = entries.filter((e) => e.waterLiters < 1.8);
  if (lowWaterDays.length > 0) {
    patterns.push({
      observedPattern: 'Lower Hydration Days (< 1.8 L)',
      relevantEntries: lowWaterDays.map((e) => `${e.date} (${e.waterLiters} L)`).join(', '),
      possibleInterpretation: `${lowWaterDays.length} entry/entries recorded under 1.8 L of water compared with your overall average of ${avgWater.toFixed(1)} L.`,
      suggestedTrackingAction:
        'Track midday water intake alongside afternoon headaches or fatigue.',
    });
  }

  if (patterns.length === 0) {
    patterns.push({
      observedPattern: 'Baseline Multi-Day Metric Summary',
      relevantEntries: `${entries[0].date} to ${entries[entries.length - 1].date}`,
      possibleInterpretation: `Average sleep: ${avgSleep.toFixed(1)} hrs · Mood: ${avgMood.toFixed(1)}/10 · Stress: ${avgStress.toFixed(1)}/10 · Activity: ${Math.round(avgActivity)} min/day.`,
      suggestedTrackingAction:
        'Continue logging for at least 14 days to compare weekday and weekend habits.',
    });
  }

  return {
    overview: `Statistical summary computed directly from your ${count} logged daily entries (${entries[0].date} to ${entries[entries.length - 1].date}): Avg Sleep ${avgSleep.toFixed(1)} hrs, Avg Mood ${avgMood.toFixed(1)}/10, Avg Stress ${avgStress.toFixed(1)}/10, Avg Water ${avgWater.toFixed(1)} L, Avg Activity ${Math.round(avgActivity)} min.`,
    patterns,
    correlationCaveat:
      'Local statistical fallback (AI pattern service unavailable). Observed numbers reflect your logged entries only and do not establish medical causation.',
  };
}

export function HealthPatternDetective({
  entries,
  onSaveEntry,
  onDeleteEntry,
  onLoadSample,
  onSavePatternRecord,
  onNavigate,
  onShowToast,
}: HealthPatternDetectiveProps) {
  const logFormRef = useRef<HTMLFormElement | null>(null);
  const analysisRef = useRef<HTMLElement | null>(null);
  const trendsRef = useRef<HTMLDivElement | null>(null);
  const entriesTableRef = useRef<HTMLDivElement | null>(null);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sleepHours, setSleepHours] = useState('7');
  const [moodScore, setMoodScore] = useState('7');
  const [stressScore, setStressScore] = useState('4');
  const [waterLiters, setWaterLiters] = useState('2.2');
  const [activityMinutes, setActivityMinutes] = useState('35');
  const [foodSummary, setFoodSummary] = useState('');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [customSymptom, setCustomSymptom] = useState('');
  const [range, setRange] = useState<'7d' | '30d' | 'all'>('7d');

  const [savingEntry, setSavingEntry] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [analysis, setAnalysis] = useState<PatternAnalysisResult | null>(null);
  const [savingAnalysis, setSavingAnalysis] = useState(false);
  const [savedAnalysis, setSavedAnalysis] = useState(false);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);

  const visibleEntries = useMemo(() => {
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    if (range === 'all') return sorted;
    const cutoff = getDateDaysAgo(range === '7d' ? 6 : 29);
    return sorted.filter((entry) => entry.date >= cutoff);
  }, [entries, range]);

  const existingDateMatch = useMemo(() => entries.find((e) => e.date === date), [entries, date]);
  const hasSampleEntries = useMemo(() => entries.some(isSampleEntry), [entries]);

  const symptomFrequencyData = useMemo(() => {
    const counts = new Map<string, number>();
    visibleEntries.forEach((entry) => {
      entry.symptoms.forEach((sym) => {
        counts.set(sym, (counts.get(sym) ?? 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .map(([symptom, count]) => ({ symptom, count }))
      .sort((a, b) => b.count - a.count);
  }, [visibleEntries]);

  const toggleSymptom = (sym: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((item) => item !== sym) : [...prev, sym],
    );
  };

  const handleLoadEntryIntoForm = (entry: DailyHealthEntry) => {
    setDate(entry.date);
    setSleepHours(String(entry.sleepHours));
    setMoodScore(String(entry.moodScore));
    setStressScore(String(entry.stressScore));
    setWaterLiters(String(entry.waterLiters));
    setActivityMinutes(String(entry.activityMinutes));
    setFoodSummary(entry.foodSummary === 'Not recorded' ? '' : entry.foodSummary);
    const quick = entry.symptoms.filter((s) => QUICK_LOG_SYMPTOMS.includes(s));
    const extras = entry.symptoms.filter((s) => !QUICK_LOG_SYMPTOMS.includes(s));
    setSelectedSymptoms(quick);
    setCustomSymptom(extras.join(', '));
    onShowToast('info', `Editing log for ${entry.date}`, 'Update values above and save.');
    scrollElementIntoView(logFormRef.current);
  };

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const sleep = Number(sleepHours);
    const mood = Number(moodScore);
    const stress = Number(stressScore);
    const water = Number(waterLiters);
    const activity = Number(activityMinutes);

    if (!date) {
      onShowToast('error', 'Date required', 'Please select a valid calendar date.');
      return;
    }
    if (!sleepHours.trim() || !Number.isFinite(sleep) || sleep < 0 || sleep > 24) {
      onShowToast('error', 'Invalid sleep value', 'Enter sleep hours between 0 and 24.');
      return;
    }
    if (!moodScore.trim() || !Number.isFinite(mood) || mood < 1 || mood > 10) {
      onShowToast('error', 'Invalid mood score', 'Enter a mood score between 1 and 10.');
      return;
    }
    if (!stressScore.trim() || !Number.isFinite(stress) || stress < 1 || stress > 10) {
      onShowToast('error', 'Invalid stress score', 'Enter a stress score between 1 and 10.');
      return;
    }
    if (!waterLiters.trim() || !Number.isFinite(water) || water < 0 || water > 20) {
      onShowToast('error', 'Invalid water intake', 'Enter water intake between 0 and 20 liters.');
      return;
    }
    if (!activityMinutes.trim() || !Number.isFinite(activity) || activity < 0 || activity > 600) {
      onShowToast('error', 'Invalid activity minutes', 'Enter physical activity between 0 and 600 minutes.');
      return;
    }

    const extraSymptoms = customSymptom
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const combinedSymptoms = Array.from(new Set([...selectedSymptoms, ...extraSymptoms]));

    setSavingEntry(true);
    const ok = await onSaveEntry({
      id: `log_${date}`,
      date,
      symptoms: combinedSymptoms,
      sleepHours: Number(sleep.toFixed(1)),
      moodScore: Math.round(mood),
      stressScore: Math.round(stress),
      foodSummary: foodSummary.trim() || 'Not recorded',
      waterLiters: Number(water.toFixed(1)),
      activityMinutes: Math.round(activity),
    });
    setSavingEntry(false);

    if (ok) {
      setCustomSymptom('');
      setSelectedSymptoms([]);
      setFoodSummary('');
      onShowToast(
        'success',
        existingDateMatch ? 'Daily health entry updated' : 'Daily health entry saved',
        `${existingDateMatch ? 'Updated' : 'Logged'} data for ${date}.`,
      );
    }
  };

  const runPatternAnalysis = async () => {
    setAiError(null);
    setUsedFallback(false);
    setSavedAnalysis(false);
    const dataset = visibleEntries.length >= 3 ? visibleEntries : entries;
    if (dataset.length < 3) {
      setAiError('Log at least 3 daily entries (or load the 7-day sample dataset) before running pattern analysis.');
      return;
    }
    setLoadingAi(true);
    try {
      const res = await analyzeHealthPatterns(dataset);
      setAnalysis(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI pattern analysis.';
      setAiError(`${msg} Showing statistical observations calculated directly from your logged entries.`);
      setAnalysis(buildLocalStatisticalFallback(dataset));
      setUsedFallback(true);
    } finally {
      setLoadingAi(false);
      window.setTimeout(() => scrollElementIntoView(analysisRef.current), 60);
    }
  };

  const handleSaveAnalysisRecord = async () => {
    if (!analysis || !onSavePatternRecord || savingAnalysis || savedAnalysis) return;
    const dataset = visibleEntries.length > 0 ? visibleEntries : entries;
    const span =
      dataset.length > 0 ? `${dataset[0].date} to ${dataset[dataset.length - 1].date}` : 'Logged entries';
    setSavingAnalysis(true);
    const ok = await onSavePatternRecord(
      `Health Pattern Summary (${dataset.length} entries)`,
      `${span} · ${analysis.patterns.length} observed pattern${analysis.patterns.length === 1 ? '' : 's'}`,
      {
        range,
        entryCount: dataset.length,
        dateSpan: span,
        analysis,
        mode: usedFallback ? 'local-statistical' : 'ai-assisted',
      },
    );
    setSavingAnalysis(false);
    if (ok) {
      setSavedAnalysis(true);
      onShowToast('success', 'Saved to My Health Records', 'Pattern analysis summary archived.');
    }
  };

  const avgSleep =
    visibleEntries.length > 0
      ? (visibleEntries.reduce((acc, e) => acc + e.sleepHours, 0) / visibleEntries.length).toFixed(1)
      : '—';
  const avgMood =
    visibleEntries.length > 0
      ? (visibleEntries.reduce((acc, e) => acc + e.moodScore, 0) / visibleEntries.length).toFixed(1)
      : '—';
  const avgWater =
    visibleEntries.length > 0
      ? (visibleEntries.reduce((acc, e) => acc + e.waterLiters, 0) / visibleEntries.length).toFixed(1)
      : '—';
  const avgActivity =
    visibleEntries.length > 0
      ? Math.round(visibleEntries.reduce((acc, e) => acc + e.activityMinutes, 0) / visibleEntries.length)
      : null;

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={TrendingUp}
        kicker="Daily Tracking · Trend Analysis"
        title="Personal Health Pattern Detective"
        description="Log daily sleep, mood, hydration, nutrition, movement, and symptoms to observe personal trends."
        actions={
          <>
            {entries.length === 0 && (
              <button type="button" onClick={onLoadSample} className="hc-btn-cream">
                Load 7-Day Sample Data
              </button>
            )}
            <button
              type="button"
              onClick={() => void runPatternAnalysis()}
              disabled={loadingAi}
              className="hc-btn-primary"
            >
              <Sparkles className="h-4 w-4 text-[#F5EEDC]" />
              {loadingAi ? 'Detecting Patterns...' : 'Detect AI Patterns'}
            </button>
          </>
        }
      />

      <MedicalDisclaimerBanner text="Correlation is not causation: Observed lifestyle and symptom trends are descriptive summaries from your entries—not medical predictions or diagnoses." />

      <nav aria-label="Pattern Detective sections" className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#C6A04A]/45 bg-white px-4 py-3 shadow-2xs">
        <span className="text-[15px] font-semibold text-[#57534E] mr-1">Jump to:</span>
        <button
          type="button"
          onClick={() => scrollElementIntoView(logFormRef.current)}
          className="rounded-lg border border-[#C6A04A]/45 bg-[#FAF6EC] px-3.5 py-1.5 text-[15px] font-semibold text-[#1F2421] hover:border-[#087A55] transition-colors"
        >
          Log Entry
        </button>
        {analysis && (
          <button
            type="button"
            onClick={() => scrollElementIntoView(analysisRef.current)}
            className="rounded-lg border border-[#C6A04A]/45 bg-[#FAF6EC] px-3.5 py-1.5 text-[15px] font-semibold text-[#1F2421] hover:border-[#087A55] transition-colors"
          >
            Pattern Analysis
          </button>
        )}
        <button
          type="button"
          onClick={() => scrollElementIntoView(trendsRef.current)}
          className="rounded-lg border border-[#C6A04A]/45 bg-[#FAF6EC] px-3.5 py-1.5 text-[15px] font-semibold text-[#1F2421] hover:border-[#087A55] transition-colors"
        >
          Visual Trends
        </button>
        {visibleEntries.length > 0 && (
          <button
            type="button"
            onClick={() => scrollElementIntoView(entriesTableRef.current)}
            className="rounded-lg border border-[#C6A04A]/45 bg-[#FAF6EC] px-3.5 py-1.5 text-[15px] font-semibold text-[#1F2421] hover:border-[#087A55] transition-colors"
          >
            Entries Table ({visibleEntries.length})
          </button>
        )}
      </nav>

      {hasSampleEntries && (
        <div className="rounded-xl border border-[#C6A04A]/55 bg-[#FAF6EC] px-4 py-3 text-[15px] text-[#57534E]">
          <strong className="text-[#1F2421]">Sample exploration data active:</strong> Rows marked{' '}
          <span className="font-semibold text-[#741F36]">Sample</span> are demonstration entries you can edit or delete anytime.
        </div>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 auto-rows-fr gap-4">
        <SummaryMetricCard
          label="Entries in Range"
          value={visibleEntries.length}
          note={`${entries.length} total · min 3 for patterns`}
          icon={Calendar}
          tone="emerald"
        />
        <SummaryMetricCard
          label="Average Sleep"
          value={avgSleep === '—' ? '—' : `${avgSleep} hrs`}
          note="Across selected range"
          icon={Moon}
          tone="neutral"
        />
        <SummaryMetricCard
          label="Average Mood"
          value={avgMood === '—' ? '—' : `${avgMood} / 10`}
          note="Self-rated daily mood"
          icon={Smile}
          tone="burgundy"
        />
        <SummaryMetricCard
          label="Hydration & Activity"
          value={avgWater === '—' ? '—' : `${avgWater} L · ${avgActivity ?? 0}m`}
          note="Daily water & movement avg"
          icon={Droplets}
          tone="emerald"
        />
      </section>

      <form
        id="pattern-log-form"
        ref={logFormRef}
        noValidate
        onSubmit={(e) => void handleLogSubmit(e)}
        className="scroll-mt-24 rounded-2xl border border-[#C6A04A]/55 bg-white p-6 sm:p-7 space-y-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="hc-title-subsection flex items-center gap-2">
            <PlusCircle className="h-5 w-5 text-[#087A55]" />
            Record Daily Health Log
          </h2>
          {existingDateMatch && (
            <StatusBadge label={`Updating entry for ${date}`} tone="gold" />
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <div>
            <label htmlFor="pat-date" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Date
            </label>
            <input
              id="pat-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="hc-input font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="pat-sleep" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Sleep (0–24h)
            </label>
            <input
              id="pat-sleep"
              type="number"
              step="0.5"
              min={0}
              max={24}
              value={sleepHours}
              onChange={(e) => setSleepHours(e.target.value)}
              className="hc-input font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="pat-mood" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Mood (1–10)
            </label>
            <input
              id="pat-mood"
              type="number"
              min={1}
              max={10}
              value={moodScore}
              onChange={(e) => setMoodScore(e.target.value)}
              className="hc-input font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="pat-stress" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Stress (1–10)
            </label>
            <input
              id="pat-stress"
              type="number"
              min={1}
              max={10}
              value={stressScore}
              onChange={(e) => setStressScore(e.target.value)}
              className="hc-input font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="pat-water" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Water (0–20 L)
            </label>
            <input
              id="pat-water"
              type="number"
              step="0.1"
              min={0}
              max={20}
              value={waterLiters}
              onChange={(e) => setWaterLiters(e.target.value)}
              className="hc-input font-mono-tabular"
            />
          </div>
          <div>
            <label htmlFor="pat-act" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Activity (min)
            </label>
            <input
              id="pat-act"
              type="number"
              min={0}
              max={600}
              value={activityMinutes}
              onChange={(e) => setActivityMinutes(e.target.value)}
              className="hc-input font-mono-tabular"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pat-food" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Food Intake Notes
            </label>
            <input
              id="pat-food"
              type="text"
              value={foodSummary}
              onChange={(e) => setFoodSummary(e.target.value)}
              placeholder="e.g., Oats breakfast, dal rice lunch, late coffee"
              className="hc-input"
            />
          </div>
          <div>
            <label htmlFor="pat-sym-custom" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Symptoms Experienced Today
            </label>
            <input
              id="pat-sym-custom"
              type="text"
              value={customSymptom}
              onChange={(e) => setCustomSymptom(e.target.value)}
              placeholder="Optional custom symptom(s), comma-separated"
              className="hc-input"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-2">
            {QUICK_LOG_SYMPTOMS.map((sym) => {
              const active = selectedSymptoms.includes(sym);
              return (
                <button
                  key={sym}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleSymptom(sym)}
                  className={`rounded-lg border px-3.5 py-2 text-[15px] font-semibold transition-colors ${
                    active
                      ? 'border-[#087A55] bg-[#087A55] text-white'
                      : 'border-[#C6A04A]/45 bg-[#FAF6EC] text-[#57534E] hover:text-[#1F2421]'
                  }`}
                >
                  {sym}
                </button>
              );
            })}
          </div>
          <button type="submit" disabled={savingEntry} className="hc-btn-primary">
            {savingEntry ? 'Saving...' : existingDateMatch ? 'Update Daily Entry' : 'Save Daily Entry'}
          </button>
        </div>
      </form>

      {loadingAi && <SkeletonBlock lines={5} />}
      {aiError && !loadingAi && <AiErrorAlert error={aiError} onRetry={() => void runPatternAnalysis()} />}

      {analysis && !loadingAi && (
        <section
          id="pattern-analysis-results"
          ref={analysisRef}
          className="scroll-mt-24 rounded-2xl border border-[#C6A04A]/55 bg-white p-6 sm:p-7 space-y-5 shadow-xs hc-page-enter"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0 flex-1">
              <StatusBadge
                label={usedFallback ? 'Local Statistical Summary' : 'AI Pattern Observations'}
                tone={usedFallback ? 'gold' : 'emerald'}
              />
              <p className="hc-body pt-1">{analysis.overview}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {savedAnalysis && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('records')}
                  className="hc-btn-secondary"
                >
                  <FolderHeart className="h-4 w-4 text-[#087A55]" />
                  Open Records
                </button>
              )}
              {onSavePatternRecord && (
                <button
                  type="button"
                  onClick={() => void handleSaveAnalysisRecord()}
                  disabled={savingAnalysis || savedAnalysis}
                  className="hc-btn-cream"
                >
                  <BookmarkCheck className="h-4 w-4 text-[#087A55]" />
                  {savedAnalysis ? 'Saved to Records' : savingAnalysis ? 'Saving...' : 'Save Pattern Summary'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-4">
            {(analysis.patterns ?? []).map((pat, idx) => (
              <UniformCard
                key={idx}
                tone="cream"
                padding="md"
                className="min-h-[208px] gap-2.5"
              >
                <h3 className="hc-title-card">{pat.observedPattern}</h3>
                <p className="text-[15px] font-semibold text-[#087A55]">
                  Entries noted: {pat.relevantEntries}
                </p>
                <p className="hc-body text-[#1F2421]">{pat.possibleInterpretation}</p>
                <p className="mt-auto pt-3 border-t border-[#C6A04A]/35 hc-supporting">
                  <strong className="text-[#1F2421]">Next tracking step:</strong> {pat.suggestedTrackingAction}
                </p>
              </UniformCard>
            ))}
          </div>
          <p className="hc-supporting italic">{analysis.correlationCaveat}</p>
        </section>
      )}

      <div id="pattern-visual-trends" ref={trendsRef} className="scroll-mt-24">
        <SectionHeading
          title="Visual Trends &"
          accent="Logs"
          subtitle={
            visibleEntries.length > 0
              ? `Showing ${visibleEntries.length} logged date${visibleEntries.length === 1 ? '' : 's'} (${visibleEntries[0].date} to ${visibleEntries[visibleEntries.length - 1].date}).`
              : 'Filter your logged daily entries by time window.'
          }
          actions={
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white border border-[#C6A04A]/45">
              {([
                { key: '7d', label: 'Last 7 Days' },
                { key: '30d', label: 'Last 30 Days' },
                { key: 'all', label: 'All Logged' },
              ] as const).map((r) => (
                <button
                  key={r.key}
                  type="button"
                  aria-pressed={range === r.key}
                  onClick={() => setRange(r.key)}
                  className={`rounded-lg px-3.5 py-2 text-[15px] font-semibold transition-colors ${
                    range === r.key ? 'bg-[#087A55] text-white' : 'text-[#57534E] hover:text-[#1F2421]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          }
        />
      </div>

      {visibleEntries.length === 0 ? (
        <EmptyStatePanel
          icon={Activity}
          title={entries.length === 0 ? 'No daily health logs recorded yet' : 'No logs found in this date range'}
          description={
            entries.length === 0
              ? 'Add a daily log above or load the 7-day sample dataset to explore trends.'
              : 'Switch to Last 30 Days or All Logged to view earlier entries.'
          }
          actions={
            entries.length === 0 ? (
              <button type="button" onClick={onLoadSample} className="hc-btn-primary">
                Load 7-Day Sample Data
              </button>
            ) : (
              <button type="button" onClick={() => setRange('all')} className="hc-btn-primary">
                View All Logged Dates ({entries.length})
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 auto-rows-fr gap-5">
          <UniformCard className="min-h-[300px] justify-between">
            <h3 className="hc-title-card mb-3">Sleep (hrs) &amp; Mood (1–10)</h3>
            <div className="h-56 w-full mt-auto">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={visibleEntries.map((e) => ({ ...e, d: e.date.slice(5) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5DCC5" />
                  <XAxis dataKey="d" tick={{ fontSize: 12, fill: '#57534E' }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: '#57534E' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="sleepHours" name="Sleep (hrs)" stroke="#087A55" fill="#087A55" fillOpacity={0.18} />
                  <Area type="monotone" dataKey="moodScore" name="Mood (1–10)" stroke="#741F36" fill="#741F36" fillOpacity={0.14} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </UniformCard>

          <UniformCard className="min-h-[300px] justify-between">
            <h3 className="hc-title-card mb-3">Physical Activity (min)</h3>
            <div className="h-56 w-full mt-auto">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={visibleEntries.map((e) => ({ ...e, d: e.date.slice(5) }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5DCC5" />
                  <XAxis dataKey="d" tick={{ fontSize: 12, fill: '#57534E' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#57534E' }} />
                  <Tooltip />
                  <Bar dataKey="activityMinutes" name="Activity (min)" fill="#087A55" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </UniformCard>

          <UniformCard className="min-h-[300px] justify-between">
            <h3 className="hc-title-card mb-3">Symptom Frequency</h3>
            {symptomFrequencyData.length === 0 ? (
              <div className="h-56 mt-auto flex items-center justify-center hc-supporting">
                No symptoms logged in this date range.
              </div>
            ) : (
              <div className="h-56 w-full mt-auto">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={symptomFrequencyData} layout="vertical" margin={{ left: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5DCC5" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#57534E' }} />
                    <YAxis dataKey="symptom" type="category" width={115} tick={{ fontSize: 12, fill: '#1F2421' }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Days logged" fill="#741F36" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </UniformCard>
        </div>
      )}

      {visibleEntries.length > 0 && (
        <div
          id="pattern-entries-table"
          ref={entriesTableRef}
          className="scroll-mt-24 rounded-2xl border border-[#C6A04A]/50 bg-white overflow-hidden shadow-xs"
        >
          <div className="px-6 py-4 border-b border-[#C6A04A]/30 bg-[#FAF6EC]/65 flex items-center justify-between">
            <h3 className="hc-title-card">Logged Entries ({visibleEntries.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[16px]">
              <thead className="bg-[#FAF6EC] text-[#57534E] text-[15px]">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Date</th>
                  <th className="px-5 py-3.5 font-semibold">Sleep</th>
                  <th className="px-5 py-3.5 font-semibold">Mood / Stress</th>
                  <th className="px-5 py-3.5 font-semibold">Water / Activity</th>
                  <th className="px-5 py-3.5 font-semibold">Symptoms</th>
                  <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C6A04A]/20">
                {[...visibleEntries].reverse().map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#FAF6EC]/50 transition-colors">
                    <td className="px-5 py-3.5 font-mono-tabular font-semibold text-[#1F2421] whitespace-nowrap">
                      <span>{entry.date}</span>
                      {isSampleEntry(entry) && (
                        <span className="ml-2 rounded-md border border-[#C6A04A]/55 bg-[#F5EEDC] px-2.5 py-0.5 text-[13px] font-semibold text-[#741F36]">
                          Sample
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono-tabular whitespace-nowrap">{entry.sleepHours} hrs</td>
                    <td className="px-5 py-3.5 font-mono-tabular whitespace-nowrap">
                      Mood {entry.moodScore}/10 · Stress {entry.stressScore}/10
                    </td>
                    <td className="px-5 py-3.5 font-mono-tabular whitespace-nowrap">
                      {entry.waterLiters} L · {entry.activityMinutes} min
                    </td>
                    <td className="px-5 py-3.5 text-[#57534E]">
                      {entry.symptoms.length > 0 ? entry.symptoms.join(', ') : 'None'}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {confirmDeleteEntryId === entry.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteEntry(entry.id);
                              setConfirmDeleteEntryId(null);
                            }}
                            className="hc-btn-burgundy py-1.5 px-3 text-[15px]"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEntryId(null)}
                            className="hc-btn-secondary py-1.5 px-3 text-[15px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleLoadEntryIntoForm(entry)}
                            aria-label={`Edit entry ${entry.date}`}
                            className="text-[#087A55] hover:text-[#066345] p-1.5 rounded-lg mr-1 hover:bg-[#087A55]/10"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEntryId(entry.id)}
                            aria-label={`Delete entry ${entry.date}`}
                            className="text-[#57534E] hover:text-[#741F36] p-1.5 rounded-lg hover:bg-[#741F36]/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
