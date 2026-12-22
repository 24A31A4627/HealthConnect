import React from 'react';
import { ArrowLeft, Database, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import type { AppRoute } from '../types/health';
import { BrandLogo, ModulePageHeader, UniformCard, WarningPanel } from './CommonUI';

export function PrivacyPage({
  isAuthenticated,
  backRoute,
  onNavigate,
}: {
  isAuthenticated: boolean;
  backRoute?: AppRoute;
  onNavigate: (route: AppRoute) => void;
}) {
  const destination: AppRoute = backRoute || (isAuthenticated ? 'settings' : 'landing');
  const backLabel =
    destination === 'settings'
      ? 'Back to Settings'
      : destination === 'signup'
        ? 'Back to Sign Up'
        : destination === 'login'
          ? 'Back to Sign In'
          : 'Back to Home';

  const content = (
    <div className={`space-y-6 ${isAuthenticated ? 'w-full' : 'mx-auto max-w-5xl px-4 sm:px-6 py-10'}`}>
      <ModulePageHeader
        icon={ShieldCheck}
        kicker="Healthcare Privacy & Safety Charter"
        title="Privacy Policy & Responsible Data Handling"
        description="Applies to the HealthConnect workspace, Cloud Firestore sync, and server-side AI endpoints."
        actions={
          isAuthenticated && (
            <button
              type="button"
              onClick={() => onNavigate(destination)}
              className="hc-btn-secondary"
            >
              <ArrowLeft className="h-4 w-4 text-[#087A55]" />
              {backLabel}
            </button>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-6">
        {[
          {
            icon: Database,
            title: '1. Cloud Firestore vs. Local Demo Storage',
            body: 'Authenticated user records are stored under user-scoped Firestore ownership rules. Demo Account records remain isolated in this browser and are never written to authenticated user data.',
          },
          {
            icon: Lock,
            title: '2. Server-Side AI Processing',
            body: 'All AI requests run through the Express backend using server-side credentials. API keys are never exposed in browser code.',
          },
          {
            icon: ShieldCheck,
            title: '3. Minimal Data & Consent First',
            body: 'You control health data storage consent. Location access for nearby hospital lookup is requested only when you explicitly share your location.',
          },
          {
            icon: Trash2,
            title: '4. Your Access & Deletion Controls',
            body: 'Review every saved record in My Health Records, export your archive as JSON, pause storage consent, or permanently delete your records anytime.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <UniformCard as="section" key={card.title} className="min-h-[196px] space-y-3">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#087A55]/10 text-[#087A55] border border-[#C6A04A]/45 shrink-0">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="hc-title-subsection">{card.title}</h2>
              <p className="hc-supporting">{card.body}</p>
            </UniformCard>
          );
        })}
      </div>

      <WarningPanel title="Clinical Safety Commitment">
        <p className="hc-body text-[#1F2421]">
          HealthConnect is an educational and organizational healthcare companion. It does not provide medical diagnoses, prescribe or adjust medications, or replace qualified physicians. For emergencies, call 112 (India), 911 (US/Canada), or local dispatch immediately.
        </p>
      </WarningPanel>
    </div>
  );

  if (isAuthenticated) {
    return content;
  }

  return (
    <div className="min-h-screen bg-[#F5EEDC] text-[#1F2421]">
      <header className="sticky top-0 z-30 border-b border-[#C6A04A]/45 bg-[#F5EEDC]/95 backdrop-blur-sm px-4 sm:px-8 h-20 flex items-center justify-between">
        <BrandLogo size="sm" onClick={() => onNavigate('landing')} />
        <button
          type="button"
          onClick={() => onNavigate(destination)}
          className="hc-btn-secondary"
        >
          <ArrowLeft className="h-4 w-4 text-[#087A55]" />
          {backLabel}
        </button>
      </header>
      <main className="hc-page-enter">{content}</main>
    </div>
  );
}
