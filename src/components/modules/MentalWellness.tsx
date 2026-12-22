import React, { useMemo, useRef, useState } from 'react';
import { BookmarkCheck, Brain, FolderHeart, HeartHandshake, PhoneCall, RotateCcw, Sparkles, TrendingUp } from 'lucide-react';
import type { AppRoute, UserProfile, WellnessResult } from '../../types/health';
import { analyzeMentalWellness } from '../../utils/api';
import { getEmergencyDirectory } from '../../utils/emergency';
import {
  AiErrorAlert,
  MedicalDisclaimerBanner,
  ModulePageHeader,
  SectionHeading,
  SkeletonBlock,
  UniformCard,
  scrollElementIntoView,
} from '../CommonUI';

interface MentalWellnessProps {
  user: UserProfile;
  onSaveRecord: (title: string, subtitle: string, payload: unknown) => Promise<boolean>;
  onNavigate?: (route: AppRoute) => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const SCALE_OPTIONS = [
  { label: 'Very Low / Poor', score: 1 },
  { label: 'Low', score: 2 },
  { label: 'Moderate / Fair', score: 3 },
  { label: 'Good', score: 4 },
  { label: 'Very Good', score: 5 },
];

const STRESS_OPTIONS = [
  { label: 'Overwhelming', score: 1 },
  { label: 'High', score: 2 },
  { label: 'Moderate', score: 3 },
  { label: 'Manageable', score: 4 },
  { label: 'Calm / Low', score: 5 },
];

function buildLocalWellnessFallback(params: {
  score: number;
  mood: number;
  stress: number;
  sleepQuality: number;
  anxietyFrequency: number;
  energyLevel: number;
  helplineNote: string;
}): WellnessResult {
  const { score, mood, stress, sleepQuality, anxietyFrequency, energyLevel, helplineNote } = params;
  const lowestAreas: string[] = [];
  if (sleepQuality <= 2) lowestAreas.push('sleep quality');
  if (stress <= 2) lowestAreas.push('stress load');
  if (anxietyFrequency <= 2) lowestAreas.push('anxious tension');
  if (energyLevel <= 2) lowestAreas.push('daily energy');
  if (mood <= 2) lowestAreas.push('mood');

  const focusText =
    lowestAreas.length > 0
      ? `Your ratings show extra strain around ${lowestAreas.join(', ')}.`
      : 'Your ratings reflect steady baseline balance across most dimensions.';

  return {
    summary:
      score >= 72
        ? `Your self-check score is ${score}/100, reflecting steady emotional and energy balance today.`
        : score >= 45
          ? `Your self-check score is ${score}/100, indicating moderate load where pacing and rest can help.`
          : `Your self-check score is ${score}/100, indicating elevated strain today. Consider reaching out to trusted support.`,
    moodAndStressInsight: `${focusText} (Generated locally because AI guidance was unreachable.)`,
    relaxationTechniques: [
      {
        title: '4-6 Paced Breathing',
        duration: '3–5 min',
        steps: 'Inhale gently for 4 seconds and exhale slowly for 6 seconds to ease tension.',
      },
      {
        title: '5-4-3-2-1 Grounding',
        duration: '3 min',
        steps: 'Notice 5 sights, 4 textures, 3 sounds, 2 scents, and 1 steady breath.',
      },
      {
        title: 'Body Scan & Release',
        duration: '2–3 min',
        steps: 'Lower your shoulders, unclench your jaw, and release tension on each exhale.',
      },
    ],
    habitSuggestions: [
      sleepQuality <= 3
        ? 'Try a dim, screen-free 30-minute wind-down before bed tonight.'
        : 'Protect your regular sleep schedule and morning daylight exposure.',
      stress <= 3 || anxietyFrequency <= 3
        ? 'Break demanding tasks into one small step with a 5-minute pause between blocks.'
        : 'Maintain short movement breaks and steady hydration through the day.',
    ],
    professionalSupportNote:
      score < 45
        ? `If low mood, stress, or anxiety persists over two weeks, speaking with a counselor, physician, or support line (${helplineNote}) can help.`
        : `Regular check-ins help spot trends early—share lasting mood or sleep shifts with a clinician (${helplineNote}).`,
  };
}

export function MentalWellness({ user, onSaveRecord, onNavigate, onShowToast }: MentalWellnessProps) {
  const resultRef = useRef<HTMLDivElement | null>(null);
  const emergencyDir = getEmergencyDirectory(user.emergencyRegion);
  const [mood, setMood] = useState(3);
  const [stress, setStress] = useState(3);
  const [sleepQuality, setSleepQuality] = useState(3);
  const [anxietyFrequency, setAnxietyFrequency] = useState(3);
  const [emotionalWellbeing, setEmotionalWellbeing] = useState(3);
  const [energyLevel, setEnergyLevel] = useState(3);
  const [notes, setNotes] = useState('');
  const [submittedNotes, setSubmittedNotes] = useState('');

  const [submittedScore, setSubmittedScore] = useState<number | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [aiResult, setAiResult] = useState<WellnessResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const computedScore = useMemo(() => {
    const total = mood + stress + sleepQuality + anxietyFrequency + emotionalWellbeing + energyLevel;
    return Math.round(((total - 6) / 24) * 100);
  }, [mood, stress, sleepQuality, anxietyFrequency, emotionalWellbeing, energyLevel]);

  const getScoreBand = (score: number) => {
    if (score >= 72) return { label: 'Balanced & Resilient', color: 'text-[#087A55]' };
    if (score >= 45) return { label: 'Moderate Load — Rest Helpful', color: 'text-[#8C6D23]' };
    return { label: 'Elevated Strain — Extra Support Helpful', color: 'text-[#741F36]' };
  };

  const fetchAiGuidance = async (score: number) => {
    setLoadingAi(true);
    setAiError(null);
    setUsedFallback(false);
    try {
      const res = await analyzeMentalWellness({
        mood: SCALE_OPTIONS.find((o) => o.score === mood)?.label ?? String(mood),
        stress: STRESS_OPTIONS.find((o) => o.score === stress)?.label ?? String(stress),
        sleepQuality: SCALE_OPTIONS.find((o) => o.score === sleepQuality)?.label ?? String(sleepQuality),
        anxietyFrequency: STRESS_OPTIONS.find((o) => o.score === anxietyFrequency)?.label ?? String(anxietyFrequency),
        emotionalWellbeing: SCALE_OPTIONS.find((o) => o.score === emotionalWellbeing)?.label ?? String(emotionalWellbeing),
        energyLevel: SCALE_OPTIONS.find((o) => o.score === energyLevel)?.label ?? String(energyLevel),
        computedScore: score,
        notes,
      });
      setAiResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI wellness guidance.';
      setAiError(`${msg} Showing structured local self-care guidance below.`);
      setAiResult(
        buildLocalWellnessFallback({
          score,
          mood,
          stress,
          sleepQuality,
          anxietyFrequency,
          energyLevel,
          helplineNote: emergencyDir.helplineNote,
        }),
      );
      setUsedFallback(true);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedScore(computedScore);
    setSubmittedNotes(notes.trim());
    setSaved(false);
    setAiResult(null);
    void fetchAiGuidance(computedScore);
    window.setTimeout(() => scrollElementIntoView(resultRef.current), 60);
  };

  const handleReset = () => {
    setMood(3);
    setStress(3);
    setSleepQuality(3);
    setAnxietyFrequency(3);
    setEmotionalWellbeing(3);
    setEnergyLevel(3);
    setNotes('');
    setSubmittedNotes('');
    setSubmittedScore(null);
    setAiResult(null);
    setAiError(null);
    setUsedFallback(false);
    setSaved(false);
  };

  const handleSave = async () => {
    if (submittedScore === null || saving || saved) return;
    setSaving(true);
    const ok = await onSaveRecord(
      `Mental Wellness Check-In (Score ${submittedScore}/100)`,
      getScoreBand(submittedScore).label,
      {
        score: submittedScore,
        dimensions: { mood, stress, sleepQuality, anxietyFrequency, emotionalWellbeing, energyLevel },
        notes,
        guidance: aiResult,
        mode: usedFallback ? 'local-structured' : 'ai-assisted',
      },
    );
    setSaving(false);
    if (ok) {
      setSaved(true);
      onShowToast(
        'success',
        'Saved to My Health Records',
        user.authProvider === 'firebase'
          ? 'Your wellness check-in was synced to Cloud Firestore.'
          : 'Your wellness check-in has been recorded in this browser.',
      );
    }
  };

  const liveBand = getScoreBand(computedScore);
  const dimensionBars = [
    { label: 'Mood', value: mood },
    { label: 'Stress Ease', value: stress },
    { label: 'Sleep', value: sleepQuality },
    { label: 'Anxiety Ease', value: anxietyFrequency },
    { label: 'Emotional', value: emotionalWellbeing },
    { label: 'Energy', value: energyLevel },
  ];

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={Brain}
        tone="burgundy"
        kicker="Self-Reflection · 6-Dimension Check-In"
        title="Mental Wellness Assessment"
        description="Rate mood, stress, sleep, anxiety, emotional balance, and energy on a calm 1–5 check-in."
        actions={
          <a
            href={`tel:${emergencyDir.mentalHealthNumber}`}
            className="hc-btn-burgundy"
          >
            <PhoneCall className="h-4 w-4" />
            Call {emergencyDir.mentalHealthLabel}
          </a>
        }
      />

      {/* Crisis Support Banner */}
      <div className="rounded-2xl border border-[#741F36]/35 bg-[#741F36]/8 px-5 py-4 flex items-start gap-3">
        <HeartHandshake className="h-5 w-5 text-[#741F36] shrink-0 mt-0.5" />
        <p className="text-[16px] text-[#1F2421] leading-[1.55]">
          <strong className="text-[#741F36]">Immediate Support ({emergencyDir.country}): </strong>
          <span className="text-[#57534E]">
            If you feel overwhelmed or unsafe, call{' '}
            <a href={`tel:${emergencyDir.mentalHealthNumber}`} className="font-bold text-[#741F36] underline">
              {emergencyDir.mentalHealthLabel}
            </a>{' '}
            or emergency dispatch{' '}
            <a href={`tel:${emergencyDir.primaryNumber}`} className="font-bold text-[#1F2421] underline">
              {emergencyDir.primaryNumber}
            </a>
            .
          </span>
        </p>
      </div>

      <MedicalDisclaimerBanner text="5 always represents the calmest or healthiest rating (including Stress Ease and Anxiety Ease). Self-reflection only—never a psychiatric diagnosis." />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <form onSubmit={handleSubmit} className="xl:col-span-8 rounded-2xl border border-[#C6A04A]/55 bg-white p-6 sm:p-8 space-y-6 shadow-xs flex flex-col justify-between">
          <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-4">
            {[
              { label: '1. Current Mood', hint: '1 = Very Low · 5 = Very Good', value: mood, setter: setMood, opts: SCALE_OPTIONS },
              { label: '2. Stress Ease', hint: '1 = Overwhelming · 5 = Calm', value: stress, setter: setStress, opts: STRESS_OPTIONS },
              { label: '3. Sleep Quality', hint: '1 = Very Poor · 5 = Restful', value: sleepQuality, setter: setSleepQuality, opts: SCALE_OPTIONS },
              { label: '4. Anxiety Ease', hint: '1 = High anxiety · 5 = Settled', value: anxietyFrequency, setter: setAnxietyFrequency, opts: STRESS_OPTIONS },
              { label: '5. Emotional Balance', hint: '1 = Struggling · 5 = Steady', value: emotionalWellbeing, setter: setEmotionalWellbeing, opts: SCALE_OPTIONS },
              { label: '6. Daily Energy', hint: '1 = Exhausted · 5 = Energized', value: energyLevel, setter: setEnergyLevel, opts: SCALE_OPTIONS },
            ].map((item) => (
              <div
                key={item.label}
                className="box-border w-full h-full min-w-0 min-h-[144px] rounded-xl border border-[#C6A04A]/40 bg-[#FAF6EC] p-4 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[15px]">
                    <span className="font-semibold text-[#1F2421]">{item.label}</span>
                    <span className="font-semibold text-[#087A55] shrink-0">
                      {item.opts.find((o) => o.score === item.value)?.label}
                    </span>
                  </div>
                  <p className="text-[15px] text-[#57534E] mt-0.5">{item.hint}</p>
                </div>
                <div className="mt-auto grid grid-cols-5 gap-1.5">
                  {item.opts.map((opt) => (
                    <button
                      key={opt.score}
                      type="button"
                      aria-pressed={item.value === opt.score}
                      aria-label={`${item.label}: ${opt.score} (${opt.label})`}
                      onClick={() => item.setter(opt.score)}
                      className={`rounded-xl border py-2.5 text-[16px] font-semibold tabular-nums transition-colors ${
                        item.value === opt.score
                          ? 'border-[#087A55] bg-[#087A55] text-white'
                          : 'border-[#C6A04A]/40 bg-white text-[#57534E] hover:text-[#1F2421]'
                      }`}
                    >
                      {opt.score}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="well-notes" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Personal Reflection (Optional)
            </label>
            <textarea
              id="well-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note anything affecting your mood, sleep, or stress today..."
              className="hc-input"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#C6A04A]/25">
            {submittedScore !== null && (
              <button type="button" onClick={handleReset} className="hc-btn-secondary">
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            )}
            <button type="submit" className="hc-btn-primary">
              {submittedScore === null ? 'Calculate Score & Get Guidance' : 'Recalculate & Refresh Guidance'}
            </button>
          </div>
        </form>

        <aside className="xl:col-span-4 flex flex-col">
          <UniformCard className="justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
                <svg className="h-20 w-20 -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" stroke="#F5EEDC" strokeWidth="10" fill="none" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    stroke="#087A55"
                    strokeWidth="10"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${(computedScore / 100) * 263.9} 263.9`}
                  />
                </svg>
                <span className="absolute font-display text-[22px] font-bold text-[#1F2421] tabular-nums">
                  {computedScore}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[#57534E]">
                  {submittedScore === null ? 'Live Check-In Preview' : '6-Dimension Balance'}
                </p>
                <p className={`hc-title-card leading-snug ${liveBand.color}`}>
                  {liveBand.label}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-[#C6A04A]/25 pt-4">
              {dimensionBars.map((bar) => (
                <div key={bar.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[15px]">
                    <span className="font-medium text-[#57534E]">{bar.label}</span>
                    <span className="font-mono-tabular font-semibold text-[#1F2421]">{bar.value} / 5</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#F5EEDC] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#087A55] transition-all"
                      style={{ width: `${(bar.value / 5) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="mt-auto hc-supporting border-t border-[#C6A04A]/25 pt-3">
              {submittedScore !== null && computedScore !== submittedScore
                ? `Ratings changed (${computedScore}/100). Click Recalculate to update guidance.`
                : 'Submit to view breathing exercises, sleep habits, and support guidance.'}
            </p>
          </UniformCard>
        </aside>
      </div>

      {submittedScore !== null && (
        <div ref={resultRef} className="space-y-6 scroll-mt-24 hc-page-enter">
          <div className="rounded-2xl border border-[#C6A04A]/55 bg-white p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-xs">
            <div className="flex items-center gap-5">
              <div className="relative h-24 w-24 shrink-0 flex items-center justify-center">
                <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" stroke="#F5EEDC" strokeWidth="10" fill="none" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    stroke="#087A55"
                    strokeWidth="10"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={`${(submittedScore / 100) * 263.9} 263.9`}
                  />
                </svg>
                <span className="absolute font-display text-[28px] font-bold text-[#1F2421] tabular-nums">
                  {submittedScore}
                </span>
              </div>
              <div className="space-y-1">
                <p className="text-[15px] font-semibold text-[#087A55]">Wellness Index</p>
                <h2 className={`hc-title-section ${getScoreBand(submittedScore).color}`}>
                  {getScoreBand(submittedScore).label}
                </h2>
                <p className="hc-supporting">
                  Mood {mood}/5 · Stress Ease {stress}/5 · Sleep {sleepQuality}/5
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('patterns')}
                  className="hc-btn-secondary"
                >
                  <TrendingUp className="h-4 w-4 text-[#087A55]" />
                  Track Daily Mood Trends
                </button>
              )}
              {saved && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('records')}
                  className="hc-btn-secondary"
                >
                  <FolderHeart className="h-4 w-4 text-[#087A55]" />
                  Open Records
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saved || saving}
                className="hc-btn-cream"
              >
                <BookmarkCheck className="h-4 w-4 text-[#087A55]" />
                {saved ? 'Saved to Records' : saving ? 'Saving...' : 'Save Check-In'}
              </button>
            </div>
          </div>

          {submittedNotes && (
            <div className="rounded-2xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-5 space-y-1">
              <p className="text-[15px] font-bold text-[#741F36]">Personal Reflection</p>
              <p className="hc-body">{submittedNotes}</p>
            </div>
          )}

          {loadingAi && <SkeletonBlock lines={5} />}
          {aiError && !loadingAi && (
            <AiErrorAlert error={aiError} onRetry={() => void fetchAiGuidance(submittedScore)} />
          )}

          {aiResult && !loadingAi && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-[#C6A04A]/50 bg-white p-6 space-y-2 shadow-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h3 className="hc-title-subsection flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-[#087A55]" />
                    Mood &amp; Stress Insights
                  </h3>
                  {usedFallback && (
                    <span className="text-[15px] font-semibold text-[#741F36]">
                      Structured Local Guidance
                    </span>
                  )}
                </div>
                <p className="hc-body">{aiResult.summary}</p>
                <p className="hc-supporting">{aiResult.moodAndStressInsight}</p>
              </div>

              <div className="space-y-3">
                <SectionHeading title="Relaxation &amp;" accent="Grounding Exercises" />
                <div className="grid grid-cols-1 md:grid-cols-3 auto-rows-fr gap-4">
                  {(aiResult.relaxationTechniques ?? []).map((tech, idx) => (
                    <UniformCard key={idx} className="min-h-[176px] space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="hc-title-card">{tech.title}</h4>
                        <span className="text-[15px] font-bold text-[#087A55] shrink-0">{tech.duration}</span>
                      </div>
                      <p className="hc-supporting">{tech.steps}</p>
                    </UniformCard>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-5">
                <UniformCard className="min-h-[184px] space-y-2.5">
                  <h4 className="hc-title-subsection">Sleep &amp; Routine Habits</h4>
                  <ul className="space-y-2 hc-supporting">
                    {(aiResult.habitSuggestions ?? []).map((h, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[#087A55] shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </UniformCard>

                <UniformCard tone="cream" className="min-h-[184px] justify-between space-y-3">
                  <div className="space-y-2">
                    <h4 className="hc-title-subsection text-[#741F36]">Professional Support</h4>
                    <p className="hc-body">{aiResult.professionalSupportNote}</p>
                  </div>
                  <div className="pt-2 border-t border-[#C6A04A]/30 flex flex-wrap items-center gap-3 text-[15px]">
                    <a
                      href={`tel:${emergencyDir.mentalHealthNumber}`}
                      className="font-semibold text-[#741F36] underline"
                    >
                      Call {emergencyDir.mentalHealthLabel}
                    </a>
                    <span className="text-[#57534E]">·</span>
                    <a
                      href={`tel:${emergencyDir.primaryNumber}`}
                      className="font-semibold text-[#1F2421] underline"
                    >
                      Emergency ({emergencyDir.primaryNumber})
                    </a>
                  </div>
                </UniformCard>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
