import React from 'react';
import { ArrowLeft, Database, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import { FIREBASE_PROJECT_ID, isFirebaseConfigured, missingFirebaseConfigFields } from '../firebase';
import type { AppRoute, UserProfile } from '../types/health';
import { ModulePageHeader, StatusBadge, UniformCard, WarningPanel } from './CommonUI';

interface AdminConsoleProps {
  user: UserProfile;
  aiConfigured: boolean;
  onNavigate: (route: AppRoute) => void;
}

/**
 * Administrator Console — strictly gated by administrator role (`user.role === 'admin'`).
 * Never exposes fabricated user/analytics counts or weakens Firestore rules.
 */
export function AdminConsole({ user, aiConfigured, onNavigate }: AdminConsoleProps) {
  const isAuthorizedAdmin = user.role === 'admin' && !user.isDemoUser;

  if (!isAuthorizedAdmin) {
    return (
      <div className="w-full space-y-6">
        <ModulePageHeader
          icon={ShieldAlert}
          tone="burgundy"
          kicker="Platform Governance · Restricted Access"
          title="Admin Console"
          description="Restricted platform governance and security configuration workspace."
        />

        <WarningPanel
          title="Administrator Authorization Required"
          action={
            <button type="button" onClick={() => onNavigate('dashboard')} className="hc-btn-primary">
              <ArrowLeft className="h-4 w-4" />
              Return to Dashboard
            </button>
          }
        >
          <div className="flex items-start gap-4">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#741F36]/12 text-[#741F36] shrink-0">
              <Lock className="h-5 w-5" />
            </span>
            <div className="space-y-1.5">
              <p className="hc-body">
                This section is restricted to authorized HealthConnect administrators. Your current session (
                <span className="font-semibold">{user.email}</span>) does not carry administrator privileges.
              </p>
              <p className="hc-supporting">
                User health records, pattern logs, and profiles remain strictly private to each authenticated account under Firestore security rules.
              </p>
            </div>
          </div>
        </WarningPanel>
      </div>
    );
  }

  const serviceRows = [
    {
      service: 'Firebase Project Binding',
      status: isFirebaseConfigured ? 'Active' : 'Incomplete',
      tone: isFirebaseConfigured ? ('emerald' as const) : ('burgundy' as const),
      detail: FIREBASE_PROJECT_ID || 'Not set',
    },
    {
      service: 'Express AI Backend Proxy',
      status: aiConfigured ? 'Configured & Ready' : 'Not Configured',
      tone: aiConfigured ? ('emerald' as const) : ('burgundy' as const),
      detail: 'Server-side Gemini routes without browser-exposed keys',
    },
    {
      service: 'Firestore Data Isolation',
      status: 'UID-Scoped',
      tone: 'emerald' as const,
      detail: 'Strict user ownership rules enforced per authenticated UID',
    },
  ];

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={ShieldCheck}
        kicker="Platform Governance · Active Session"
        title="Admin Console"
        description="Verified runtime service configuration and access-policy status for authorized administrators."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-6">
        <UniformCard as="section" tone="cream" className="min-h-[168px] justify-between space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="hc-title-subsection flex items-center gap-2">
              <Database className="h-5 w-5 text-[#087A55] shrink-0" />
              Firebase Configuration Status
            </h2>
            <StatusBadge
              label={isFirebaseConfigured ? 'Active' : 'Incomplete'}
              tone={isFirebaseConfigured ? 'emerald' : 'burgundy'}
            />
          </div>
          <p className="hc-body">
            Project ID: <span className="font-mono-tabular font-semibold">{FIREBASE_PROJECT_ID || 'Not set'}</span>
          </p>
          <p className="hc-supporting">
            {isFirebaseConfigured
              ? 'Firebase Web App configuration is complete and active.'
              : `Missing required Web App config fields: ${missingFirebaseConfigFields.join(', ')}.`}
          </p>
        </UniformCard>

        <UniformCard as="section" tone="cream" className="min-h-[168px] justify-between space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="hc-title-subsection">Server AI Service Status</h2>
            <StatusBadge
              label={aiConfigured ? 'Configured' : 'Offline'}
              tone={aiConfigured ? 'emerald' : 'burgundy'}
            />
          </div>
          <p className="hc-body">
            Gemini Integration:{' '}
            <span className={`font-semibold ${aiConfigured ? 'text-[#087A55]' : 'text-[#741F36]'}`}>
              {aiConfigured ? 'Configured & Ready' : 'Not Configured'}
            </span>
          </p>
          <p className="hc-supporting">
            All AI endpoints execute server-side on Express without exposing credentials to the browser.
          </p>
        </UniformCard>
      </div>

      <section className="hc-surface overflow-hidden">
        <div className="px-6 py-4 border-b border-[#C6A04A]/30 bg-[#FAF6EC]/65">
          <h2 className="hc-title-card">Runtime &amp; Access Policy Overview</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[16px]">
            <thead className="bg-[#FAF6EC] text-[#57534E] text-[15px] border-b border-[#C6A04A]/25">
              <tr>
                <th className="px-6 py-3.5 font-semibold">Subsystem</th>
                <th className="px-6 py-3.5 font-semibold">Status</th>
                <th className="px-6 py-3.5 font-semibold">Verified Configuration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#C6A04A]/20">
              {serviceRows.map((row) => (
                <tr key={row.service} className="hover:bg-[#FAF6EC]/45">
                  <td className="px-6 py-4 font-semibold text-[#1F2421] whitespace-nowrap">{row.service}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <StatusBadge label={row.status} tone={row.tone} />
                  </td>
                  <td className="px-6 py-4 hc-supporting">{row.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
