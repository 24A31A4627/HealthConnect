import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  Copy,
  FolderHeart,
  HelpCircle,
  RotateCcw,
  SearchCheck,
  XCircle,
} from 'lucide-react';
import type { AppRoute, FactCheckResult, UserProfile } from '../../types/health';
import { analyzeHealthClaim } from '../../utils/api';
import {
  AiErrorAlert,
  MedicalDisclaimerBanner,
  ModulePageHeader,
  SkeletonBlock,
  StatusBadge,
  UniformCard,
  scrollElementIntoView,
} from '../CommonUI';

const SAMPLE_CLAIMS = [
  'Drinking warm lemon water every morning cures type 2 diabetes within two weeks.',
  'Adults generally benefit from 7 to 9 hours of sleep per night for cardiovascular and cognitive health.',
  'Taking megadoses of vitamin C completely prevents catching any viral cold.',
];

interface HealthFactCheckerProps {
  user: UserProfile;
  onSaveRecord: (title: string, subtitle: string, payload: unknown) => Promise<boolean>;
  onNavigate?: (route: AppRoute) => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

function buildOfflineFactCheckFallback(submittedClaim: string): FactCheckResult {
  return {
    extractedClaim: submittedClaim.trim(),
    verdict: 'Uncertain',
    confidenceNote: 'Automated verification unavailable',
    plainLanguageReasoning:
      'The AI verification service could not be reached, so no verdict was guessed. Your submitted claim is preserved below.',
    supportedPoints: [],
    unsupportedOrMissing: [
      'AI evaluation could not run due to a temporary server interruption.',
      'Cross-check with WHO, CDC, ICMR, NIH, or your physician.',
    ],
    verificationNotice:
      'HealthConnect never invents verdicts or citations when verification is offline.',
    guidance:
      'Do not change prescribed treatments or diet based on unverified claims without consulting a clinician.',
  };
}

export function HealthFactChecker({ user, onSaveRecord, onNavigate, onShowToast }: HealthFactCheckerProps) {
  const resultRef = useRef<HTMLDivElement | null>(null);
  const [claim, setClaim] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<FactCheckResult | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const runCheck = async () => {
    setValidationError(null);
    setApiError(null);
    if (claim.trim().length < 10) {
      setValidationError('Please enter a health claim of at least 10 characters.');
      return;
    }

    setLoading(true);
    setSaved(false);
    try {
      const res = await analyzeHealthClaim(claim);
      setResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze claim.';
      setApiError(msg);
      setResult(buildOfflineFactCheckFallback(claim));
    } finally {
      setLoading(false);
      window.setTimeout(() => scrollElementIntoView(resultRef.current), 60);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runCheck();
  };

  const handleReset = () => {
    setClaim('');
    setValidationError(null);
    setResult(null);
    setApiError(null);
    setSaved(false);
  };

  const handleCopy = async () => {
    if (!result) return;
    const text = [
      `HealthConnect Claim Check — Verdict: ${result.verdict}`,
      `Claim: "${result.extractedClaim}"`,
      '',
      `Reasoning: ${result.plainLanguageReasoning}`,
      '',
      `Notice: ${result.verificationNotice}`,
      `Guidance: ${result.guidance}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      onShowToast('success', 'Copied fact-check summary', 'Evaluation copied to clipboard.');
    } catch {
      onShowToast('error', 'Clipboard unavailable', 'Please copy the summary manually.');
    }
  };

  const handleSave = async () => {
    if (!result || saving || saved) return;
    setSaving(true);
    const ok = await onSaveRecord(
      `Fact Check: ${result.verdict}`,
      result.extractedClaim,
      { claim, result },
    );
    setSaving(false);
    if (ok) {
      setSaved(true);
      onShowToast(
        'success',
        'Saved to My Health Records',
        user.authProvider === 'firebase'
          ? 'Claim evaluation synced to Cloud Firestore.'
          : 'Claim evaluation saved locally in this browser.',
      );
    }
  };

  const getVerdictStyle = (verdict: FactCheckResult['verdict']) => {
    switch (verdict) {
      case 'Supported':
        return {
          wrap: 'border-[#087A55]/45 bg-[#087A55]/10',
          tone: 'emerald' as const,
          icon: CheckCircle2,
          iconColor: 'text-[#087A55]',
        };
      case 'Misleading':
        return {
          wrap: 'border-[#C6A04A] bg-[#FAF6EC]',
          tone: 'gold' as const,
          icon: AlertTriangle,
          iconColor: 'text-[#8C6D23]',
        };
      case 'False':
        return {
          wrap: 'border-[#741F36]/45 bg-[#741F36]/10',
          tone: 'burgundy' as const,
          icon: XCircle,
          iconColor: 'text-[#741F36]',
        };
      default:
        return {
          wrap: 'border-[#C6A04A]/55 bg-[#FAF6EC]',
          tone: 'neutral' as const,
          icon: HelpCircle,
          iconColor: 'text-[#57534E]',
        };
    }
  };

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={SearchCheck}
        kicker="Evidence Review · Claim Verification"
        title="Health Fact Checker"
        description="Evaluate health claims, forwards, or headlines with clear medical reasoning."
      />

      <MedicalDisclaimerBanner text="Source transparency: HealthConnect never fabricates study links or citations and clearly states when evidence is missing or verification is offline." />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="xl:col-span-8 rounded-2xl border border-[#C6A04A]/55 bg-white p-6 sm:p-8 space-y-5 shadow-xs">
          {validationError && (
            <div role="alert" className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[16px] font-semibold text-[#741F36]">
              {validationError}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="claim-input" className="block text-[16px] font-semibold text-[#1F2421]">
                Health Claim or Headline
              </label>
              <span className="font-mono-tabular text-[15px] text-[#57534E]">
                {claim.trim().length} chars
              </span>
            </div>
            <textarea
              id="claim-input"
              rows={4}
              value={claim}
              onChange={(e) => setClaim(e.target.value)}
              placeholder="Paste a health claim, forwarded message, supplement promise, or headline..."
              className="hc-input"
            />
          </div>

          <div className="space-y-2.5">
            <p className="text-[15px] font-semibold text-[#57534E]">Example claims</p>
            <div className="grid grid-cols-1 md:grid-cols-3 auto-rows-fr gap-3">
              {SAMPLE_CLAIMS.map((sample, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setClaim(sample)}
                  className="box-border w-full h-full min-w-0 min-h-[144px] text-left rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-4 flex flex-col justify-between gap-3 text-[15px] leading-[1.55] text-[#1F2421] hover:border-[#087A55] hover:bg-[#F5EEDC] transition-colors"
                >
                  <span>{sample}</span>
                  <span className="mt-auto text-[16px] font-semibold text-[#087A55]">
                    Use Claim &rarr;
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#C6A04A]/25">
            {(claim || result) && (
              <button type="button" onClick={handleReset} className="hc-btn-secondary">
                <RotateCcw className="h-4 w-4" />
                Clear
              </button>
            )}
            <button type="submit" disabled={loading} className="hc-btn-primary">
              {loading ? 'Analyzing Claim...' : 'Analyze Claim'}
            </button>
          </div>
        </form>

        <aside className="xl:col-span-4 space-y-5">
          <UniformCard className="space-y-3.5">
            <h2 className="hc-title-subsection">Verification Scale</h2>
            <ul className="space-y-2.5 hc-supporting">
              <li>
                <strong className="text-[#087A55]">Supported:</strong> Consistent with clinical consensus.
              </li>
              <li>
                <strong className="text-[#8C6D23]">Misleading:</strong> Partial truth mixed with missing context.
              </li>
              <li>
                <strong className="text-[#741F36]">False:</strong> Contradicts medical evidence.
              </li>
              <li>
                <strong className="text-[#1F2421]">Uncertain:</strong> Insufficient evidence or offline.
              </li>
            </ul>
          </UniformCard>

          <UniformCard tone="cream" className="space-y-2">
            <h2 className="hc-title-card">Trusted Authorities</h2>
            <p className="hc-supporting">
              Cross-check treatment decisions against WHO, CDC, ICMR, NIH, or your licensed physician.
            </p>
          </UniformCard>
        </aside>
      </div>

      {loading && <SkeletonBlock lines={5} />}
      {apiError && !loading && <AiErrorAlert error={apiError} onRetry={() => void runCheck()} />}

      {result && !loading && (
        <div ref={resultRef} className="space-y-5 scroll-mt-24 hc-page-enter">
          {(() => {
            const style = getVerdictStyle(result.verdict);
            const Icon = style.icon;
            return (
              <div className={`rounded-2xl border p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs ${style.wrap}`}>
                <div className="flex items-start gap-3.5">
                  <Icon className={`h-6 w-6 shrink-0 mt-0.5 ${style.iconColor}`} />
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <StatusBadge label={`Verdict: ${result.verdict}`} tone={style.tone} />
                      <StatusBadge label={result.confidenceNote} tone="neutral" />
                    </div>
                    <p className="hc-body font-semibold">
                      Claim: &ldquo;{result.extractedClaim}&rdquo;
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button type="button" onClick={() => void handleCopy()} className="hc-btn-secondary">
                    <Copy className="h-4 w-4 text-[#087A55]" />
                    Copy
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
                    className="hc-btn-secondary"
                  >
                    <BookmarkCheck className="h-4 w-4 text-[#087A55]" />
                    {saved ? 'Saved' : saving ? 'Saving...' : 'Save Fact Check'}
                  </button>
                </div>
              </div>
            );
          })()}

          <div className="rounded-2xl border border-[#C6A04A]/50 bg-white p-6 space-y-2 shadow-xs">
            <h3 className="hc-title-subsection">Evidence Explanation</h3>
            <p className="hc-body">{result.plainLanguageReasoning}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-5">
            <UniformCard className="min-h-[180px] space-y-3">
              <h4 className="hc-title-subsection text-[#087A55]">Supporting Evidence</h4>
              {(result.supportedPoints ?? []).length === 0 ? (
                <p className="hc-supporting">No verified supporting points listed.</p>
              ) : (
                <ul className="space-y-2 hc-body">
                  {result.supportedPoints.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#087A55] shrink-0 mt-1" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              )}
            </UniformCard>

            <UniformCard className="min-h-[180px] space-y-3">
              <h4 className="hc-title-subsection text-[#741F36]">Missing or Unsupported Context</h4>
              {(result.unsupportedOrMissing ?? []).length === 0 ? (
                <p className="hc-supporting">No major unsupported leaps detected.</p>
              ) : (
                <ul className="space-y-2 hc-body">
                  {result.unsupportedOrMissing.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-[#741F36] shrink-0 mt-1" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              )}
            </UniformCard>
          </div>

          <div className="rounded-2xl border border-[#C6A04A]/50 bg-[#FAF6EC] p-6 space-y-2">
            <h4 className="hc-title-card">Verification &amp; Source Notice</h4>
            <p className="hc-supporting">{result.verificationNotice}</p>
            <p className="hc-body font-semibold text-[#087A55] pt-1">{result.guidance}</p>
          </div>
        </div>
      )}
    </div>
  );
}
