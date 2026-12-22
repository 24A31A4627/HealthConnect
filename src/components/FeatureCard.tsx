import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { AppRoute } from '../types/health';

export interface FeatureCardProps {
  num?: string;
  route?: AppRoute;
  title: string;
  description: string;
  actionLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  urgent?: boolean;
  className?: string;
}

function DashboardModuleVisual({
  route,
  icon: Icon,
  urgent,
}: {
  route?: AppRoute;
  icon: React.ComponentType<{ className?: string }>;
  urgent: boolean;
}) {
  switch (route) {
    case 'symptoms':
      return (
        <div className="h-14 w-14 rounded-full bg-[#F5EEDC] border border-[#C6A04A]/55 flex items-center justify-center shadow-2xs shrink-0">
          <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
            <path d="M15 11v9a9 9 0 0 0 18 0v-9" stroke="#087A55" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M13 11h4M31 11h4" stroke="#741F36" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M24 29v5a6 6 0 0 0 12 0v-3" stroke="#087A55" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="36" cy="28" r="3.5" fill="#C6A04A" stroke="#741F36" strokeWidth="1.8" />
          </svg>
        </div>
      );
    case 'wellness':
      return (
        <div className="h-14 w-14 rounded-full bg-[#741F36]/10 border border-[#C6A04A]/55 flex items-center justify-center shadow-2xs shrink-0">
          <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
            <path
              d="M24 12c-5 0-9 3.6-9 8.2 0 1.4.4 2.7 1 3.8-1.4 1.2-2.2 3-2.2 5 0 3.8 3.1 6.8 7 6.8 1.2 0 2.3-.3 3.2-.8.9.5 2 .8 3.2.8 3.9 0 7-3 7-6.8 0-2-.8-3.8-2.2-5 .6-1.1 1-2.4 1-3.8 0-4.6-4-8.2-9-8.2Z"
              fill="#F5EEDC"
              stroke="#741F36"
              strokeWidth="2.4"
            />
            <path d="M24 13v22" stroke="#C6A04A" strokeWidth="2" strokeLinecap="round" />
            <path
              d="M18 20c1.8 0 3 1.2 3 2.8M30 20c-1.8 0-3 1.2-3 2.8M18 28c2 0 3.2-1 3.2-2.4M30 28c-2 0-3.2-1-3.2-2.4"
              stroke="#087A55"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      );
    case 'fact-checker':
      return (
        <div className="h-14 w-14 rounded-full bg-[#087A55]/12 border border-[#C6A04A]/55 flex items-center justify-center shadow-2xs shrink-0">
          <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
            <path
              d="M24 9l12 4.8v9.8c0 7.7-5.1 13.8-12 16-6.9-2.2-12-8.3-12-16v-9.8L24 9Z"
              fill="#087A55"
              stroke="#C6A04A"
              strokeWidth="2"
            />
            <path
              d="M18.5 24.5l3.8 3.8 7.5-7.8"
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );
    case 'emergency':
      return (
        <div className="h-14 w-14 rounded-full bg-[#741F36]/12 border border-[#741F36]/35 flex items-center justify-center shadow-2xs shrink-0">
          <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
            <path
              d="M24 10v4M13.5 14.5l2.8 2.8M34.5 14.5l-2.8 2.8"
              stroke="#741F36"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M17 31v-7a7 7 0 0 1 14 0v7H17Z" fill="#741F36" stroke="#C6A04A" strokeWidth="1.8" />
            <rect x="13" y="31" width="22" height="5" rx="2" fill="#087A55" />
            <circle cx="24" cy="24" r="2.2" fill="#F5EEDC" />
          </svg>
        </div>
      );
    case 'patterns':
      return (
        <div className="h-14 w-14 rounded-full bg-[#087A55]/12 border border-[#C6A04A]/55 flex items-center justify-center shadow-2xs shrink-0">
          <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
            <rect x="13" y="27" width="4.5" height="9" rx="1.2" fill="#C6A04A" />
            <rect x="21.5" y="21" width="4.5" height="15" rx="1.2" fill="#087A55" />
            <rect x="30" y="15" width="4.5" height="21" rx="1.2" fill="#087A55" />
            <path
              d="M12 22l9-6 6 3 8-8"
              stroke="#741F36"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M31 11h4.5v4.5" stroke="#741F36" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    case 'prescriptions':
      return (
        <div className="h-14 w-14 rounded-full bg-[#F5EEDC] border border-[#C6A04A]/55 flex items-center justify-center shadow-2xs shrink-0">
          <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
            <rect x="12" y="10" width="20" height="26" rx="3" fill="#FFFFFF" stroke="#087A55" strokeWidth="2.4" />
            <path d="M17 17h10M17 22h10M17 27h6" stroke="#741F36" strokeWidth="2.2" strokeLinecap="round" />
            <path
              d="M31 24l5.5 5.5a3 3 0 0 1-4.2 4.2L26.8 28.2a3 3 0 0 1 4.2-4.2Z"
              fill="#C6A04A"
              stroke="#741F36"
              strokeWidth="1.8"
            />
          </svg>
        </div>
      );
    case 'doctor-visit':
      return (
        <div className="h-14 w-14 rounded-full bg-[#087A55]/12 border border-[#C6A04A]/55 flex items-center justify-center shadow-2xs shrink-0">
          <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
            <rect x="11" y="14" width="26" height="22" rx="3.5" fill="#FFFFFF" stroke="#087A55" strokeWidth="2.4" />
            <path d="M11 20h26" stroke="#087A55" strokeWidth="2.4" />
            <path d="M18 11v5M30 11v5" stroke="#741F36" strokeWidth="2.6" strokeLinecap="round" />
            <rect x="16.5" y="24" width="4" height="4" rx="0.8" fill="#C6A04A" />
            <rect x="22.5" y="24" width="4" height="4" rx="0.8" fill="#087A55" />
            <rect x="28.5" y="24" width="4" height="4" rx="0.8" fill="#087A55" />
            <rect x="16.5" y="30" width="4" height="4" rx="0.8" fill="#087A55" />
            <path d="M23.5 31.8l2 2 4-4" stroke="#741F36" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      );
    default:
      return (
        <span
          className={`inline-flex h-14 w-14 items-center justify-center rounded-full border border-[#C6A04A]/55 shrink-0 ${
            urgent ? 'bg-[#741F36] text-white' : 'bg-[#087A55]/10 text-[#087A55]'
          }`}
        >
          <Icon className="h-6 w-6" />
        </span>
      );
  }
}

/**
 * Single reusable healthcare module card matching the approved Landing Page visual language.
 * Guarantees uniform border-box geometry, 100% width/height stretch within its CSS Grid cell,
 * fixed typography hierarchy, and a bottom-aligned action CTA.
 */
export function FeatureCard({
  num,
  route,
  title,
  description,
  actionLabel,
  icon,
  onClick,
  urgent = false,
  className = '',
}: FeatureCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative box-border w-full h-full min-h-[296px] min-w-0 text-center rounded-2xl border bg-gradient-to-b from-white via-white to-[#FAF6EC]/85 pt-8 pb-6 px-5 flex flex-col items-center shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55] ${
        urgent
          ? 'border-[#741F36]/45 hover:border-[#741F36]'
          : 'border-[#C6A04A]/60 hover:border-[#087A55]'
      } ${className}`}
    >
      {num && (
        <span
          className={`absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full border border-[#C6A04A] px-3 py-0.5 text-[14px] font-bold font-mono-tabular shadow-xs ${
            urgent ? 'bg-[#741F36] text-white' : 'bg-[#087A55] text-white'
          }`}
        >
          {num}
        </span>
      )}

      <div className="flex flex-col items-center space-y-3 w-full">
        <DashboardModuleVisual route={route} icon={icon} urgent={urgent} />
        <h3 className="hc-title-card text-center min-h-[3.25rem] flex items-center justify-center line-clamp-2">
          {title}
        </h3>
        <p className="hc-supporting text-center min-h-[3rem] line-clamp-2">
          {description}
        </p>
      </div>

      <span className="mt-auto pt-4 w-full flex justify-center">
        <span
          className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2 text-[16px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
            urgent
              ? 'border-[#741F36]/45 text-[#741F36] group-hover:bg-[#741F36] group-hover:text-white'
              : 'border-[#C6A04A]/65 text-[#087A55] group-hover:bg-[#087A55] group-hover:text-white'
          }`}
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-4 w-4 shrink-0" />
        </span>
      </span>
    </button>
  );
}
