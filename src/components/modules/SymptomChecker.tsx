import React, { useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  Copy,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  Stethoscope,
  X,
} from 'lucide-react';
import type { AppRoute, DoctorVisitPrefill, SymptomResult, UserProfile } from '../../types/health';
import { analyzeSymptoms } from '../../utils/api';
import { getEmergencyDirectory } from '../../utils/emergency';
import {
  AiErrorAlert,
  MedicalDisclaimerBanner,
  ModulePageHeader,
  SectionHeading,
  SkeletonBlock,
  StatusBadge,
  UniformCard,
  WarningPanel,
  scrollElementIntoView,
} from '../CommonUI';

const COMMON_SYMPTOMS = [
  'Fever',
  'Headache',
  'Sore Throat',
  'Cough',
  'Fatigue',
  'Nausea',
  'Dizziness',
  'Shortness of Breath',
  'Chest Discomfort',
  'Abdominal Pain',
  'Body Aches',
  'Skin Rash',
];

interface SymptomCheckerProps {
  user: UserProfile;
  onSaveRecord: (title: string, subtitle: string, payload: unknown) => Promise<boolean>;
  onNavigate: (route: AppRoute) => void;
  onPrepareVisit?: (prefill: DoctorVisitPrefill) => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

function normalizeUrgencyLevel(
  raw: unknown,
  severity: 'Mild' | 'Moderate' | 'Severe',
  symptoms: string[],
): 'Low' | 'Moderate' | 'High' {
  if (raw === 'Low' || raw === 'Moderate' || raw === 'High') return raw;
  const hasRedFlag = symptoms.some((s) =>
    /chest|breath|faint|stroke|bleed|unconscious|seizure/i.test(s),
  );
  if (severity === 'Severe' || hasRedFlag) return 'High';
  if (severity === 'Moderate') return 'Moderate';
  return 'Low';
}

function buildLocalSymptomFallback(params: {
  age: number;
  symptoms: string[];
  duration: string;
  severity: 'Mild' | 'Moderate' | 'Severe';
  emergencyNumber: string;
}): SymptomResult {
  const urgencyLevel = normalizeUrgencyLevel(undefined, params.severity, params.symptoms);
  const symList = params.symptoms.join(', ');
  return {
    urgencyLevel,
    summary:
      urgencyLevel === 'High'
        ? `You reported ${symList} (${params.severity.toLowerCase()}, ${params.duration}). Prompt clinical evaluation or emergency triage is strongly recommended.`
        : `Offline triage for ${symList} (${params.severity.toLowerCase()}, ${params.duration}, age ${params.age}). Monitor symptoms and consult a clinician if they persist or worsen.`,
    possibleExplanations: [
      {
        title: 'General Safety Triage',
        overview:
          'Automated AI service was unreachable. This summary reflects your reported symptoms, duration, and severity.',
        likelihoodContext: 'Local safety triage',
      },
      {
        title: 'Clinician Context Required',
        overview: `${symList} can stem from overlapping causes that require physical examination and history.`,
        likelihoodContext: 'Educational context',
      },
    ],
    influencingFactors: [
      `Symptoms: ${symList}`,
      `Duration: ${params.duration}`,
      `Severity: ${params.severity}`,
      `Age: ${params.age} years`,
    ],
    selfCareGuidance:
      urgencyLevel === 'High'
        ? [
            'Avoid strenuous activity and seek prompt in-person medical evaluation.',
            `Keep emergency dispatch (${params.emergencyNumber}) ready if symptoms escalate.`,
          ]
        : [
            'Rest, stay hydrated, and track fever or symptom changes.',
            'Consult a clinician or pharmacist before starting new medications.',
          ],
    whenToSeekCare: [
      'See a doctor if symptoms worsen, persist past expectations, or disrupt sleep, eating, or breathing.',
    ],
    emergencyWarnings: [
      'Chest pain or pressure, shortness of breath, sudden confusion, one-sided weakness, severe vomiting, or fainting.',
    ],
    disclaimer:
      'Local safety triage only — automated AI analysis was unavailable and never replaces medical diagnosis.',
  };
}

export function SymptomChecker({
  user,
  onSaveRecord,
  onNavigate,
  onPrepareVisit,
  onShowToast,
}: SymptomCheckerProps) {
  const emergencyDir = getEmergencyDirectory(user.emergencyRegion);
  const [age, setAge] = useState(user.age ? String(user.age) : '');
  const [gender, setGender] = useState(user.gender || '');
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [customSymptom, setCustomSymptom] = useState('');
  const [duration, setDuration] = useState('1–2 days');
  const [severity, setSeverity] = useState<'Mild' | 'Moderate' | 'Severe'>('Moderate');
  const [details, setDetails] = useState('');

  const [validationError, setValidationError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);
  const [result, setResult] = useState<SymptomResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const resultRef = useRef<HTMLDivElement | null>(null);

  const toggleSymptom = (sym: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((item) => item !== sym) : [...prev, sym],
    );
  };

  const addCustomSymptom = () => {
    const clean = customSymptom.trim();
    if (!clean) return;
    if (!selectedSymptoms.includes(clean)) {
      setSelectedSymptoms((prev) => [...prev, clean]);
    }
    setCustomSymptom('');
  };

  const runAnalysis = async () => {
    setValidationError(null);
    setApiError(null);
    setUsedFallback(false);
    const numAge = Number(age);
    if (!age.trim() || !Number.isFinite(numAge) || numAge < 0 || numAge > 120) {
      setValidationError('Please enter a valid age between 0 and 120.');
      return;
    }
    if (selectedSymptoms.length === 0) {
      setValidationError('Please select or add at least one symptom.');
      return;
    }

    setLoading(true);
    setSaved(false);
    try {
      const res = await analyzeSymptoms({
        age: numAge,
        gender,
        symptoms: selectedSymptoms,
        duration,
        severity,
        details,
      });
      setResult({
        ...res,
        urgencyLevel: normalizeUrgencyLevel(res.urgencyLevel, severity, selectedSymptoms),
        summary:
          res.summary?.trim() ||
          `Educational summary for ${selectedSymptoms.join(', ')} (${severity.toLowerCase()}, ${duration}).`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI symptom service.';
      setApiError(`${msg} Showing conservative local safety triage below.`);
      setResult(
        buildLocalSymptomFallback({
          age: numAge,
          symptoms: selectedSymptoms,
          duration,
          severity,
          emergencyNumber: emergencyDir.primaryNumber,
        }),
      );
      setUsedFallback(true);
    } finally {
      setLoading(false);
      window.setTimeout(() => scrollElementIntoView(resultRef.current), 60);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAnalysis();
  };

  const handleEditInputs = () => {
    setResult(null);
    setApiError(null);
    setUsedFallback(false);
    setSaved(false);
  };

  const handleResetAll = () => {
    setAge(user.age ? String(user.age) : '');
    setGender(user.gender || '');
    setSelectedSymptoms([]);
    setCustomSymptom('');
    setDuration('1–2 days');
    setSeverity('Moderate');
    setDetails('');
    setValidationError(null);
    setResult(null);
    setApiError(null);
    setUsedFallback(false);
    setSaved(false);
  };

  const handleCopySummary = async () => {
    if (!result) return;
    const text = [
      `HealthConnect Symptom Guidance (${result.urgencyLevel} Urgency)`,
      `Symptoms: ${selectedSymptoms.join(', ')} | Duration: ${duration} | Severity: ${severity}`,
      '',
      result.summary,
      '',
      'Self-Care & Next Steps:',
      ...[...(result.selfCareGuidance ?? []), ...(result.whenToSeekCare ?? [])].map((s) => `- ${s}`),
      '',
      `Note: ${result.disclaimer || 'Educational guidance only.'}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onShowToast('success', 'Copied summary', 'Symptom guidance copied to clipboard.');
    } catch {
      onShowToast('error', 'Clipboard unavailable', 'Please select and copy the summary manually.');
    }
  };

  const handleSave = async () => {
    if (!result || saving || saved) return;
    setSaving(true);
    const level = normalizeUrgencyLevel(result.urgencyLevel, severity, selectedSymptoms);
    const ok = await onSaveRecord(
      `Symptom Guidance (${level} Urgency)`,
      `${selectedSymptoms.slice(0, 3).join(', ')} · ${duration}`,
      {
        inputs: { age: Number(age), gender, symptoms: selectedSymptoms, duration, severity, details },
        result: { ...result, urgencyLevel: level },
        mode: usedFallback ? 'local-safety-triage' : 'ai-assisted',
      },
    );
    setSaving(false);
    if (ok) {
      setSaved(true);
      onShowToast(
        'success',
        'Saved to My Health Records',
        user.authProvider === 'firebase'
          ? 'Your symptom guidance summary was synced to Cloud Firestore.'
          : 'Your symptom guidance summary has been stored in this browser.',
      );
    }
  };

  const urgencyTone =
    result?.urgencyLevel === 'High'
      ? {
          wrap: 'border-[#741F36]/45 bg-[#741F36]/10',
          badgeTone: 'burgundy' as const,
          icon: AlertOctagon,
          iconColor: 'text-[#741F36]',
        }
      : result?.urgencyLevel === 'Moderate'
        ? {
            wrap: 'border-[#C6A04A] bg-[#FAF6EC]',
            badgeTone: 'gold' as const,
            icon: AlertTriangle,
            iconColor: 'text-[#8C6D23]',
          }
        : {
            wrap: 'border-[#087A55]/45 bg-[#087A55]/10',
            badgeTone: 'emerald' as const,
            icon: CheckCircle2,
            iconColor: 'text-[#087A55]',
          };

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={Stethoscope}
        kicker="Clinical Education · Symptom Guidance"
        title="Smart Symptom & Disease Risk Checker"
        description="Check symptoms, review urgency guidance, and prepare for clinical care."
        actions={
          <button
            type="button"
            onClick={() => onNavigate('emergency')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-2.5 text-[16px] font-semibold text-[#741F36] hover:bg-[#741F36]/15 whitespace-nowrap shrink-0"
          >
            <ShieldAlert className="h-4.5 w-4.5" />
            Emergency ({emergencyDir.primaryNumber})
          </button>
        }
      />

      <MedicalDisclaimerBanner
        text={`Educational guidance only—never a medical diagnosis. Call ${emergencyDir.primaryNumber} (${emergencyDir.country}) immediately for chest pain, trouble breathing, sudden weakness, or heavy bleeding.`}
      />

      {loading && <SkeletonBlock lines={6} />}

      {apiError && !loading && <AiErrorAlert error={apiError} onRetry={() => void runAnalysis()} />}

      {!result && !loading && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form onSubmit={handleSubmit} className="xl:col-span-8 hc-surface p-6 sm:p-8 space-y-6">
            {validationError && (
              <div role="alert" className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[16px] font-semibold text-[#741F36]">
                {validationError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label htmlFor="sym-age" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                  Age (Required)
                </label>
                <input
                  id="sym-age"
                  type="number"
                  min={0}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 32"
                  className="hc-input font-mono-tabular"
                />
              </div>

              <div>
                <label htmlFor="sym-gender" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                  Gender (Optional)
                </label>
                <select
                  id="sym-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="hc-input"
                >
                  <option value="">Prefer not to specify</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                </select>
              </div>

              <div>
                <label htmlFor="sym-duration" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                  Duration
                </label>
                <select
                  id="sym-duration"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="hc-input"
                >
                  <option value="Less than 24 hours">Less than 24 hours</option>
                  <option value="1–2 days">1–2 days</option>
                  <option value="3–6 days">3–6 days</option>
                  <option value="1–2 weeks">1–2 weeks</option>
                  <option value="More than 2 weeks">More than 2 weeks</option>
                </select>
              </div>

              <div>
                <span className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">Severity</span>
                <div role="group" aria-label="Symptom severity" className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#FAF6EC] border border-[#C6A04A]/45">
                  {(['Mild', 'Moderate', 'Severe'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      aria-pressed={severity === lvl}
                      onClick={() => setSeverity(lvl)}
                      className={`rounded-lg py-2 text-[15px] font-semibold transition-colors ${
                        severity === lvl ? 'bg-[#087A55] text-white shadow-xs' : 'text-[#57534E] hover:text-[#1F2421]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sym-custom" className="block text-[16px] font-semibold text-[#1F2421]">
                  Select Symptoms
                </label>
                <span className="font-mono-tabular text-[15px] font-semibold text-[#087A55]">
                  {selectedSymptoms.length} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {COMMON_SYMPTOMS.map((sym) => {
                  const active = selectedSymptoms.includes(sym);
                  return (
                    <button
                      key={sym}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleSymptom(sym)}
                      className={`rounded-xl border px-3.5 py-2 text-[15px] font-medium transition-colors ${
                        active
                          ? 'border-[#087A55] bg-[#087A55] text-white'
                          : 'border-[#C6A04A]/45 bg-[#FAF6EC] text-[#1F2421] hover:border-[#087A55]/60'
                      }`}
                    >
                      {sym}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 pt-1">
                <input
                  id="sym-custom"
                  type="text"
                  value={customSymptom}
                  onChange={(e) => setCustomSymptom(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomSymptom();
                    }
                  }}
                  placeholder="Add another symptom (e.g. nasal congestion)"
                  className="hc-input flex-1"
                />
                <button
                  type="button"
                  onClick={addCustomSymptom}
                  className="hc-btn-cream px-4 py-2.5"
                >
                  <Plus className="h-4 w-4 text-[#087A55]" />
                  Add
                </button>
              </div>

              {selectedSymptoms.filter((s) => !COMMON_SYMPTOMS.includes(s)).length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedSymptoms
                    .filter((s) => !COMMON_SYMPTOMS.includes(s))
                    .map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => toggleSymptom(sym)}
                        aria-label={`Remove ${sym}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#741F36] text-white px-3.5 py-1.5 text-[15px] font-medium"
                      >
                        {sym}
                        <X className="h-4 w-4" />
                      </button>
                    ))}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="sym-details" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Additional Details (Optional)
              </label>
              <textarea
                id="sym-details"
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Temperature, known conditions, recent travel, or triggers..."
                className="hc-input"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#C6A04A]/25">
              {(selectedSymptoms.length > 0 || details) && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="hc-btn-secondary"
                >
                  Clear Form
                </button>
              )}
              <button type="submit" className="hc-btn-primary">
                Analyze Symptoms
              </button>
            </div>
          </form>

          <aside className="xl:col-span-4 space-y-5">
            <UniformCard className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="hc-title-subsection">Intake Summary</h2>
                <span className="font-mono-tabular text-[15px] font-semibold text-[#087A55]">
                  {selectedSymptoms.length} selected
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-[15px] border-y border-[#C6A04A]/25 py-3.5">
                <div>
                  <dt className="text-[#57534E]">Patient Age</dt>
                  <dd className="font-semibold text-[#1F2421] tabular-nums mt-0.5">{age ? `${age} yrs` : 'Not entered'}</dd>
                </div>
                <div>
                  <dt className="text-[#57534E]">Severity</dt>
                  <dd className="font-semibold text-[#1F2421] mt-0.5">{severity}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[#57534E]">Duration</dt>
                  <dd className="font-semibold text-[#1F2421] mt-0.5">{duration}</dd>
                </div>
              </dl>

              <div className="space-y-1.5">
                <p className="text-[15px] font-semibold text-[#57534E]">Active Symptoms</p>
                {selectedSymptoms.length === 0 ? (
                  <p className="hc-supporting">Select one or more symptoms to begin.</p>
                ) : (
                  <p className="hc-supporting font-medium text-[#1F2421] leading-relaxed">
                    {selectedSymptoms.join(' · ')}
                  </p>
                )}
              </div>
            </UniformCard>

            <UniformCard tone="cream" className="space-y-3 border-[#741F36]/35">
              <h2 className="hc-title-subsection text-[#741F36] flex items-center gap-2">
                <AlertOctagon className="h-5 w-5 shrink-0" />
                When Not to Wait
              </h2>
              <ul className="space-y-2 text-[15px] text-[#1F2421] leading-snug">
                <li>• Chest pain or pressure radiating to arm or jaw</li>
                <li>• Sudden difficulty breathing or bluish lips</li>
                <li>• Facial droop, arm weakness, or slurred speech</li>
                <li>• High fever with confusion or stiff neck</li>
              </ul>
              <button
                type="button"
                onClick={() => onNavigate('emergency')}
                className="hc-btn-burgundy w-full mt-auto"
              >
                Open Emergency Assistance
              </button>
            </UniformCard>
          </aside>
        </div>
      )}

      {result && !loading && (
        <div ref={resultRef} className="scroll-mt-24 space-y-6 hc-page-enter">
          {/* Urgency Card */}
          <div className={`rounded-2xl border p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs ${urgencyTone.wrap}`}>
            <div className="flex items-start gap-3.5">
              <urgencyTone.icon className={`h-6 w-6 shrink-0 mt-0.5 ${urgencyTone.iconColor}`} />
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge label={`${result.urgencyLevel} Urgency`} tone={urgencyTone.badgeTone} />
                  <StatusBadge
                    label={usedFallback ? 'Local Safety Triage' : 'Educational Assessment'}
                    tone="neutral"
                  />
                  <span className="text-[15px] text-[#57534E]">Not a medical diagnosis</span>
                </div>
                <p className="hc-body font-medium">{result.summary}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <button type="button" onClick={() => void handleCopySummary()} className="hc-btn-secondary">
                <Copy className="h-4 w-4 text-[#087A55]" />
                Copy
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saved || saving}
                className="hc-btn-secondary"
              >
                <BookmarkCheck className="h-4 w-4 text-[#087A55]" />
                {saved ? 'Saved to Records' : saving ? 'Saving...' : 'Save Result'}
              </button>
              {saved && (
                <button
                  type="button"
                  onClick={() => onNavigate('records')}
                  className="hc-btn-cream"
                >
                  Open Records
                  <ArrowRight className="h-4 w-4 text-[#087A55]" />
                </button>
              )}
              {onPrepareVisit && (
                <button
                  type="button"
                  onClick={() =>
                    onPrepareVisit({
                      mainConcern: selectedSymptoms.slice(0, 3).join(', '),
                      duration: `${duration} (${severity})`,
                      symptoms: [selectedSymptoms.join(', '), details.trim()].filter(Boolean).join('. '),
                      questions: (result.whenToSeekCare ?? [])[0] || '',
                    })
                  }
                  className="hc-btn-cream"
                >
                  <ClipboardList className="h-4 w-4 text-[#087A55]" />
                  Prepare Doctor Visit Brief
                </button>
              )}
              <button type="button" onClick={handleEditInputs} className="hc-btn-secondary">
                <Pencil className="h-4 w-4 text-[#087A55]" />
                Edit Inputs
              </button>
              <button type="button" onClick={handleResetAll} className="hc-btn-primary">
                <RotateCcw className="h-4 w-4" />
                New Check
              </button>
            </div>
          </div>

          <SectionHeading title="Possible" accent="Educational Context" />

          <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-4">
            {(result.possibleExplanations ?? []).map((exp, idx) => (
              <UniformCard key={idx} className="min-h-[168px] space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="hc-title-card">{exp.title}</h3>
                  <span className="text-[15px] font-semibold text-[#087A55] shrink-0">{exp.likelihoodContext}</span>
                </div>
                <p className="hc-supporting leading-relaxed">{exp.overview}</p>
              </UniformCard>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 auto-rows-fr gap-5">
            <UniformCard className="min-h-[200px] space-y-3">
              <h3 className="hc-title-subsection">Influencing Factors</h3>
              <ul className="space-y-2 hc-supporting">
                {(result.influencingFactors ?? []).map((f, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-2 h-2 w-2 rounded-full bg-[#C6A04A] shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </UniformCard>

            <UniformCard className="min-h-[200px] space-y-3">
              <h3 className="hc-title-subsection text-[#087A55]">Safe Self-Care</h3>
              <ul className="space-y-2 hc-supporting">
                {(result.selfCareGuidance ?? []).length === 0 ? (
                  <li>Follow standard rest, hydration, and clinician guidance.</li>
                ) : (
                  (result.selfCareGuidance ?? []).map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <CheckCircle2 className="h-5 w-5 text-[#087A55] shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))
                )}
              </ul>
            </UniformCard>

            <UniformCard className="min-h-[200px] space-y-3">
              <h3 className="hc-title-subsection text-[#741F36]">When to Seek Clinical Care</h3>
              <ul className="space-y-2 hc-supporting">
                {(result.whenToSeekCare ?? []).length === 0 ? (
                  <li>Contact a licensed provider if symptoms persist or worsen.</li>
                ) : (
                  (result.whenToSeekCare ?? []).map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <AlertTriangle className="h-5 w-5 text-[#C6A04A] shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))
                )}
              </ul>
            </UniformCard>
          </div>

          <WarningPanel
            title="Seek Immediate Emergency Care If You Notice"
            action={
              <button
                type="button"
                onClick={() => onNavigate('emergency')}
                className="text-[16px] font-semibold text-[#741F36] underline"
              >
                Open Emergency Assistance ({emergencyDir.primaryNumber})
              </button>
            }
          >
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 auto-rows-fr gap-2.5 hc-body">
              {(result.emergencyWarnings ?? []).map((warn, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="font-bold text-[#741F36]">•</span>
                  <span>{warn}</span>
                </li>
              ))}
            </ul>
          </WarningPanel>
        </div>
      )}
    </div>
  );
}
