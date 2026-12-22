import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkCheck,
  CheckSquare,
  ClipboardList,
  Copy,
  Download,
  FolderHeart,
  Pencil,
  RotateCcw,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type { AppRoute, DoctorVisitPrefill, DoctorVisitResult, UserProfile } from '../../types/health';
import { generateDoctorVisitSummary } from '../../utils/api';
import {
  AiErrorAlert,
  MedicalDisclaimerBanner,
  ModulePageHeader,
  SectionHeading,
  SkeletonBlock,
  StatusBadge,
  UniformCard,
  scrollElementIntoView,
} from '../CommonUI';

interface DoctorVisitPrepProps {
  user: UserProfile;
  prefill?: DoctorVisitPrefill | null;
  onClearPrefill?: () => void;
  onSaveRecord: (title: string, subtitle: string, payload: unknown) => Promise<boolean>;
  onNavigate?: (route: AppRoute) => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

function buildLocalDoctorVisitFallback(params: {
  mainConcern: string;
  symptoms: string;
  duration: string;
  medicalHistory: string;
  medications: string;
  questions: string;
}): DoctorVisitResult {
  const { mainConcern, symptoms, duration, medicalHistory, medications, questions } = params;
  const userQuestions = questions
    .split(/\n+/)
    .map((q) => q.trim())
    .filter(Boolean);

  return {
    conciseSummary: `Main concern: ${mainConcern.trim()}. Reported symptoms: ${symptoms.trim()}. Duration/frequency: ${duration.trim()}.`,
    symptomTimeline: [
      `Main concern: ${mainConcern.trim()}`,
      `Reported duration & frequency: ${duration.trim()}`,
      `Symptom notes: ${symptoms.trim()}`,
    ],
    importantDetails: [
      medicalHistory.trim()
        ? `Previous medical history: ${medicalHistory.trim()}`
        : 'Previous medical history: None entered',
      medications.trim()
        ? `Current medications & supplements: ${medications.trim()}`
        : 'Current medications & supplements: None entered',
    ],
    questionsToAsk:
      userQuestions.length > 0
        ? userQuestions
        : ['What evaluation or follow-up steps do you recommend based on these symptoms?'],
    visitChecklist: [
      'Bring current medications or supplement labels',
      'Bring any recent lab reports or imaging summaries',
      'Share symptom start date and anything that worsens or relieves symptoms',
    ],
    preparationNote:
      'Organized locally from your entered notes without inventing any medical history or external facts.',
  };
}

export function DoctorVisitPrep({
  user,
  prefill,
  onClearPrefill,
  onSaveRecord,
  onNavigate,
  onShowToast,
}: DoctorVisitPrepProps) {
  const briefRef = useRef<HTMLDivElement | null>(null);
  const [mainConcern, setMainConcern] = useState(prefill?.mainConcern || '');
  const [symptoms, setSymptoms] = useState(prefill?.symptoms || '');
  const [duration, setDuration] = useState(prefill?.duration || '');
  const [medicalHistory, setMedicalHistory] = useState(prefill?.medicalHistory || '');
  const [medications, setMedications] = useState(prefill?.medications || '');
  const [questions, setQuestions] = useState(prefill?.questions || '');
  const [hasPrefillNotice, setHasPrefillNotice] = useState(Boolean(prefill));

  const [validationError, setValidationError] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<{
    mainConcern?: boolean;
    duration?: boolean;
    symptoms?: boolean;
  }>({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submittedFacts, setSubmittedFacts] = useState<{
    mainConcern: string;
    duration: string;
    symptoms: string;
    medicalHistory: string;
    medications: string;
    questions: string;
  } | null>(null);
  const [result, setResult] = useState<DoctorVisitResult | null>(null);
  const [editingBrief, setEditingBrief] = useState(false);
  const [editableSummaryText, setEditableSummaryText] = useState('');
  const [editableTimelineText, setEditableTimelineText] = useState('');
  const [editableDetailsText, setEditableDetailsText] = useState('');
  const [editableQuestionsText, setEditableQuestionsText] = useState('');
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.mainConcern !== undefined) setMainConcern(prefill.mainConcern);
    if (prefill.symptoms !== undefined) setSymptoms(prefill.symptoms);
    if (prefill.duration !== undefined) setDuration(prefill.duration);
    if (prefill.medicalHistory !== undefined) setMedicalHistory(prefill.medicalHistory);
    if (prefill.medications !== undefined) setMedications(prefill.medications);
    if (prefill.questions !== undefined) setQuestions(prefill.questions);
    setHasPrefillNotice(true);
    setMissingFields({});
    setValidationError(null);
    setSaved(false);
  }, [prefill]);

  const prioritizeUserQuestions = (aiQuestions: string[], rawUserQuestions: string): string[] => {
    const userLines = rawUserQuestions
      .split(/\n+/)
      .map((q) => q.trim())
      .filter(Boolean);
    const seen = new Set<string>();
    const combined: string[] = [];
    for (const q of [...userLines, ...aiQuestions]) {
      const clean = q.trim();
      if (!clean) continue;
      const key = clean.toLowerCase().replace(/[?.!]+$/, '');
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(clean);
    }
    return combined;
  };

  const applyResultToEditableState = (res: DoctorVisitResult, rawUserQuestions: string) => {
    const orderedQuestions = prioritizeUserQuestions(res.questionsToAsk ?? [], rawUserQuestions);
    const normalized: DoctorVisitResult = {
      ...res,
      questionsToAsk: orderedQuestions,
    };
    setResult(normalized);
    setEditableSummaryText(normalized.conciseSummary);
    setEditableTimelineText((normalized.symptomTimeline ?? []).join('\n'));
    setEditableDetailsText((normalized.importantDetails ?? []).join('\n'));
    setEditableQuestionsText(orderedQuestions.join('\n'));
    setCheckedItems({});
    setEditingBrief(false);
  };

  const runGeneration = async () => {
    setValidationError(null);
    setApiError(null);

    const nextMissing = {
      mainConcern: !mainConcern.trim(),
      duration: !duration.trim(),
      symptoms: !symptoms.trim(),
    };
    if (nextMissing.mainConcern || nextMissing.duration || nextMissing.symptoms) {
      setMissingFields(nextMissing);
      setValidationError('Complete Main Health Concern, Duration & Frequency, and Symptoms before generating.');
      return;
    }
    setMissingFields({});

    const factsSnapshot = {
      mainConcern: mainConcern.trim(),
      duration: duration.trim(),
      symptoms: symptoms.trim(),
      medicalHistory: medicalHistory.trim(),
      medications: medications.trim(),
      questions: questions.trim(),
    };
    setSubmittedFacts(factsSnapshot);
    setLoading(true);
    setSaved(false);
    try {
      const res = await generateDoctorVisitSummary(factsSnapshot);
      applyResultToEditableState(res, factsSnapshot.questions);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI visit organizer.';
      setApiError(`${msg} Organized your brief locally using only the details you entered.`);
      applyResultToEditableState(buildLocalDoctorVisitFallback(factsSnapshot), factsSnapshot.questions);
    } finally {
      setLoading(false);
      window.setTimeout(() => scrollElementIntoView(briefRef.current), 60);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runGeneration();
  };

  const handleReset = () => {
    setMainConcern('');
    setSymptoms('');
    setDuration('');
    setMedicalHistory('');
    setMedications('');
    setQuestions('');
    setValidationError(null);
    setMissingFields({});
    setApiError(null);
    setSubmittedFacts(null);
    setResult(null);
    setEditableSummaryText('');
    setEditableTimelineText('');
    setEditableDetailsText('');
    setEditableQuestionsText('');
    setCheckedItems({});
    setEditingBrief(false);
    setSaved(false);
    setHasPrefillNotice(false);
    onClearPrefill?.();
  };

  const toLines = (text: string) =>
    text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

  const currentBrief = (): DoctorVisitResult | null => {
    if (!result) return null;
    return {
      ...result,
      conciseSummary: editableSummaryText.trim() || result.conciseSummary,
      symptomTimeline: toLines(editableTimelineText),
      importantDetails: toLines(editableDetailsText),
      questionsToAsk: toLines(editableQuestionsText),
    };
  };

  const buildPlainTextBrief = () => {
    const brief = currentBrief();
    if (!brief) return '';
    return [
      'HealthConnect — DOCTOR VISIT PREPARATION BRIEF',
      `Generated: ${new Date().toLocaleString()}`,
      '',
      'USER-PROVIDED FACTS',
      `Main Concern: ${submittedFacts?.mainConcern || mainConcern.trim()}`,
      `Duration & Frequency: ${submittedFacts?.duration || duration.trim()}`,
      `Symptoms: ${submittedFacts?.symptoms || symptoms.trim()}`,
      `Medical History: ${submittedFacts?.medicalHistory || medicalHistory.trim() || 'None entered'}`,
      `Medications: ${submittedFacts?.medications || medications.trim() || 'None entered'}`,
      '',
      'CONCISE HEALTH SUMMARY',
      brief.conciseSummary,
      '',
      'SYMPTOM TIMELINE',
      ...brief.symptomTimeline.map((t) => `- ${t}`),
      '',
      'IMPORTANT DETAILS TO MENTION',
      ...brief.importantDetails.map((d) => `- ${d}`),
      '',
      'QUESTIONS TO ASK THE DOCTOR',
      ...brief.questionsToAsk.map((q, i) => `${i + 1}. ${q}`),
      '',
      'APPOINTMENT CHECKLIST',
      ...(brief.visitChecklist ?? []).map((c, i) => `[${checkedItems[i] ? 'x' : ' '}] ${c}`),
    ].join('\n');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextBrief());
      onShowToast('success', 'Copied visit summary', 'Appointment brief copied to clipboard.');
    } catch {
      onShowToast('error', 'Clipboard unavailable', 'Please copy the text manually.');
    }
  };

  const handleDownload = () => {
    const content = buildPlainTextBrief();
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `doctor-visit-brief-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast('success', 'Summary downloaded', 'Saved as a plain text file.');
  };

  const handleSave = async () => {
    const brief = currentBrief();
    if (!brief || saving || saved) return;
    const factsToSave = submittedFacts ?? {
      mainConcern,
      symptoms,
      duration,
      medicalHistory,
      medications,
      questions,
    };
    setSaving(true);
    const ok = await onSaveRecord(
      `Doctor Visit Brief: ${factsToSave.mainConcern.trim().slice(0, 48)}`,
      `${factsToSave.duration.trim()} · ${brief.questionsToAsk.length} prepared question${brief.questionsToAsk.length === 1 ? '' : 's'}`,
      {
        inputs: factsToSave,
        result: brief,
      },
    );
    setSaving(false);
    if (ok) {
      setSaved(true);
      onShowToast(
        'success',
        'Saved to My Health Records',
        user.authProvider === 'firebase'
          ? 'Appointment brief synced to Cloud Firestore.'
          : 'Appointment brief saved locally in this browser.',
      );
    }
  };

  const briefView = currentBrief();

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={ClipboardList}
        kicker="Consultation Brief · Appointment Readiness"
        title="Doctor Visit Preparation Assistant"
        description="Organize your symptoms, history, medications, and questions into an editable consultation brief."
      />

      <MedicalDisclaimerBanner text="Preparation tool only: Organizes only the facts you provide without inventing medical history or replacing clinical evaluation." />

      {hasPrefillNotice && (
        <div className="rounded-2xl border border-[#087A55]/35 bg-[#087A55]/8 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[15px] text-[#1F2421]">
            <Sparkles className="h-4 w-4 text-[#087A55] shrink-0" />
            <span>
              <strong>Prefilled from symptom context:</strong> Review or edit the details below before generating your brief.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              handleReset();
            }}
            className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#741F36] hover:underline"
          >
            <X className="h-4 w-4" />
            Clear Prefill
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-8 rounded-2xl border border-[#C6A04A]/55 bg-white p-6 sm:p-8 space-y-5 shadow-xs"
        >
          {validationError && (
            <div
              role="alert"
              className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[16px] font-semibold text-[#741F36]"
            >
              {validationError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="dv-concern" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Main Health Concern (Required)
              </label>
              <input
                id="dv-concern"
                type="text"
                value={mainConcern}
                aria-invalid={Boolean(missingFields.mainConcern)}
                onChange={(e) => {
                  setMainConcern(e.target.value);
                  if (missingFields.mainConcern) setMissingFields((p) => ({ ...p, mainConcern: false }));
                }}
                placeholder="e.g. Recurring afternoon headaches and fatigue"
                className={`hc-input ${
                  missingFields.mainConcern ? 'border-[#741F36] ring-1 ring-[#741F36]/30 bg-[#741F36]/5' : ''
                }`}
              />
            </div>
            <div>
              <label htmlFor="dv-duration" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Duration &amp; Frequency (Required)
              </label>
              <input
                id="dv-duration"
                type="text"
                value={duration}
                aria-invalid={Boolean(missingFields.duration)}
                onChange={(e) => {
                  setDuration(e.target.value);
                  if (missingFields.duration) setMissingFields((p) => ({ ...p, duration: false }));
                }}
                placeholder="e.g. 3 weeks, mostly 3–4 afternoons per week"
                className={`hc-input ${
                  missingFields.duration ? 'border-[#741F36] ring-1 ring-[#741F36]/30 bg-[#741F36]/5' : ''
                }`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="dv-symptoms" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Symptoms &amp; What Improves or Worsens Them (Required)
            </label>
            <textarea
              id="dv-symptoms"
              rows={3}
              value={symptoms}
              aria-invalid={Boolean(missingFields.symptoms)}
              onChange={(e) => {
                setSymptoms(e.target.value);
                if (missingFields.symptoms) setMissingFields((p) => ({ ...p, symptoms: false }));
              }}
              placeholder="Describe quality, timing, triggers, or relief factors..."
              className={`hc-input ${
                missingFields.symptoms ? 'border-[#741F36] ring-1 ring-[#741F36]/30 bg-[#741F36]/5' : ''
              }`}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="dv-history" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Previous Medical History (Optional)
              </label>
              <textarea
                id="dv-history"
                rows={2}
                value={medicalHistory}
                onChange={(e) => setMedicalHistory(e.target.value)}
                placeholder="Allergies, past diagnoses, or recent lab checks..."
                className="hc-input"
              />
            </div>
            <div>
              <label htmlFor="dv-meds" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Current Medications &amp; Supplements (Optional)
              </label>
              <textarea
                id="dv-meds"
                rows={2}
                value={medications}
                onChange={(e) => setMedications(e.target.value)}
                placeholder="Names and doses if known..."
                className="hc-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="dv-questions" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
              Your Questions for the Doctor (Optional)
            </label>
            <textarea
              id="dv-questions"
              rows={2}
              value={questions}
              onChange={(e) => setQuestions(e.target.value)}
              placeholder="e.g. Should I get blood work? Could screen posture or sleep be contributing?"
              className="hc-input"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-3 border-t border-[#C6A04A]/25">
            {(mainConcern || symptoms || duration || result) && (
              <button type="button" onClick={handleReset} className="hc-btn-secondary">
                <RotateCcw className="h-4 w-4" />
                Reset Form
              </button>
            )}
            <button type="submit" disabled={loading} className="hc-btn-primary">
              {loading ? 'Preparing Brief...' : 'Generate Visit Summary'}
            </button>
          </div>
        </form>

        <aside className="xl:col-span-4 space-y-5">
          <UniformCard className="space-y-3.5">
            <h2 className="hc-title-subsection">What Makes a Clear Brief</h2>
            <ul className="space-y-2.5 hc-supporting">
              <li>
                <strong className="text-[#1F2421]">Timeline first:</strong> Note when symptoms started and time-of-day patterns.
              </li>
              <li>
                <strong className="text-[#1F2421]">Full medication list:</strong> Include prescriptions, OTC painkillers, and supplements.
              </li>
              <li>
                <strong className="text-[#1F2421]">Top 2–3 questions:</strong> Prioritize what matters most during a short visit.
              </li>
            </ul>
          </UniformCard>

          <UniformCard tone="cream" className="space-y-2.5">
            <h2 className="hc-title-card">Edit &amp; Export Anytime</h2>
            <p className="hc-supporting">
              Edit every section inline after generation, copy to your phone, download a text file, or archive to My Health Records.
            </p>
          </UniformCard>
        </aside>
      </div>

      {loading && <SkeletonBlock lines={6} />}
      {apiError && !loading && <AiErrorAlert error={apiError} onRetry={() => void runGeneration()} />}

      {briefView && !loading && (
        <div ref={briefRef} className="space-y-5 scroll-mt-24 hc-page-enter">
          {submittedFacts && (
            <div className="rounded-2xl border border-[#C6A04A]/55 bg-[#FAF6EC] p-6 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[15px] font-semibold text-[#087A55]">Verified User Input</p>
                  <h2 className="hc-title-subsection">Your Entered Clinical Facts</h2>
                </div>
                <StatusBadge label="Reported directly by you" tone="neutral" />
              </div>
              <dl className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-[15px] sm:text-[16px]">
                <div>
                  <dt className="font-semibold text-[#57534E]">Main Concern</dt>
                  <dd className="text-[#1F2421] mt-0.5">{submittedFacts.mainConcern}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#57534E]">Duration &amp; Frequency</dt>
                  <dd className="text-[#1F2421] mt-0.5">{submittedFacts.duration}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#57534E]">Reported Symptoms</dt>
                  <dd className="text-[#1F2421] mt-0.5">{submittedFacts.symptoms}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#57534E]">Medical History</dt>
                  <dd className="text-[#1F2421] mt-0.5">{submittedFacts.medicalHistory || 'None entered'}</dd>
                </div>
                <div className="md:col-span-2">
                  <dt className="font-semibold text-[#57534E]">Current Medications &amp; Supplements</dt>
                  <dd className="text-[#1F2421] mt-0.5">{submittedFacts.medications || 'None entered'}</dd>
                </div>
              </dl>
            </div>
          )}

          <div className="rounded-2xl border border-[#C6A04A]/55 bg-white p-6 sm:p-7 space-y-4 shadow-xs">
            <SectionHeading
              title="Concise Health"
              accent="Summary"
              subtitle="Organized preparation brief ready for your consultation."
              actions={
                <>
                  <button
                    type="button"
                    onClick={() => setEditingBrief((v) => !v)}
                    className="hc-btn-cream"
                  >
                    <Pencil className="h-4 w-4 text-[#087A55]" />
                    {editingBrief ? 'Done Editing' : 'Edit Brief'}
                  </button>
                  <button type="button" onClick={() => void handleCopy()} className="hc-btn-secondary">
                    <Copy className="h-4 w-4 text-[#087A55]" />
                    Copy
                  </button>
                  <button type="button" onClick={handleDownload} className="hc-btn-secondary">
                    <Download className="h-4 w-4 text-[#087A55]" />
                    Download
                  </button>
                  {saved && onNavigate && (
                    <button type="button" onClick={() => onNavigate('records')} className="hc-btn-secondary">
                      <FolderHeart className="h-4 w-4 text-[#087A55]" />
                      Open Records
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saved || saving}
                    className="hc-btn-primary"
                  >
                    <BookmarkCheck className="h-4 w-4" />
                    {saved ? 'Saved' : saving ? 'Saving...' : 'Save Brief'}
                  </button>
                </>
              }
            />

            {editingBrief ? (
              <textarea
                rows={4}
                value={editableSummaryText}
                onChange={(e) => {
                  setEditableSummaryText(e.target.value);
                  setSaved(false);
                }}
                className="hc-input border-[#087A55]"
              />
            ) : (
              <p className="hc-body">{briefView.conciseSummary}</p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-5">
            <UniformCard className="min-h-[220px] space-y-3">
              <h3 className="hc-title-card">Symptom Timeline</h3>
              {editingBrief ? (
                <textarea
                  rows={4}
                  value={editableTimelineText}
                  onChange={(e) => {
                    setEditableTimelineText(e.target.value);
                    setSaved(false);
                  }}
                  placeholder="One timeline point per line"
                  className="hc-input flex-1 border-[#087A55]"
                />
              ) : (
                <ul className="space-y-2 hc-body text-[#57534E]">
                  {briefView.symptomTimeline.map((t, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="mt-2 h-2 w-2 rounded-full bg-[#741F36] shrink-0" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              )}
            </UniformCard>

            <UniformCard className="min-h-[220px] space-y-3">
              <h3 className="hc-title-card">Important Details to Mention</h3>
              {editingBrief ? (
                <textarea
                  rows={4}
                  value={editableDetailsText}
                  onChange={(e) => {
                    setEditableDetailsText(e.target.value);
                    setSaved(false);
                  }}
                  placeholder="One detail per line"
                  className="hc-input flex-1 border-[#087A55]"
                />
              ) : (
                <ul className="space-y-2 hc-body text-[#57534E]">
                  {briefView.importantDetails.map((d, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="mt-2 h-2 w-2 rounded-full bg-[#087A55] shrink-0" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              )}
            </UniformCard>

            <UniformCard className="min-h-[220px] space-y-3">
              <div>
                <h3 className="hc-title-card">Questions to Ask Your Doctor</h3>
                <p className="hc-supporting mt-0.5">
                  Your entered questions appear first, followed by follow-up suggestions.
                </p>
              </div>
              {editingBrief ? (
                <textarea
                  rows={4}
                  value={editableQuestionsText}
                  onChange={(e) => {
                    setEditableQuestionsText(e.target.value);
                    setSaved(false);
                  }}
                  placeholder="One question per line"
                  className="hc-input flex-1 border-[#087A55]"
                />
              ) : (
                <ol className="list-decimal list-inside space-y-2 hc-body">
                  {briefView.questionsToAsk.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ol>
              )}
            </UniformCard>

            <UniformCard className="min-h-[220px] space-y-3">
              <h3 className="hc-title-card">Visit Information Checklist</h3>
              <div className="space-y-2">
                {(briefView.visitChecklist ?? []).map((item, idx) => {
                  const checked = Boolean(checkedItems[idx]);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="w-full text-left flex items-start gap-2.5 hc-body py-1"
                    >
                      {checked ? (
                        <CheckSquare className="h-5 w-5 text-[#087A55] shrink-0 mt-0.5" />
                      ) : (
                        <Square className="h-5 w-5 text-[#C6A04A] shrink-0 mt-0.5" />
                      )}
                      <span className={checked ? 'line-through text-[#57534E]' : ''}>{item}</span>
                    </button>
                  );
                })}
              </div>
            </UniformCard>
          </div>
        </div>
      )}
    </div>
  );
}
