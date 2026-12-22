import React from 'react';
import { AlertTriangle, CheckCircle2, FolderHeart, Info, RefreshCw, X } from 'lucide-react';
import type { ToastMessage } from '../types/health';

export function BrandLogo({
  onClick,
  light = false,
  size = 'lg',
  showTagline = false,
}: {
  onClick?: () => void;
  light?: boolean;
  size?: 'sm' | 'lg';
  showTagline?: boolean;
}) {
  const isLarge = size === 'lg';
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A04A] rounded-xl py-1"
    >
      <span
        className={`flex items-center justify-center rounded-xl bg-[#087A55] border-2 border-[#C6A04A] shadow-sm shrink-0 ${
          isLarge ? 'h-12 w-12' : 'h-11 w-11'
        }`}
      >
        <svg
          viewBox="0 0 32 32"
          className={isLarge ? 'h-7 w-7' : 'h-6.5 w-6.5'}
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M16 26.5s-9.5-5.8-9.5-12.3A5.6 5.6 0 0 1 16 10.6a5.6 5.6 0 0 1 9.5 3.6c0 6.5-9.5 12.3-9.5 12.3Z"
            fill="#FFFFFF"
          />
          <path
            d="M4.5 16.5h5.2l2.1-4.3 3.1 8.4 2.5-5.6 1.7 1.5h8.4"
            stroke="#741F36"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-tight">
        <span
          className={`font-display font-bold tracking-tight whitespace-nowrap ${
            isLarge ? 'text-[22px] sm:text-[24px]' : 'text-[22px] sm:text-[23px]'
          } ${light ? 'text-[#F5EEDC]' : 'text-[#1F2421]'}`}
        >
          Health<span className={light ? 'text-[#C6A04A]' : 'text-[#087A55]'}>Connect</span>
        </span>
        {showTagline && (
          <span
            className={`text-[13px] font-medium tracking-wide ${
              light ? 'text-[#F5EEDC]/85' : 'text-[#57534E]'
            }`}
          >
            Your Health. Your Data. Your Future.
          </span>
        )}
      </span>
    </button>
  );
}

export function UserAvatar({
  name,
  photoUrl,
  isDemoUser = false,
  size = 'md',
}: {
  name: string;
  photoUrl?: string;
  isDemoUser?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'HC';

  const dimClass =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg text-[13px]'
      : size === 'lg'
        ? 'h-16 w-16 rounded-2xl text-[20px]'
        : 'h-10 w-10 rounded-xl text-[14px]';

  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${dimClass} object-cover border border-[#C6A04A]/60 bg-[#087A55] shrink-0`}
      />
    );
  }

  if (isDemoUser) {
    return (
      <img
        src="/src/assets/images/avatar_patient_demo_1796909004988.jpg"
        alt={name}
        referrerPolicy="no-referrer"
        className={`${dimClass} object-cover border border-[#C6A04A]/60 bg-[#087A55] shrink-0`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${dimClass} inline-flex items-center justify-center bg-[#087A55] text-white font-display font-bold border border-[#C6A04A]/70 shrink-0`}
    >
      {initials}
    </span>
  );
}

export function ModulePageHeader({
  icon: Icon,
  kicker,
  title,
  description,
  tone = 'emerald',
  actions,
}: {
  icon: React.ComponentType<{ className?: string }>;
  kicker: string;
  title: string;
  description: string;
  tone?: 'emerald' | 'burgundy';
  actions?: React.ReactNode;
}) {
  const isBurgundy = tone === 'burgundy';
  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#C6A04A]/60 bg-gradient-to-br from-[#FAF6EC] via-white to-[#F5EEDC]/65 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-xs">
      <svg
        viewBox="0 0 420 56"
        className="pointer-events-none hidden lg:block absolute right-6 bottom-0 w-72 h-11 opacity-25"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M0 38 C90 12 180 50 280 24 C340 10 380 14 420 26"
          stroke={isBurgundy ? '#741F36' : '#087A55'}
          strokeWidth="1.8"
        />
        <path
          d="M220 30h44l10-16 14 30 12-22 8 8h112"
          stroke="#C6A04A"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="relative z-10 flex items-start gap-4 min-w-0">
        <span
          className={`inline-flex h-12 w-12 items-center justify-center rounded-xl border shrink-0 shadow-2xs ${
            isBurgundy
              ? 'border-[#741F36]/30 bg-[#741F36]/10 text-[#741F36]'
              : 'border-[#C6A04A]/55 bg-[#087A55]/10 text-[#087A55]'
          }`}
        >
          <Icon className="h-6 w-6" />
        </span>
        <div className="space-y-1.5 min-w-0">
          <p
            className={`text-[15px] font-semibold leading-snug ${
              isBurgundy ? 'text-[#741F36]' : 'text-[#087A55]'
            }`}
          >
            {kicker}
          </p>
          <h1 className="hc-title-page">{title}</h1>
          <p className="hc-body text-[#57534E] max-w-2xl">{description}</p>
        </div>
      </div>

      {actions && (
        <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      )}
    </section>
  );
}

export function SectionHeading({
  id,
  title,
  accent,
  subtitle,
  actions,
}: {
  id?: string;
  title: string;
  accent?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div id={id} className="scroll-mt-24 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div className="space-y-0.5 min-w-0">
        <h2 className="hc-title-section">
          {title}
          {accent && <span className="text-[#087A55]"> {accent}</span>}
        </h2>
        {subtitle && <p className="hc-supporting">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>}
    </div>
  );
}

export function StatusBadge({
  label,
  tone = 'emerald',
  icon: Icon,
}: {
  label: string;
  tone?: 'emerald' | 'gold' | 'burgundy' | 'neutral';
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const classes =
    tone === 'burgundy'
      ? 'bg-[#741F36] text-white border-[#741F36]'
      : tone === 'gold'
        ? 'bg-[#F5EEDC] text-[#1F2421] border-[#C6A04A]'
        : tone === 'neutral'
          ? 'bg-white text-[#57534E] border-[#C6A04A]/45'
          : 'bg-[#087A55] text-white border-[#087A55]';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[14px] font-semibold whitespace-nowrap ${classes}`}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0" />}
      {label}
    </span>
  );
}

export function SummaryMetricCard({
  label,
  value,
  note,
  icon: Icon,
  tone = 'emerald',
}: {
  label: string;
  value: string | number;
  note: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'emerald' | 'burgundy' | 'neutral';
}) {
  const iconStyle =
    tone === 'burgundy'
      ? 'bg-[#741F36]/10 text-[#741F36]'
      : 'bg-[#087A55]/12 text-[#087A55]';
  const valueStyle =
    tone === 'burgundy'
      ? 'text-[#741F36]'
      : tone === 'neutral'
        ? 'text-[#1F2421]'
        : 'text-[#087A55]';

  return (
    <div className="box-border w-full h-full min-h-[126px] rounded-2xl border border-[#C6A04A]/55 bg-gradient-to-b from-[#FAF6EC] to-[#F5EEDC]/75 p-4 sm:p-5 flex flex-col justify-between shadow-xs">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold text-[#57534E] leading-snug">{label}</p>
        <span
          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#C6A04A]/40 shrink-0 ${iconStyle}`}
        >
          <Icon className="h-5 w-5" />
        </span>
      </div>
      <p className={`mt-1.5 hc-metric ${valueStyle}`}>{value}</p>
      <p className="mt-auto pt-1.5 hc-supporting">{note}</p>
    </div>
  );
}

export function ModuleResultHeader({
  moduleName,
  analysisDate,
  statusLabel,
  statusTone = 'emerald',
  summary,
  actions,
  onViewHistory,
}: {
  moduleName: string;
  analysisDate: string;
  statusLabel?: string;
  statusTone?: 'emerald' | 'gold' | 'burgundy' | 'neutral';
  summary: string;
  actions?: React.ReactNode;
  onViewHistory?: () => void;
}) {
  const toneClasses =
    statusTone === 'burgundy'
      ? 'border-[#741F36]/45 bg-[#741F36]/8'
      : statusTone === 'gold'
        ? 'border-[#C6A04A] bg-[#FAF6EC]'
        : statusTone === 'neutral'
          ? 'border-[#C6A04A]/50 bg-white'
          : 'border-[#087A55]/40 bg-[#087A55]/8';

  return (
    <section className={`rounded-2xl border p-6 space-y-4 shadow-xs ${toneClasses}`}>
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px] text-[#57534E]">
            <span className="font-semibold text-[#087A55]">{moduleName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{analysisDate}</span>
            {statusLabel && <StatusBadge label={statusLabel} tone={statusTone} />}
          </div>
          <p className="hc-body font-medium">{summary}</p>
        </div>

        {(actions || onViewHistory) && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {actions}
            {onViewHistory && (
              <button
                type="button"
                onClick={onViewHistory}
                className="hc-btn-secondary"
              >
                <FolderHeart className="h-4 w-4 text-[#087A55]" />
                View History
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export function WarningPanel({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#741F36]/40 bg-[#741F36]/8 p-5 sm:p-6 space-y-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="hc-title-subsection text-[#741F36] flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-[#741F36] shrink-0" />
          <span>{title}</span>
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmptyStatePanel({
  icon: Icon,
  title,
  description,
  actions,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#C6A04A]/65 bg-gradient-to-b from-white to-[#FAF6EC] p-8 sm:p-10 text-center space-y-3">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#087A55]/10 text-[#087A55] border border-[#C6A04A]/45 mx-auto">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="hc-title-subsection">{title}</h3>
      <p className="hc-supporting max-w-md mx-auto">{description}</p>
      {actions && <div className="pt-2 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-[#087A55] shrink-0 mt-0.5" />
          ) : t.type === 'error' ? (
            <AlertTriangle className="h-5 w-5 text-[#741F36] shrink-0 mt-0.5" />
          ) : (
            <Info className="h-5 w-5 text-[#C6A04A] shrink-0 mt-0.5" />
          );
        return (
          <div
            key={t.id}
            className="flex items-start gap-3 rounded-xl border border-[#C6A04A]/60 bg-white px-4 py-3.5 shadow-lg text-[#1F2421]"
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold leading-snug">{t.title}</p>
              {t.message && <p className="text-[15px] text-[#57534E] mt-0.5 leading-[1.5]">{t.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-[#57534E] hover:text-[#1F2421] p-1 rounded-md transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function SkeletonBlock({ lines = 4 }: { lines?: number }) {
  return (
    <div className="rounded-2xl border border-[#C6A04A]/45 bg-white p-6 space-y-4 animate-pulse shadow-xs" aria-busy="true">
      <div className="flex items-center justify-between gap-4">
        <div className="h-5 w-1/3 rounded-md bg-[#F5EEDC]" />
        <div className="h-4 w-24 rounded-md bg-[#F5EEDC]/80" />
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className={`h-3.5 rounded-md bg-[#F5EEDC]/75 ${idx === lines - 1 ? 'w-3/4' : 'w-full'}`}
          />
        ))}
      </div>
    </div>
  );
}

export function AiErrorAlert({
  error,
  onRetry,
}: {
  error: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-[#741F36]/40 bg-[#741F36]/8 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-[#741F36] shrink-0 mt-0.5" />
        <div>
          <p className="text-[17px] font-semibold text-[#741F36]">Unable to complete AI request</p>
          <p className="text-[16px] text-[#1F2421] mt-1 leading-[1.55]">{error}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#741F36] bg-white px-4 py-2.5 text-[16px] font-semibold text-[#741F36] hover:bg-[#F5EEDC] transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      )}
    </div>
  );
}

export function MedicalDisclaimerBanner({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-[#C6A04A]/50 bg-[#FAF6EC] px-5 py-4 text-[15px] text-[#57534E] flex items-start gap-3 leading-[1.55] shadow-2xs">
      <Info className="h-5 w-5 text-[#741F36] shrink-0 mt-0.5" />
      <span>{text}</span>
    </div>
  );
}

export function UniformCard({
  children,
  className = '',
  tone = 'white',
  padding = 'lg',
  as: Component = 'div',
}: {
  children: React.ReactNode;
  className?: string;
  tone?: 'white' | 'cream';
  padding?: 'md' | 'lg';
  as?: 'div' | 'section';
}) {
  const surface =
    tone === 'cream'
      ? 'border-[#C6A04A]/55 bg-gradient-to-b from-[#FAF6EC] to-[#F5EEDC]/75'
      : 'border-[#C6A04A]/50 bg-white';
  const padClass = padding === 'md' ? 'p-5' : 'p-6';
  return (
    <Component
      className={`box-border w-full h-full min-w-0 rounded-2xl border ${padClass} flex flex-col shadow-xs ${surface} ${className}`}
    >
      {children}
    </Component>
  );
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function scrollToTop(smooth = true): void {
  if (typeof window === 'undefined') return;
  const behavior: ScrollBehavior = smooth && !prefersReducedMotion() ? 'smooth' : 'auto';
  window.scrollTo({ top: 0, behavior });
}

export function scrollElementIntoView(el: HTMLElement | null): void {
  if (!el) return;
  const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
  el.scrollIntoView({ behavior, block: 'start' });
}
