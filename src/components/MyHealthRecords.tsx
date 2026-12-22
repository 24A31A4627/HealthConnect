import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calendar,
  Check,
  ClipboardList,
  Copy,
  Eye,
  FolderHeart,
  LayoutGrid,
  Pill,
  Search,
  Table as TableIcon,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppRoute,
  DailyHealthEntry,
  DoctorVisitPrefill,
  DoctorVisitResult,
  FactCheckResult,
  HealthRecord,
  HealthRecordType,
  PatternAnalysisResult,
  PrescriptionMedicine,
  SymptomResult,
  WellnessResult,
} from '../types/health';
import { sanitizeHealthRecord } from '../utils/storage';
import {
  EmptyStatePanel,
  ModulePageHeader,
  SectionHeading,
  StatusBadge,
  SummaryMetricCard,
  UniformCard,
  WarningPanel,
} from './CommonUI';

interface MyHealthRecordsProps {
  records: HealthRecord[];
  patternEntries: DailyHealthEntry[];
  initialRecordId?: string | null;
  onClearInitialRecord?: () => void;
  onDeleteRecord: (id: string) => void;
  onDeletePatternEntry?: (id: string) => void;
  onPrepareVisit?: (prefill: DoctorVisitPrefill) => void;
  onNavigate: (route: AppRoute) => void;
  onShowToast?: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

const MODULE_LABELS: Record<HealthRecordType, string> = {
  symptom: 'Smart Symptom & Risk Checker',
  wellness: 'Mental Wellness Assessment',
  'fact-check': 'Health Fact Checker',
  'pattern-log': 'Health Pattern Detective',
  prescription: 'Prescription Assistant',
  'doctor-visit': 'Doctor Visit Preparation',
};

const TYPE_FILTERS: Array<{ key: 'all' | HealthRecordType; label: string }> = [
  { key: 'all', label: 'All Records' },
  { key: 'symptom', label: 'Symptoms' },
  { key: 'wellness', label: 'Wellness' },
  { key: 'fact-check', label: 'Fact Checks' },
  { key: 'pattern-log', label: 'Pattern Logs' },
  { key: 'prescription', label: 'Prescriptions' },
  { key: 'doctor-visit', label: 'Visit Briefs' },
];

function asRecordObject(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function asStringList(value: unknown): string[] {
  if (typeof value === 'string') {
    return value.trim() ? [value.trim()] : [];
  }
  return Array.isArray(value) ? value.map((item) => String(item)).filter(Boolean) : [];
}

function deriveRecordStatus(record: HealthRecord): string {
  const payload = asRecordObject(record.payload);
  if (record.type === 'symptom') {
    const result = asRecordObject(payload.result) as Partial<SymptomResult>;
    if (result.urgencyLevel) return `${result.urgencyLevel} Urgency`;
    if (record.title.includes('High Urgency')) return 'High Urgency';
    if (record.title.includes('Moderate Urgency')) return 'Moderate Urgency';
    return 'Low Urgency';
  }
  if (record.type === 'wellness') {
    if (typeof payload.score === 'number') return `Score ${payload.score}/100`;
    return 'Check-In Saved';
  }
  if (record.type === 'fact-check') {
    const result = asRecordObject(payload.result) as Partial<FactCheckResult>;
    return result.verdict || 'Evaluated';
  }
  if (record.type === 'prescription') {
    const meds = Array.isArray(payload.medicines) ? payload.medicines : [];
    return `${meds.length} Medicine${meds.length === 1 ? '' : 's'}`;
  }
  if (record.type === 'pattern-log') {
    return 'Pattern Summary';
  }
  if (record.type === 'doctor-visit') {
    return 'Visit Brief';
  }
  return 'Saved';
}

function buildVisitPrefillFromSymptomRecord(record: HealthRecord): DoctorVisitPrefill {
  const payload = asRecordObject(record.payload);
  const input = asRecordObject(payload.inputs ?? payload.input);
  const result = asRecordObject(payload.result) as Partial<SymptomResult>;
  const symptomsText = Array.isArray(input.symptoms)
    ? input.symptoms.map(String).join(', ')
    : input.symptoms
      ? String(input.symptoms)
      : '';
  const detailsText = input.details || input.notes ? String(input.details || input.notes) : '';
  const careQuestions = asStringList(result.whenToSeekCare).slice(0, 2);

  return {
    mainConcern: symptomsText || record.title,
    duration: input.duration ? String(input.duration) : '',
    symptoms: [
      symptomsText ? `Symptoms: ${symptomsText}` : '',
      input.severity ? `Severity: ${String(input.severity)}` : '',
      detailsText ? `Notes: ${detailsText}` : '',
      result.summary ? `Triage summary: ${result.summary}` : '',
    ]
      .filter(Boolean)
      .join(' · '),
    questions: careQuestions.join('\n'),
  };
}

function getRecordStatusTone(record: HealthRecord): 'emerald' | 'gold' | 'burgundy' | 'neutral' {
  const status = deriveRecordStatus(record);
  if (status.includes('High') || status === 'False') return 'burgundy';
  if (status.includes('Moderate') || status === 'Misleading' || status === 'Uncertain') return 'gold';
  return 'emerald';
}

function formatRecordAsPlainText(record: HealthRecord): string {
  const lines: string[] = [
    record.title,
    `Module: ${MODULE_LABELS[record.type] || record.type}`,
    `Status: ${deriveRecordStatus(record)}`,
    `Saved: ${new Date(record.createdAt).toLocaleString()}`,
    `Summary: ${record.subtitle}`,
    '',
  ];

  const payload = asRecordObject(record.payload);
  if (record.type === 'symptom') {
    const result = asRecordObject(payload.result) as Partial<SymptomResult>;
    const input = asRecordObject(payload.inputs ?? payload.input);
    const symptomsList = Array.isArray(input.symptoms)
      ? input.symptoms.map(String).join(', ')
      : input.symptoms
        ? String(input.symptoms)
        : '';
    if (symptomsList) lines.push(`Reported Symptoms: ${symptomsList}`);
    if (input.duration) lines.push(`Duration: ${String(input.duration)}`);
    if (input.severity) lines.push(`Severity: ${String(input.severity)}`);
    if (input.details || input.notes) lines.push(`Details: ${String(input.details || input.notes)}`);
    if (result.urgencyLevel) lines.push(`Urgency Level: ${result.urgencyLevel}`);
    if (result.summary) lines.push(`Guidance Summary: ${result.summary}`);
    asStringList(result.selfCareGuidance).forEach((step) => lines.push(`- Self-Care: ${step}`));
    asStringList(result.whenToSeekCare).forEach((step) => lines.push(`- Seek Care: ${step}`));
    asStringList(result.emergencyWarnings).forEach((step) => lines.push(`- Emergency Warning: ${step}`));
  } else if (record.type === 'wellness') {
    const guidance = asRecordObject(payload.guidance ?? payload.result) as Partial<WellnessResult>;
    if (typeof payload.score === 'number') {
      lines.push(`Wellness Score: ${payload.score}/100${payload.statusLabel ? ` (${String(payload.statusLabel)})` : ''}`);
    }
    const dims = asRecordObject(payload.dimensions ?? payload.checkIn);
    if (Object.keys(dims).length > 0) {
      lines.push(
        `Dimensions: ${Object.entries(dims)
          .map(([k, v]) => `${k}: ${String(v)}/5`)
          .join(', ')}`,
      );
    }
    if (guidance.summary) lines.push(`Summary: ${guidance.summary}`);
    if (guidance.moodAndStressInsight) lines.push(`Insight: ${guidance.moodAndStressInsight}`);
    if (payload.notes || payload.note) lines.push(`Reflection: ${String(payload.notes || payload.note)}`);
    asStringList(guidance.habitSuggestions).forEach((h) => lines.push(`- Habit: ${h}`));
  } else if (record.type === 'fact-check') {
    const result = asRecordObject(payload.result) as Partial<FactCheckResult>;
    if (result.extractedClaim) lines.push(`Claim: ${result.extractedClaim}`);
    if (result.verdict) lines.push(`Verdict: ${result.verdict}`);
    if (result.plainLanguageReasoning) lines.push(`Reasoning: ${result.plainLanguageReasoning}`);
    if (result.guidance) lines.push(`Guidance: ${result.guidance}`);
  } else if (record.type === 'pattern-log') {
    const analysis = asRecordObject(payload.analysis ?? payload) as Partial<PatternAnalysisResult>;
    if (analysis.overview) lines.push(`Overview: ${analysis.overview}`);
    if (Array.isArray(analysis.patterns)) {
      analysis.patterns.forEach((p, i) => {
        lines.push(`${i + 1}. ${p.observedPattern}: ${p.possibleInterpretation}`);
      });
    }
  } else if (record.type === 'prescription') {
    const meds = Array.isArray(payload.medicines) ? (payload.medicines as PrescriptionMedicine[]) : [];
    meds.forEach((m, i) => {
      lines.push(
        `${i + 1}. ${m.name || 'Unnamed medicine'} — ${m.dosage || 'Dose not specified'}, ${m.frequency || 'Frequency not specified'}, ${m.duration || 'Duration not specified'}`,
      );
      if (m.specialInstructions) lines.push(`   Notes: ${m.specialInstructions}`);
    });
    asStringList(payload.generalNotes).forEach((note) => lines.push(`Document Note: ${note}`));
  } else if (record.type === 'doctor-visit') {
    const result = (payload.result ? asRecordObject(payload.result) : payload) as Partial<DoctorVisitResult>;
    if (result.conciseSummary) lines.push(`Brief Summary: ${result.conciseSummary}`);
    asStringList(result.questionsToAsk).forEach((q) => lines.push(`- Question: ${q}`));
    asStringList(result.visitChecklist).forEach((c) => lines.push(`- Checklist: ${c}`));
  }

  return lines.join('\n');
}

function RecordDetailsBody({ record }: { record: HealthRecord }) {
  const payload = asRecordObject(record.payload);

  if (record.type === 'symptom') {
    const input = asRecordObject(payload.inputs ?? payload.input);
    const result = asRecordObject(payload.result) as Partial<SymptomResult>;
    const urgency =
      result.urgencyLevel === 'High' || result.urgencyLevel === 'Moderate' || result.urgencyLevel === 'Low'
        ? result.urgencyLevel
        : 'Low';
    const urgencyTone = urgency === 'High' ? 'burgundy' : urgency === 'Moderate' ? 'gold' : 'emerald';

    const symptomsText = Array.isArray(input.symptoms)
      ? input.symptoms.map((s) => String(s)).join(', ')
      : input.symptoms
        ? String(input.symptoms)
        : '';

    return (
      <div className="space-y-4 hc-body">
        <div className="rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#1F2421]">Reported Input</span>
            <StatusBadge label={`${urgency} Urgency`} tone={urgencyTone} />
          </div>
          {Boolean(symptomsText) && (
            <p className="text-[#1F2421]">
              <span className="font-semibold">Symptoms:</span> {symptomsText}
            </p>
          )}
          <div className="flex flex-wrap gap-4 hc-supporting">
            {Boolean(input.duration) && <span>Duration: {String(input.duration)}</span>}
            {Boolean(input.severity) && <span>Severity: {String(input.severity)}</span>}
          </div>
          {Boolean(input.details || input.notes) && (
            <p className="hc-supporting">Details: {String(input.details || input.notes)}</p>
          )}
        </div>

        {result.summary && (
          <div className="space-y-1">
            <h3 className="hc-title-card">Guidance Summary</h3>
            <p className="hc-body">{result.summary}</p>
          </div>
        )}

        {Array.isArray(result.possibleExplanations) && result.possibleExplanations.length > 0 && (
          <div className="space-y-2">
            <h3 className="hc-title-card">Possible Educational Context</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-fr gap-3">
              {result.possibleExplanations.map((item, idx) => (
                <UniformCard key={idx} padding="md" className="gap-1">
                  <p className="font-bold text-[#087A55]">{item.title}</p>
                  <p className="hc-supporting">{item.overview}</p>
                </UniformCard>
              ))}
            </div>
          </div>
        )}

        {asStringList(result.selfCareGuidance).length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card text-[#087A55]">Safe Self-Care Steps</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting text-[#1F2421]">
              {asStringList(result.selfCareGuidance).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {asStringList(result.whenToSeekCare).length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card">When to See a Doctor</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting text-[#1F2421]">
              {asStringList(result.whenToSeekCare).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {asStringList(result.emergencyWarnings).length > 0 && (
          <WarningPanel title="Emergency Warning Signs">
            <ul className="list-disc pl-5 space-y-1 hc-supporting text-[#741F36]">
              {asStringList(result.emergencyWarnings).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </WarningPanel>
        )}
      </div>
    );
  }

  if (record.type === 'wellness') {
    const result = asRecordObject(payload.guidance ?? payload.result) as Partial<WellnessResult>;
    const score = typeof payload.score === 'number' ? payload.score : null;
    const statusLabel = typeof payload.statusLabel === 'string' ? payload.statusLabel : '';
    const dimensions = asRecordObject(payload.dimensions ?? payload.checkIn);
    const flatTags = [
      typeof payload.mood === 'string' ? ['Mood', payload.mood] : null,
      typeof payload.stress === 'string' ? ['Stress', payload.stress] : null,
      typeof payload.sleepQuality === 'string' ? ['Sleep Quality', payload.sleepQuality] : null,
    ].filter(Boolean) as Array<[string, string]>;
    const noteText = typeof payload.notes === 'string' ? payload.notes : typeof payload.note === 'string' ? payload.note : '';

    return (
      <div className="space-y-4 hc-body">
        {score !== null && (
          <div className="rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="hc-supporting font-semibold">Self-Check Wellbeing Score</p>
              <p className="hc-metric text-[#087A55]">{score}/100</p>
            </div>
            {statusLabel && <StatusBadge label={statusLabel} tone="emerald" />}
          </div>
        )}

        {Object.keys(dimensions).length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 auto-rows-fr gap-2.5">
            {Object.entries(dimensions).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-[#C6A04A]/35 bg-white p-3.5 flex flex-col justify-between">
                <p className="text-[15px] text-[#57534E] capitalize">{k.replace(/([A-Z])/g, ' $1').trim()}</p>
                <p className="font-bold text-[#1F2421] font-mono-tabular mt-1">{String(v)}/5</p>
              </div>
            ))}
          </div>
        )}

        {flatTags.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 auto-rows-fr gap-2.5">
            {flatTags.map(([k, v]) => (
              <div key={k} className="rounded-xl border border-[#C6A04A]/35 bg-white p-3.5 flex flex-col justify-between">
                <p className="text-[15px] text-[#57534E]">{k}</p>
                <p className="font-bold text-[#1F2421] mt-1">{v}</p>
              </div>
            ))}
          </div>
        )}

        {noteText && (
          <div className="rounded-xl border border-[#C6A04A]/35 bg-white p-3.5 hc-supporting text-[#1F2421]">
            <span className="font-semibold">Personal Reflection: </span>
            {noteText}
          </div>
        )}

        {result.summary && <p className="hc-body">{result.summary}</p>}
        {result.moodAndStressInsight && (
          <div className="rounded-xl border border-[#C6A04A]/35 bg-[#FAF6EC] p-3.5 hc-supporting">
            {result.moodAndStressInsight}
          </div>
        )}

        {asStringList(result.habitSuggestions).length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card">Practical Habit Ideas</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting text-[#1F2421]">
              {asStringList(result.habitSuggestions).map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  if (record.type === 'fact-check') {
    const result = asRecordObject(payload.result) as Partial<FactCheckResult>;
    return (
      <div className="space-y-4 hc-body">
        <div className="rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-4 space-y-2">
          {result.verdict && <StatusBadge label={`Verdict: ${result.verdict}`} tone="emerald" />}
          <p className="font-semibold text-[#1F2421]">
            Claim: {result.extractedClaim || String(payload.claim || record.title)}
          </p>
          {result.confidenceNote && <p className="hc-supporting">{result.confidenceNote}</p>}
        </div>

        {result.plainLanguageReasoning && <p className="hc-body">{result.plainLanguageReasoning}</p>}

        {asStringList(result.supportedPoints).length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card text-[#087A55]">What Evidence Supports</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting text-[#1F2421]">
              {asStringList(result.supportedPoints).map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          </div>
        )}

        {asStringList(result.unsupportedOrMissing).length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card text-[#741F36]">Missing or Unsupported Context</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting text-[#1F2421]">
              {asStringList(result.unsupportedOrMissing).map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
          </div>
        )}

        {result.guidance && (
          <div className="rounded-xl border border-[#087A55]/30 bg-[#087A55]/8 p-3.5 hc-supporting text-[#1F2421]">
            {result.guidance}
          </div>
        )}
      </div>
    );
  }

  if (record.type === 'pattern-log') {
    const analysis = asRecordObject(payload.analysis ?? payload) as Partial<PatternAnalysisResult>;
    return (
      <div className="space-y-4 hc-body">
        {analysis.overview && <p className="hc-body">{analysis.overview}</p>}
        {Array.isArray(analysis.patterns) && analysis.patterns.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-fr gap-3">
            {analysis.patterns.map((pat, idx) => (
              <UniformCard key={idx} tone="cream" padding="md" className="gap-1.5">
                <h3 className="hc-title-card">{pat.observedPattern}</h3>
                {pat.relevantEntries && (
                  <p className="text-[15px] font-semibold text-[#087A55]">Entries: {pat.relevantEntries}</p>
                )}
                <p className="hc-supporting text-[#1F2421]">{pat.possibleInterpretation}</p>
                {pat.suggestedTrackingAction && (
                  <p className="mt-auto pt-2 border-t border-[#C6A04A]/25 hc-supporting">
                    Next step: {pat.suggestedTrackingAction}
                  </p>
                )}
              </UniformCard>
            ))}
          </div>
        )}
        {analysis.correlationCaveat && <p className="hc-supporting italic">{analysis.correlationCaveat}</p>}
      </div>
    );
  }

  if (record.type === 'prescription') {
    const meds = Array.isArray(payload.medicines) ? (payload.medicines as PrescriptionMedicine[]) : [];
    const generalNotes = asStringList(payload.generalNotes);
    return (
      <div className="space-y-4 hc-body">
        {typeof payload.fileName === 'string' && payload.fileName && (
          <p className="hc-supporting">
            Source document: <span className="font-semibold text-[#1F2421]">{payload.fileName}</span>
          </p>
        )}

        {meds.length === 0 ? (
          <p className="hc-supporting">No medicine entries stored in this record.</p>
        ) : (
          <div className="space-y-3">
            {meds.map((med, idx) => (
              <div key={med.id || idx} className="rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="hc-title-card flex items-center gap-1.5">
                    <Pill className="h-4 w-4 text-[#087A55]" />
                    {med.name || 'Unnamed medicine'}
                  </p>
                  <StatusBadge
                    label={med.source === 'manual' ? 'Manual Entry' : med.edited ? 'Extracted · Edited' : 'Extracted'}
                    tone={med.source === 'manual' ? 'gold' : 'neutral'}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 hc-supporting">
                  <p><span className="font-semibold text-[#1F2421]">Dosage:</span> {med.dosage || '—'}</p>
                  <p><span className="font-semibold text-[#1F2421]">Frequency:</span> {med.frequency || '—'}</p>
                  <p><span className="font-semibold text-[#1F2421]">Duration:</span> {med.duration || '—'}</p>
                </div>
                {med.specialInstructions && <p className="hc-supporting">Instructions: {med.specialInstructions}</p>}
              </div>
            ))}
          </div>
        )}

        {generalNotes.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card">General Notes</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting">
              {generalNotes.map((note, i) => (
                <li key={i}>{note}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  if (record.type === 'doctor-visit') {
    const result = (payload.result ? asRecordObject(payload.result) : payload) as Partial<DoctorVisitResult>;
    return (
      <div className="space-y-4 hc-body">
        {result.conciseSummary && (
          <div className="rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-4 space-y-1">
            <h3 className="hc-title-card text-[#087A55]">Visit Summary</h3>
            <p className="hc-body">{result.conciseSummary}</p>
          </div>
        )}

        {asStringList(result.symptomTimeline).length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card">Symptom Timeline</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting text-[#1F2421]">
              {asStringList(result.symptomTimeline).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {asStringList(result.importantDetails).length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card">Important Clinical Context</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting text-[#1F2421]">
              {asStringList(result.importantDetails).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {asStringList(result.questionsToAsk).length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card text-[#741F36]">Questions for Your Doctor</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting text-[#1F2421]">
              {asStringList(result.questionsToAsk).map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          </div>
        )}

        {asStringList(result.visitChecklist).length > 0 && (
          <div className="space-y-1.5">
            <h3 className="hc-title-card">Appointment Checklist</h3>
            <ul className="list-disc pl-5 space-y-1 hc-supporting">
              {asStringList(result.visitChecklist).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-fr gap-2.5 hc-supporting">
      {Object.entries(payload).map(([key, val]) => (
        <div key={key} className="rounded-xl border border-[#C6A04A]/35 bg-[#FAF6EC] p-3.5 flex flex-col">
          <p className="text-[15px] font-bold text-[#087A55] capitalize">{key}</p>
          <p className="text-[#1F2421] mt-1 break-words">
            {typeof val === 'string' || typeof val === 'number' ? String(val) : JSON.stringify(val)}
          </p>
        </div>
      ))}
    </div>
  );
}

export function MyHealthRecords({
  records,
  patternEntries,
  initialRecordId,
  onClearInitialRecord,
  onDeleteRecord,
  onDeletePatternEntry,
  onPrepareVisit,
  onNavigate,
  onShowToast,
}: MyHealthRecordsProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | HealthRecordType>('all');
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | '30d'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [selectedRecord, setSelectedRecord] = useState<HealthRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeletePatternId, setConfirmDeletePatternId] = useState<string | null>(null);
  const [copiedModal, setCopiedModal] = useState(false);

  const sanitizedRecords = useMemo(() => records.map(sanitizeHealthRecord), [records]);

  useEffect(() => {
    if (!initialRecordId) return;
    const match = sanitizedRecords.find((r) => r.id === initialRecordId);
    if (match) {
      setSelectedRecord(match);
      onClearInitialRecord?.();
    }
  }, [initialRecordId, sanitizedRecords, onClearInitialRecord]);

  const countsByType = useMemo(() => {
    const counts: Record<string, number> = { all: sanitizedRecords.length };
    for (const rec of sanitizedRecords) {
      counts[rec.type] = (counts[rec.type] || 0) + 1;
    }
    counts['pattern-log'] = (counts['pattern-log'] || 0) + patternEntries.length;
    return counts;
  }, [sanitizedRecords, patternEntries.length]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return sanitizedRecords.filter((rec) => {
      if (typeFilter !== 'all' && rec.type !== typeFilter) return false;
      if (dateFilter !== 'all') {
        const ageDays = (now - new Date(rec.createdAt).getTime()) / 86400000;
        if (dateFilter === '7d' && ageDays > 7) return false;
        if (dateFilter === '30d' && ageDays > 30) return false;
      }
      if (q) {
        const hay = `${rec.title} ${rec.subtitle} ${MODULE_LABELS[rec.type] || rec.type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sanitizedRecords, typeFilter, dateFilter, search]);

  const filteredPatternEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = Date.now();
    return [...patternEntries]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((entry) => {
        if (dateFilter !== 'all') {
          const ageDays = (now - new Date(`${entry.date}T00:00:00`).getTime()) / 86400000;
          if (dateFilter === '7d' && ageDays > 7) return false;
          if (dateFilter === '30d' && ageDays > 30) return false;
        }
        if (q) {
          const hay = `${entry.date} ${entry.symptoms.join(' ')} ${entry.foodSummary}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [patternEntries, dateFilter, search]);

  useEffect(() => {
    if (!selectedRecord) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedRecord(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedRecord]);

  const hasActiveFilters = search.trim().length > 0 || typeFilter !== 'all' || dateFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setDateFilter('all');
  };

  const handleCopyModal = async () => {
    if (!selectedRecord) return;
    try {
      await navigator.clipboard.writeText(formatRecordAsPlainText(selectedRecord));
      setCopiedModal(true);
      onShowToast?.('success', 'Copied record details', 'Record summary copied to clipboard.');
      window.setTimeout(() => setCopiedModal(false), 2000);
    } catch {
      onShowToast?.('error', 'Clipboard unavailable', 'Please select and copy the text manually.');
    }
  };

  const latestDateLabel =
    sanitizedRecords[0]?.createdAt
      ? new Date(sanitizedRecords[0].createdAt).toLocaleDateString()
      : patternEntries[0]?.date || '—';

  const showDailyPatternLogs = typeFilter === 'pattern-log' && filteredPatternEntries.length > 0;
  const nothingMatched = filteredRecords.length === 0 && !showDailyPatternLogs;

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={FolderHeart}
        kicker="Personal Archive · Analysis History"
        title="My Health Records"
        description="Search and review your saved clinical triage assessments, pattern analyses, prescriptions, and visit briefs."
        actions={
          <div className="flex items-center gap-1 rounded-xl border border-[#C6A04A]/50 bg-white p-1">
            <button
              type="button"
              aria-pressed={viewMode === 'cards'}
              onClick={() => setViewMode('cards')}
              aria-label="Card grid view"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[15px] font-semibold transition-colors ${
                viewMode === 'cards' ? 'bg-[#087A55] text-white' : 'text-[#57534E] hover:text-[#1F2421]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              Cards
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              aria-label="Archive table view"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[15px] font-semibold transition-colors ${
                viewMode === 'table' ? 'bg-[#087A55] text-white' : 'text-[#57534E] hover:text-[#1F2421]'
              }`}
            >
              <TableIcon className="h-4 w-4" />
              Table
            </button>
          </div>
        }
      />

      <section className="grid grid-cols-1 sm:grid-cols-3 auto-rows-fr gap-4">
        <SummaryMetricCard
          label="Saved Assessments"
          value={sanitizedRecords.length}
          note="Archived across clinical tools"
          icon={FolderHeart}
          tone="emerald"
        />
        <SummaryMetricCard
          label="Daily Pattern Logs"
          value={patternEntries.length}
          note="Tracked sleep, mood & symptoms"
          icon={Activity}
          tone="burgundy"
        />
        <SummaryMetricCard
          label="Most Recent Activity"
          value={latestDateLabel}
          note="Latest archived entry"
          icon={Calendar}
          tone="neutral"
        />
      </section>

      <div className="rounded-2xl border border-[#C6A04A]/55 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[#57534E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search records by title, symptom, medicine, or module..."
              className="hc-input pl-10"
            />
          </div>

          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-[#087A55] shrink-0" />
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'all' | '7d' | '30d')}
              aria-label="Filter by date"
              className="hc-input w-auto min-w-[160px] font-medium"
            >
              <option value="all">All Dates</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {TYPE_FILTERS.map((f) => {
              const count = countsByType[f.key] || 0;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={typeFilter === f.key}
                  onClick={() => setTypeFilter(f.key)}
                  className={`rounded-xl px-4 py-2 text-[15px] font-semibold transition-colors ${
                    typeFilter === f.key
                      ? 'bg-[#087A55] text-white'
                      : 'bg-[#FAF6EC] text-[#57534E] hover:text-[#1F2421] border border-[#C6A04A]/40'
                  }`}
                >
                  {f.label} ({count})
                </button>
              );
            })}
          </div>

          <span className="hc-supporting font-mono-tabular">
            {typeFilter === 'pattern-log'
              ? `Showing ${filteredRecords.length} summaries · ${filteredPatternEntries.length} daily logs`
              : `Showing ${filteredRecords.length} of ${sanitizedRecords.length}`}
          </span>
        </div>
      </div>

      {nothingMatched ? (
        <EmptyStatePanel
          icon={FolderHeart}
          title="No matching health records found"
          description={
            sanitizedRecords.length === 0
              ? 'Save results from any healthcare module to build your personal health archive.'
              : 'Try adjusting your search query, category filter, or date range.'
          }
          actions={
            <>
              {hasActiveFilters && (
                <button type="button" onClick={clearFilters} className="hc-btn-burgundy">
                  Clear Filters
                </button>
              )}
              <button type="button" onClick={() => onNavigate('symptoms')} className="hc-btn-primary">
                Open Symptom Checker
              </button>
              <button type="button" onClick={() => onNavigate('patterns')} className="hc-btn-cream">
                Daily Pattern Logs ({patternEntries.length})
              </button>
            </>
          }
        />
      ) : (
        <div className="space-y-6">
          {filteredRecords.length > 0 && viewMode === 'table' && (
            <div className="rounded-2xl border border-[#C6A04A]/55 bg-white overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[16px]">
                  <thead className="bg-[#FAF6EC] text-[#57534E] text-[15px] border-b border-[#C6A04A]/30">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Record Title</th>
                      <th className="px-5 py-3.5 font-semibold">Module</th>
                      <th className="px-5 py-3.5 font-semibold">Status</th>
                      <th className="px-5 py-3.5 font-semibold">Saved Date</th>
                      <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#C6A04A]/20">
                    {filteredRecords.map((rec) => {
                      const isSampleDemo = rec.id.startsWith('rec_demo_');
                      return (
                        <tr key={rec.id} className="hover:bg-[#FAF6EC]/50 transition-colors">
                          <td className="px-5 py-4 max-w-md">
                            <p className="font-semibold text-[#1F2421]">{rec.title}</p>
                            <p className="hc-supporting">{rec.subtitle}</p>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-[#087A55] font-medium">
                            {MODULE_LABELS[rec.type] || rec.type}
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <StatusBadge label={deriveRecordStatus(rec)} tone={getRecordStatusTone(rec)} />
                              {isSampleDemo && <StatusBadge label="Sample" tone="neutral" />}
                            </div>
                          </td>
                          <td className="px-5 py-4 font-mono-tabular whitespace-nowrap text-[#57534E]">
                            {new Date(rec.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-5 py-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setCopiedModal(false);
                                  setSelectedRecord(rec);
                                }}
                                className="hc-btn-cream py-2 px-3.5 text-[15px]"
                              >
                                <Eye className="h-4 w-4 text-[#087A55]" />
                                View
                              </button>
                              {confirmDeleteId === rec.id ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteRecord(rec.id);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="hc-btn-burgundy py-2 px-3.5 text-[15px]"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="hc-btn-secondary py-2 px-3.5 text-[15px]"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(rec.id)}
                                  aria-label={`Delete record ${rec.title}`}
                                  className="rounded-xl border border-[#C6A04A]/45 p-2 text-[#57534E] hover:text-[#741F36] hover:border-[#741F36]/50"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {filteredRecords.length > 0 && viewMode === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 auto-rows-fr gap-5">
              {filteredRecords.map((rec) => {
                const isSampleDemo = rec.id.startsWith('rec_demo_');
                return (
                  <UniformCard key={rec.id} className="min-h-[248px] justify-between gap-4">
                    <div className="min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[15px] font-semibold text-[#087A55]">
                          {MODULE_LABELS[rec.type] || rec.type}
                        </span>
                        <span className="text-[15px] text-[#57534E] font-mono-tabular">
                          {new Date(rec.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge label={deriveRecordStatus(rec)} tone={getRecordStatusTone(rec)} />
                        {isSampleDemo && <StatusBadge label="Sample Demo" tone="neutral" />}
                      </div>

                      <h2 className="hc-title-card line-clamp-2 min-h-[3rem]">{rec.title}</h2>
                      <p className="hc-supporting line-clamp-2 min-h-[2.75rem]">{rec.subtitle}</p>
                    </div>

                    <div className="mt-auto pt-4 border-t border-[#C6A04A]/25 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCopiedModal(false);
                          setSelectedRecord(rec);
                        }}
                        className="hc-btn-cream py-2 px-4 text-[16px]"
                      >
                        <Eye className="h-4 w-4 text-[#087A55]" />
                        View Details
                      </button>

                      {confirmDeleteId === rec.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteRecord(rec.id);
                              setConfirmDeleteId(null);
                            }}
                            className="hc-btn-burgundy py-2 px-3.5 text-[15px]"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="hc-btn-secondary py-2 px-3.5 text-[15px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rec.id)}
                          aria-label={`Delete record ${rec.title}`}
                          className="rounded-xl border border-[#C6A04A]/45 p-2.5 text-[#57534E] hover:text-[#741F36] hover:border-[#741F36]/50 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </UniformCard>
                );
              })}
            </div>
          )}

          {showDailyPatternLogs && (
            <section className="space-y-4">
              <SectionHeading
                title={`Daily Pattern Detective Logs (${filteredPatternEntries.length})`}
                subtitle="Daily sleep, mood, stress, hydration, activity, and symptom check-ins."
                actions={
                  <button
                    type="button"
                    onClick={() => onNavigate('patterns')}
                    className="hc-btn-primary"
                  >
                    Open Pattern Detective
                  </button>
                }
              />

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 auto-rows-fr gap-5">
                {filteredPatternEntries.map((entry) => {
                  const isSampleLog = entry.id.startsWith('sample_') || /^log_d\d+$/.test(entry.id);
                  return (
                    <UniformCard key={entry.id} className="min-h-[248px] justify-between gap-4">
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="hc-title-card font-mono-tabular">{entry.date}</span>
                          <StatusBadge
                            label={isSampleLog ? 'Sample Demo' : 'Daily Log'}
                            tone={isSampleLog ? 'neutral' : 'emerald'}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[15px] text-[#57534E] font-mono-tabular">
                          <span>Sleep: <strong className="text-[#1F2421]">{entry.sleepHours} hrs</strong></span>
                          <span>Mood: <strong className="text-[#087A55]">{entry.moodScore}/10</strong></span>
                          <span>Stress: <strong className="text-[#741F36]">{entry.stressScore}/10</strong></span>
                          <span>Water: <strong className="text-[#1F2421]">{entry.waterLiters} L</strong></span>
                          <span className="col-span-2">Activity: <strong className="text-[#1F2421]">{entry.activityMinutes} min</strong></span>
                        </div>
                        <p className="hc-supporting line-clamp-2 min-h-[2.75rem]">
                          <span className="font-semibold text-[#1F2421]">Symptoms: </span>
                          {entry.symptoms.length > 0 ? entry.symptoms.join(', ') : 'None logged'}
                        </p>
                      </div>

                      <div className="mt-auto pt-3 border-t border-[#C6A04A]/25 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate('patterns')}
                          className="text-[16px] font-semibold text-[#087A55] hover:underline"
                        >
                          View Trends &amp; Edit
                        </button>
                        {onDeletePatternEntry && (
                          confirmDeletePatternId === entry.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeletePatternEntry(entry.id);
                                  setConfirmDeletePatternId(null);
                                }}
                                className="hc-btn-burgundy py-1.5 px-3 text-[15px]"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePatternId(null)}
                                className="hc-btn-secondary py-1.5 px-3 text-[15px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePatternId(entry.id)}
                              aria-label={`Delete daily log ${entry.date}`}
                              className="rounded-xl border border-[#C6A04A]/45 p-2 text-[#57534E] hover:text-[#741F36]"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )
                        )}
                      </div>
                    </UniformCard>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {selectedRecord && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedRecord(null);
          }}
          className="fixed inset-0 z-50 bg-[#1F2421]/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl bg-white border border-[#C6A04A]/55 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#C6A04A]/35 bg-[#FAF6EC] flex items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[15px] font-semibold text-[#087A55]">
                    {MODULE_LABELS[selectedRecord.type] || selectedRecord.type}
                  </span>
                  <StatusBadge label={deriveRecordStatus(selectedRecord)} tone={getRecordStatusTone(selectedRecord)} />
                  {selectedRecord.id.startsWith('rec_demo_') && <StatusBadge label="Sample Demo" tone="neutral" />}
                </div>
                <h2 className="hc-title-subsection truncate">{selectedRecord.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#57534E] hover:text-[#1F2421] hover:bg-[#F5EEDC]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4">
              <p className="hc-supporting font-mono-tabular">
                Saved on {new Date(selectedRecord.createdAt).toLocaleString()}
              </p>
              <p className="hc-body font-medium">{selectedRecord.subtitle}</p>
              <RecordDetailsBody record={selectedRecord} />
            </div>
            <div className="px-6 py-3.5 border-t border-[#C6A04A]/35 bg-[#FAF6EC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyModal()}
                  className="hc-btn-secondary"
                >
                  {copiedModal ? <Check className="h-4 w-4 text-[#087A55]" /> : <Copy className="h-4 w-4 text-[#087A55]" />}
                  {copiedModal ? 'Copied Details' : 'Copy Details'}
                </button>
                {selectedRecord.type === 'symptom' && onPrepareVisit && (
                  <button
                    type="button"
                    onClick={() => {
                      const prefill = buildVisitPrefillFromSymptomRecord(selectedRecord);
                      setSelectedRecord(null);
                      onPrepareVisit(prefill);
                    }}
                    className="hc-btn-cream"
                  >
                    <ClipboardList className="h-4 w-4 text-[#087A55]" />
                    Prepare Visit Brief
                  </button>
                )}
                {selectedRecord.type === 'pattern-log' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRecord(null);
                      onNavigate('patterns');
                    }}
                    className="hc-btn-cream"
                  >
                    <Activity className="h-4 w-4 text-[#087A55]" />
                    Open Pattern Detective
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="hc-btn-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
