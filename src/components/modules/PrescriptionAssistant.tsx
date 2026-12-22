import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  Copy,
  FileText,
  FolderHeart,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppRoute, PrescriptionMedicine, UserProfile } from '../../types/health';
import { extractPrescription } from '../../utils/api';
import {
  AiErrorAlert,
  EmptyStatePanel,
  MedicalDisclaimerBanner,
  ModulePageHeader,
  SectionHeading,
  SkeletonBlock,
  StatusBadge,
  UniformCard,
  scrollElementIntoView,
} from '../CommonUI';

interface PrescriptionAssistantProps {
  user: UserProfile;
  onSaveRecord: (title: string, subtitle: string, payload: unknown) => Promise<boolean>;
  onNavigate?: (route: AppRoute) => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

export function PrescriptionAssistant({
  user,
  onSaveRecord,
  onNavigate,
  onShowToast,
}: PrescriptionAssistantProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const reviewRef = useRef<HTMLDivElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileBase64, setFileBase64] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [medicines, setMedicines] = useState<PrescriptionMedicine[]>([]);
  const [generalNotes, setGeneralNotes] = useState('');
  const [safetyReminder, setSafetyReminder] = useState('');
  const [hasExtracted, setHasExtracted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleFile = (file: File) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
    if (!allowed.includes(file.type)) {
      onShowToast('error', 'Unsupported file format', 'Please upload a PNG, JPG, WEBP image or PDF document.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onShowToast('error', 'File exceeds 10 MB limit', 'Please upload a smaller prescription scan or image.');
      return;
    }

    setFileName(file.name);
    setMimeType(file.type);
    setApiError(null);
    setSaved(false);
    setHasExtracted(false);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      setFileBase64(base64);
      setPreviewUrl(file.type.startsWith('image/') ? dataUrl : null);
    };
    reader.readAsDataURL(file);
  };

  const resetDocument = () => {
    setFileName('');
    setMimeType('');
    setPreviewUrl(null);
    setFileBase64(null);
    setApiError(null);
    setMedicines([]);
    setGeneralNotes('');
    setSafetyReminder('');
    setHasExtracted(false);
    setSaved(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const runExtraction = async () => {
    if (!fileBase64 || !mimeType) {
      onShowToast('error', 'No file selected', 'Upload a prescription image or PDF first.');
      return;
    }
    setLoading(true);
    setApiError(null);
    setSaved(false);
    try {
      const res = await extractPrescription({ fileBase64, mimeType, fileName });
      const seenKeys = new Set<string>();
      const uniqueMeds = res.medicines
        .map((m) => ({
          ...m,
          source: m.source || ('extracted' as const),
          edited: false,
        }))
        .filter((m) => {
          const key = [m.name, m.dosage, m.frequency, m.duration]
            .map((v) => v.trim().toLowerCase())
            .join('|');
          if (!key.replace(/\|/g, '')) return true;
          if (seenKeys.has(key)) return false;
          seenKeys.add(key);
          return true;
        });
      setMedicines(uniqueMeds);
      setGeneralNotes(res.generalNotes);
      setSafetyReminder(
        res.safetyReminder ||
          'Always verify every medicine name, dosage, and timing with your prescribing doctor or licensed pharmacist.',
      );
      setHasExtracted(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to extract prescription details.';
      setApiError(
        `${msg} Nothing was guessed—retry extraction or click "Add Manual Entry" to transcribe fields yourself.`,
      );
      setHasExtracted(true);
    } finally {
      setLoading(false);
      window.setTimeout(() => scrollElementIntoView(reviewRef.current), 60);
    }
  };

  const updateMedicineField = (
    id: string,
    field: keyof Omit<PrescriptionMedicine, 'id'>,
    value: string,
  ) => {
    setSaved(false);
    setMedicines((prev) =>
      prev.map((med) =>
        med.id === id
          ? {
              ...med,
              [field]: value,
              edited: med.source === 'extracted' ? true : med.edited,
            }
          : med,
      ),
    );
  };

  const deleteMedicineCard = (id: string) => {
    setSaved(false);
    setMedicines((prev) => prev.filter((m) => m.id !== id));
  };

  const addBlankMedicine = () => {
    setHasExtracted(true);
    setSaved(false);
    setMedicines((prev) => [
      ...prev,
      {
        id: `med_manual_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: '',
        dosage: '',
        frequency: '',
        duration: '',
        specialInstructions: '',
        confidence: 'needs_verification',
        verificationReason: 'Manual entry — verify every detail against the original prescription.',
        source: 'manual',
        edited: false,
      },
    ]);
  };

  const copySummary = async () => {
    const lines = medicines.map(
      (m, i) =>
        `${i + 1}. ${m.name || 'Unnamed medicine'} [${m.source === 'manual' ? 'Manual Entry' : m.edited ? 'Extracted · Edited' : 'Extracted from Document'}] | Dosage: ${m.dosage || 'Not entered'} | Frequency: ${m.frequency || 'Not entered'} | Duration: ${m.duration || 'Not entered'} | Instructions: ${m.specialInstructions || 'None'} (${m.confidence === 'clear' ? 'Verified/Clear' : 'Needs verification'})`,
    );
    const text = `Prescription Summary (${fileName || 'Manual Entry'})\n\n${lines.join('\n')}\n\nSafety Note: Verify all entries with your doctor or pharmacist.`;
    try {
      await navigator.clipboard.writeText(text);
      onShowToast('success', 'Copied prescription summary', 'Formatted medicine list copied to clipboard.');
    } catch {
      onShowToast('error', 'Clipboard unavailable', 'Please select and copy the text manually.');
    }
  };

  const handleSave = async () => {
    if (medicines.length === 0 || saving || saved) return;
    const missingName = medicines.some((m) => !m.name.trim());
    if (missingName) {
      onShowToast('error', 'Medicine name required', 'Enter a name for every medicine card or remove blank cards before saving.');
      return;
    }

    setSaving(true);
    const extractedCount = medicines.filter((m) => m.source !== 'manual').length;
    const manualCount = medicines.filter((m) => m.source === 'manual').length;
    const ok = await onSaveRecord(
      `Prescription Review (${medicines.length} item${medicines.length === 1 ? '' : 's'})`,
      `${fileName || 'Manual entry'} · ${extractedCount} extracted, ${manualCount} manual`,
      { fileName, medicines, generalNotes },
    );
    setSaving(false);
    if (ok) {
      setSaved(true);
      onShowToast(
        'success',
        'Saved to My Health Records',
        user.authProvider === 'firebase'
          ? 'Prescription review synced to Cloud Firestore.'
          : 'Prescription review saved locally in this browser.',
      );
    }
  };

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={FileText}
        kicker="Medication Organization · Safe Transcription"
        title="Prescription Understanding Assistant"
        description="Upload a prescription image or PDF to transcribe visible medicine details, or transcribe items manually."
        actions={
          (fileBase64 || medicines.length > 0) && (
            <button type="button" onClick={resetDocument} className="hc-btn-secondary">
              <RotateCcw className="h-4 w-4" />
              Reset Document
            </button>
          )
        }
      />

      <MedicalDisclaimerBanner text="Medication safety rule: This assistant never prescribes or adjusts doses. Unclear fields are marked 'Needs verification', and extracted items are separated from manual entries." />

      <div className="grid grid-cols-1 lg:grid-cols-12 auto-rows-fr gap-6">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleFile(f);
          }}
          className={`lg:col-span-7 box-border w-full h-full min-w-0 min-h-[280px] rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors flex flex-col items-center justify-center shadow-xs ${
            dragActive ? 'border-[#087A55] bg-[#087A55]/10' : 'border-[#C6A04A]/65 bg-white'
          }`}
        >
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#087A55]/10 text-[#087A55] border border-[#C6A04A]/45 mb-3">
            <Upload className="h-6 w-6" />
          </span>
          <h2 className="hc-title-subsection">Drag and drop prescription image or PDF</h2>
          <p className="hc-supporting mt-1">Supports PNG, JPG, WEBP, and PDF up to 10 MB</p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
            className="sr-only"
          />

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hc-btn-cream"
            >
              Choose File
            </button>
            <button
              type="button"
              onClick={() => void runExtraction()}
              disabled={!fileBase64 || loading}
              className="hc-btn-primary"
            >
              {loading ? 'Reading Prescription...' : 'Extract Prescription Text'}
            </button>
            {!hasExtracted && medicines.length === 0 && (
              <button
                type="button"
                onClick={addBlankMedicine}
                className="hc-btn-secondary"
              >
                <Plus className="h-4 w-4 text-[#087A55]" />
                Add Manual Entry
              </button>
            )}
          </div>
        </div>

        <UniformCard className="lg:col-span-5 min-h-[280px] justify-between">
          <div>
            <p className="hc-title-card mb-3">Document Preview</p>
            {!fileBase64 ? (
              <div className="h-44 rounded-xl bg-[#FAF6EC] border border-[#C6A04A]/40 flex items-center justify-center hc-supporting px-4 text-center">
                Selected image or PDF preview appears here before extraction.
              </div>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt="Uploaded prescription preview"
                className="h-44 w-full object-contain rounded-xl bg-[#FAF6EC] border border-[#C6A04A]/40"
              />
            ) : (
              <div className="h-44 rounded-xl bg-[#FAF6EC] border border-[#C6A04A]/40 flex flex-col items-center justify-center p-4 text-center">
                <FileText className="h-8 w-8 text-[#087A55] mb-2" />
                <p className="text-[16px] font-semibold text-[#1F2421] break-all">{fileName}</p>
                <p className="hc-supporting mt-1">PDF document ready for AI extraction</p>
              </div>
            )}
          </div>
          {fileName && (
            <p className="mt-3 hc-supporting truncate">
              Active file: <span className="font-semibold text-[#1F2421]">{fileName}</span>
            </p>
          )}
        </UniformCard>
      </div>

      {loading && <SkeletonBlock lines={5} />}
      {apiError && !loading && <AiErrorAlert error={apiError} onRetry={() => void runExtraction()} />}

      {!hasExtracted && medicines.length === 0 && !loading && (
        <div className="grid grid-cols-1 md:grid-cols-3 auto-rows-fr gap-5">
          <UniformCard className="min-h-[184px] space-y-2">
            <p className="text-[15px] font-semibold text-[#087A55]">01. Upload or Add Manually</p>
            <h3 className="hc-title-card">Clear Image or PDF</h3>
            <p className="hc-supporting">
              Drop a prescription scan above, or create manual medicine cards directly.
            </p>
          </UniformCard>
          <UniformCard className="min-h-[184px] space-y-2">
            <p className="text-[15px] font-semibold text-[#087A55]">02. Review Flagged Fields</p>
            <h3 className="hc-title-card">Unclear Items Marked</h3>
            <p className="hc-supporting">
              Handwriting or blurred dosages are flagged as &ldquo;Needs verification&rdquo; rather than guessed.
            </p>
          </UniformCard>
          <UniformCard tone="cream" className="min-h-[184px] space-y-2">
            <p className="text-[15px] font-semibold text-[#741F36]">03. Pharmacist Check</p>
            <h3 className="hc-title-card">Confirm Before Dosing</h3>
            <p className="hc-supporting">
              Always cross-check extracted names, strengths, and schedules against your pharmacy bottle.
            </p>
          </UniformCard>
        </div>
      )}

      {(hasExtracted || medicines.length > 0) && !loading && (
        <div ref={reviewRef} className="space-y-5 scroll-mt-24 hc-page-enter">
          <SectionHeading
            title="Medication Review"
            accent="Cards"
            subtitle="Extracted fields and manually entered items are labeled separately for safety."
            actions={
              <>
                <button type="button" onClick={addBlankMedicine} className="hc-btn-secondary">
                  <Plus className="h-4 w-4 text-[#087A55]" />
                  Add Manual Item
                </button>
                <button
                  type="button"
                  onClick={() => void copySummary()}
                  disabled={medicines.length === 0}
                  className="hc-btn-secondary"
                >
                  <Copy className="h-4 w-4 text-[#087A55]" />
                  Copy Summary
                </button>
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
                  disabled={medicines.length === 0 || saved || saving}
                  className="hc-btn-primary"
                >
                  <BookmarkCheck className="h-4 w-4" />
                  {saved ? 'Saved' : saving ? 'Saving...' : 'Save Review'}
                </button>
              </>
            }
          />

          {generalNotes && (
            <div className="rounded-xl border border-[#C6A04A]/50 bg-[#FAF6EC] px-5 py-3.5 hc-body">
              <strong className="text-[#1F2421]">Document Notes:</strong> {generalNotes}
            </div>
          )}

          {medicines.length === 0 ? (
            <EmptyStatePanel
              icon={FileText}
              title="No readable medicines extracted"
              description="Upload a clearer scan or add medicine details manually."
              actions={
                <button type="button" onClick={addBlankMedicine} className="hc-btn-primary">
                  <Plus className="h-4 w-4" />
                  Add Manual Item
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-5">
              {medicines.map((med) => {
                const needsCheck = med.confidence === 'needs_verification';
                const isManual = med.source === 'manual';
                return (
                  <div
                    key={med.id}
                    className={`box-border w-full h-full min-w-0 min-h-[388px] rounded-2xl border bg-white p-6 flex flex-col gap-3.5 shadow-xs ${
                      needsCheck ? 'border-[#741F36]/55' : 'border-[#C6A04A]/55'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          label={needsCheck ? 'Needs verification' : 'Clearly legible'}
                          tone={needsCheck ? 'burgundy' : 'emerald'}
                          icon={needsCheck ? AlertTriangle : CheckCircle2}
                        />
                        <StatusBadge
                          label={
                            isManual
                              ? 'Manual Entry'
                              : med.edited
                                ? 'Extracted · Edited'
                                : 'Extracted from Document'
                          }
                          tone={isManual ? 'gold' : 'neutral'}
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateMedicineField(
                              med.id,
                              'confidence',
                              needsCheck ? 'clear' : 'needs_verification',
                            )
                          }
                          className="text-[15px] font-semibold text-[#087A55] hover:underline"
                        >
                          {needsCheck ? 'Mark Verified' : 'Flag Unclear'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMedicineCard(med.id)}
                          aria-label={`Remove ${med.name || 'medicine card'}`}
                          className="p-1.5 text-[#57534E] hover:text-[#741F36] rounded-lg hover:bg-[#741F36]/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="sm:col-span-2">
                        <label htmlFor={`med-${med.id}-name`} className="block text-[15px] text-[#57534E] font-semibold mb-1">
                          Medicine Name
                        </label>
                        <input
                          id={`med-${med.id}-name`}
                          type="text"
                          value={med.name}
                          placeholder="Enter medicine name as written"
                          onChange={(e) => updateMedicineField(med.id, 'name', e.target.value)}
                          className="hc-input font-semibold"
                        />
                      </div>
                      <div>
                        <label htmlFor={`med-${med.id}-dosage`} className="block text-[15px] text-[#57534E] font-semibold mb-1">
                          Dosage as Written
                        </label>
                        <input
                          id={`med-${med.id}-dosage`}
                          type="text"
                          value={med.dosage}
                          placeholder="e.g. 500 mg"
                          onChange={(e) => updateMedicineField(med.id, 'dosage', e.target.value)}
                          className="hc-input"
                        />
                      </div>
                      <div>
                        <label htmlFor={`med-${med.id}-frequency`} className="block text-[15px] text-[#57534E] font-semibold mb-1">
                          Frequency as Written
                        </label>
                        <input
                          id={`med-${med.id}-frequency`}
                          type="text"
                          value={med.frequency}
                          placeholder="e.g. Twice daily"
                          onChange={(e) => updateMedicineField(med.id, 'frequency', e.target.value)}
                          className="hc-input"
                        />
                      </div>
                      <div>
                        <label htmlFor={`med-${med.id}-duration`} className="block text-[15px] text-[#57534E] font-semibold mb-1">
                          Duration as Written
                        </label>
                        <input
                          id={`med-${med.id}-duration`}
                          type="text"
                          value={med.duration}
                          placeholder="e.g. 5 days"
                          onChange={(e) => updateMedicineField(med.id, 'duration', e.target.value)}
                          className="hc-input"
                        />
                      </div>
                      <div>
                        <label htmlFor={`med-${med.id}-notes`} className="block text-[15px] text-[#57534E] font-semibold mb-1">
                          Special Instructions
                        </label>
                        <input
                          id={`med-${med.id}-notes`}
                          type="text"
                          value={med.specialInstructions}
                          placeholder="e.g. After meals"
                          onChange={(e) => updateMedicineField(med.id, 'specialInstructions', e.target.value)}
                          className="hc-input"
                        />
                      </div>
                    </div>

                    <div className="mt-auto pt-2">
                      {needsCheck && med.verificationReason ? (
                        <p className="text-[15px] text-[#741F36] bg-[#741F36]/8 border border-[#741F36]/30 rounded-xl px-3.5 py-2.5 font-medium leading-[1.5]">
                          {med.verificationReason}
                        </p>
                      ) : (
                        <p className="hc-supporting border-t border-[#C6A04A]/25 pt-2.5">
                          Confirm dosage and timing against your pharmacist label.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {safetyReminder && <p className="hc-supporting font-medium">{safetyReminder}</p>}
        </div>
      )}
    </div>
  );
}
