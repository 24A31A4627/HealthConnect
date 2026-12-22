import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Eye,
  EyeOff,
  Info,
  Link2,
  LogOut,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { FIREBASE_PROJECT_ID, isFirebaseConfigured } from '../firebase';
import {
  getCurrentFirebaseProviderIds,
  linkGoogleToCurrentUser,
  linkPasswordToCurrentUser,
} from '../utils/firestoreService';
import type {
  AppRoute,
  DailyHealthEntry,
  EmergencyRegion,
  HealthRecord,
  RetentionPolicy,
  UserProfile,
  WorkspacePreferences,
} from '../types/health';
import {
  ModulePageHeader,
  StatusBadge,
  UniformCard,
  UserAvatar,
  WarningPanel,
} from './CommonUI';

export function ProfilePage({
  user,
  onUpdateProfile,
  onLogout,
  onShowToast,
}: {
  user: UserProfile;
  onUpdateProfile: (next: UserProfile) => Promise<boolean>;
  onLogout: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}) {
  const [name, setName] = useState(user.name);
  const [age, setAge] = useState(user.age ? String(user.age) : '');
  const [gender, setGender] = useState(user.gender || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [emergencyRegion, setEmergencyRegion] = useState<EmergencyRegion>(user.emergencyRegion || 'IN');
  const [emergencyContactName, setEmergencyContactName] = useState(user.emergencyContactName || '');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(user.emergencyContactPhone || '');
  const [saving, setSaving] = useState(false);

  const [linkedProviders, setLinkedProviders] = useState<string[]>(() =>
    user.authProvider === 'firebase' ? getCurrentFirebaseProviderIds() : user.authProviders || [],
  );
  const [linkGoogleBusy, setLinkGoogleBusy] = useState(false);
  const [showAddPasswordForm, setShowAddPasswordForm] = useState(false);
  const [newLinkPassword, setNewLinkPassword] = useState('');
  const [newLinkConfirm, setNewLinkConfirm] = useState('');
  const [showNewLinkPw, setShowNewLinkPw] = useState(false);
  const [linkPwBusy, setLinkPwBusy] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name);
    setAge(user.age ? String(user.age) : '');
    setGender(user.gender || '');
    setPhone(user.phone || '');
    setEmergencyRegion(user.emergencyRegion || 'IN');
    setEmergencyContactName(user.emergencyContactName || '');
    setEmergencyContactPhone(user.emergencyContactPhone || '');
    const liveIds = user.authProvider === 'firebase' ? getCurrentFirebaseProviderIds() : [];
    setLinkedProviders(Array.from(new Set([...(user.authProviders || []), ...liveIds])));
  }, [user]);

  const hasGoogleLinked = linkedProviders.includes('google.com');
  const hasPasswordLinked = linkedProviders.includes('password');

  const handleLinkGoogle = async () => {
    setLinkError(null);
    setLinkGoogleBusy(true);
    try {
      const { user: updated, alreadyLinked } = await linkGoogleToCurrentUser();
      const nextIds = getCurrentFirebaseProviderIds();
      const mergedIds = Array.from(new Set([...(updated.authProviders || []), ...nextIds]));
      setLinkedProviders(mergedIds);
      await onUpdateProfile({ ...updated, authProviders: mergedIds });
      onShowToast(
        alreadyLinked ? 'info' : 'success',
        alreadyLinked ? 'Google already linked' : 'Google account linked successfully.',
        'You can now sign in with either Google or Email & Password.',
      );
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Account linking failed. Please try again.');
    } finally {
      setLinkGoogleBusy(false);
    }
  };

  const handleLinkPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError(null);
    if (newLinkPassword.length < 8) {
      setLinkError('Password must be at least 8 characters long.');
      return;
    }
    if (newLinkPassword !== newLinkConfirm) {
      setLinkError('Password confirmation does not match.');
      return;
    }
    setLinkPwBusy(true);
    try {
      const parsedAge = age.trim() ? Number(age) : undefined;
      const { user: updated, alreadyLinked } = await linkPasswordToCurrentUser({
        password: newLinkPassword,
        extras: {
          name: name.trim() || undefined,
          gender: gender || undefined,
          age: parsedAge !== undefined && Number.isFinite(parsedAge) ? parsedAge : undefined,
          phone: phone.trim() || undefined,
        },
      });
      const nextIds = getCurrentFirebaseProviderIds();
      const mergedIds = Array.from(new Set([...(updated.authProviders || []), ...nextIds]));
      setLinkedProviders(mergedIds);
      await onUpdateProfile({ ...updated, authProviders: mergedIds });
      setNewLinkPassword('');
      setNewLinkConfirm('');
      setShowAddPasswordForm(false);
      onShowToast(
        alreadyLinked ? 'info' : 'success',
        alreadyLinked ? 'Email & Password already linked' : 'Email and password linked successfully.',
        'You can now sign in with either Google or Email & Password.',
      );
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Account linking failed. Please try again.');
    } finally {
      setLinkPwBusy(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      onShowToast('error', 'Invalid name', 'Please enter at least 2 characters.');
      return;
    }
    const parsedAge = age.trim() ? Number(age) : undefined;
    if (parsedAge !== undefined && (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120)) {
      onShowToast('error', 'Invalid age', 'Please enter an age between 0 and 120.');
      return;
    }

    const cleanedPersonalPhone = phone.trim();
    if (cleanedPersonalPhone) {
      const digitCount = cleanedPersonalPhone.replace(/\D/g, '').length;
      if (!/^[+\d\s()-]+$/.test(cleanedPersonalPhone) || digitCount < 7) {
        onShowToast('error', 'Invalid phone number', 'Enter a valid personal phone number with at least 7 digits.');
        return;
      }
    }

    const cleanedPhone = emergencyContactPhone.trim();
    if (cleanedPhone) {
      const digitCount = cleanedPhone.replace(/\D/g, '').length;
      if (!/^[+\d\s()-]+$/.test(cleanedPhone) || digitCount < 7) {
        onShowToast('error', 'Invalid phone number', 'Enter a valid phone number with at least 7 digits.');
        return;
      }
    }

    setSaving(true);
    try {
      const ok = await onUpdateProfile({
        ...user,
        name: name.trim(),
        age: parsedAge,
        gender,
        phone: cleanedPersonalPhone,
        authProviders: linkedProviders,
        emergencyRegion,
        emergencyContactName: emergencyContactName.trim(),
        emergencyContactPhone: cleanedPhone,
      });
      if (ok) {
        onShowToast(
          'success',
          'Profile updated',
          user.authProvider === 'firebase'
            ? 'Saved to Cloud Firestore.'
            : 'Saved in local browser storage.',
        );
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={UserIcon}
        kicker="Personal Identity · Emergency Contact"
        title="My Profile"
        description="Manage your personal health details and emergency preferences."
        actions={
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-[#741F36]/40 bg-white px-4 py-2.5 text-[16px] font-semibold text-[#741F36] hover:bg-[#741F36]/8 transition-colors shrink-0"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <aside className="xl:col-span-4 space-y-5">
          <UniformCard tone="cream" className="space-y-5">
            <div className="flex items-center gap-4">
              <UserAvatar name={user.name} photoUrl={user.photoUrl} isDemoUser={user.isDemoUser} size="lg" />
              <div className="min-w-0 space-y-1">
                <h2 className="hc-title-subsection truncate">{user.name}</h2>
                <p className="hc-supporting truncate">{user.email}</p>
                <StatusBadge
                  label={
                    user.authProvider === 'firebase'
                      ? 'Cloud Firestore Sync'
                      : user.isDemoUser
                        ? 'Demo Workspace'
                        : 'Local Browser Mode'
                  }
                  tone={user.authProvider === 'firebase' ? 'emerald' : 'gold'}
                />
              </div>
            </div>

            <dl className="space-y-3 border-t border-[#C6A04A]/35 pt-4 text-[15px]">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#57534E]">Emergency Region</dt>
                <dd className="font-semibold text-[#1F2421]">{emergencyRegion}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#57534E]">Age / Gender</dt>
                <dd className="font-semibold text-[#1F2421] tabular-nums">
                  {age ? `${age} yrs` : '—'} · {gender || 'Unspecified'}
                </dd>
              </div>
              <div className="pt-1">
                <dt className="text-[#57534E]">Emergency Contact</dt>
                <dd className="font-semibold text-[#1F2421] mt-0.5">
                  {emergencyContactName.trim()
                    ? `${emergencyContactName.trim()}${emergencyContactPhone.trim() ? ` (${emergencyContactPhone.trim()})` : ''}`
                    : 'Not configured yet'}
                </dd>
              </div>
            </dl>
          </UniformCard>

          {user.authProvider === 'firebase' && (
            <UniformCard className="space-y-4">
              <div className="space-y-1">
                <h3 className="hc-title-subsection flex items-center gap-2">
                  <Link2 className="h-5 w-5 text-[#087A55]" />
                  Linked Sign-In Methods
                </h3>
                <p className="hc-supporting">
                  Access this exact same account and health records with either method.
                </p>
              </div>

              {linkError && (
                <div role="alert" className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-3.5 py-2.5 text-[15px] font-medium text-[#741F36]">
                  {linkError}
                </div>
              )}

              <div className="space-y-3">
                <div className="rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[16px] font-semibold text-[#1F2421]">Google</p>
                    <p className="text-[14px] text-[#57534E]">
                      {hasGoogleLinked ? 'Connected to this account' : 'Not linked yet'}
                    </p>
                  </div>
                  {hasGoogleLinked ? (
                    <StatusBadge label="Linked" tone="emerald" icon={CheckCircle2} />
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleLinkGoogle()}
                      disabled={linkGoogleBusy}
                      className="hc-btn-primary py-2 px-3.5 text-[15px]"
                    >
                      {linkGoogleBusy ? 'Linking...' : 'Link Google'}
                    </button>
                  )}
                </div>

                <div className="rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[16px] font-semibold text-[#1F2421]">Email &amp; Password</p>
                      <p className="text-[14px] text-[#57534E]">
                        {hasPasswordLinked ? 'Connected to this account' : 'Add a HealthConnect password'}
                      </p>
                    </div>
                    {hasPasswordLinked ? (
                      <StatusBadge label="Linked" tone="emerald" icon={CheckCircle2} />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setLinkError(null);
                          setShowAddPasswordForm((v) => !v);
                        }}
                        className="hc-btn-cream py-2 px-3.5 text-[15px]"
                      >
                        {showAddPasswordForm ? 'Cancel' : 'Add Password'}
                      </button>
                    )}
                  </div>

                  {!hasPasswordLinked && showAddPasswordForm && (
                    <form onSubmit={(e) => void handleLinkPassword(e)} className="space-y-2.5 pt-2 border-t border-[#C6A04A]/30">
                      <div className="relative">
                        <input
                          type={showNewLinkPw ? 'text' : 'password'}
                          required
                          value={newLinkPassword}
                          onChange={(e) => setNewLinkPassword(e.target.value)}
                          placeholder="New password (min 8 chars)"
                          autoComplete="new-password"
                          className="hc-input pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewLinkPw((v) => !v)}
                          aria-label={showNewLinkPw ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#57534E] hover:text-[#1F2421]"
                        >
                          {showNewLinkPw ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                        </button>
                      </div>
                      <input
                        type={showNewLinkPw ? 'text' : 'password'}
                        required
                        value={newLinkConfirm}
                        onChange={(e) => setNewLinkConfirm(e.target.value)}
                        placeholder="Confirm password"
                        autoComplete="new-password"
                        className="hc-input"
                      />
                      <button
                        type="submit"
                        disabled={linkPwBusy}
                        className="hc-btn-primary w-full py-2.5 text-[15px]"
                      >
                        {linkPwBusy ? 'Linking Password...' : 'Link Email & Password'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </UniformCard>
          )}
        </aside>

        <form
          onSubmit={(e) => void handleSave(e)}
          className="xl:col-span-8 hc-surface p-6 sm:p-8 space-y-5"
        >
          <h2 className="hc-title-section">Personal &amp; Emergency Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-name" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="hc-input"
              />
            </div>
            <div>
              <label htmlFor="prof-email" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Email Address (Read-Only)
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={user.email}
                aria-describedby="prof-email-help"
                className="hc-input"
              />
              <p id="prof-email-help" className="mt-1 hc-supporting text-[15px]">
                Managed by your sign-in provider.
              </p>
            </div>
            <div>
              <label htmlFor="prof-age" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Age (Optional)
              </label>
              <input
                id="prof-age"
                type="number"
                min={0}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="hc-input font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="prof-gender" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Gender (Optional)
              </label>
              <select
                id="prof-gender"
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
              <label htmlFor="prof-phone" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Phone Number (Optional)
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="hc-input font-mono-tabular"
              />
            </div>
            <div>
              <label htmlFor="prof-region" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Emergency Region
              </label>
              <select
                id="prof-region"
                value={emergencyRegion}
                onChange={(e) => setEmergencyRegion(e.target.value as EmergencyRegion)}
                className="hc-input"
              >
                <option value="IN">India (112 / 108)</option>
                <option value="US">United States &amp; Canada (911)</option>
                <option value="UK">United Kingdom (999)</option>
                <option value="EU">European Union (112)</option>
              </select>
            </div>
            <div>
              <label htmlFor="prof-ec-name" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Emergency Contact Name
              </label>
              <input
                id="prof-ec-name"
                type="text"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="Family member or trusted contact"
                className="hc-input"
              />
            </div>
            <div>
              <label htmlFor="prof-ec-phone" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                Emergency Contact Phone
              </label>
              <input
                id="prof-ec-phone"
                type="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="hc-input font-mono-tabular"
              />
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-[#C6A04A]/25">
            <button type="submit" disabled={saving} className="hc-btn-primary">
              {saving ? 'Saving Profile...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function SettingsPage({
  user,
  records,
  patternEntries,
  preferences,
  aiConfigured,
  onUpdateProfile,
  onUpdatePreferences,
  onClearAllData,
  onNavigate,
  onShowToast,
}: {
  user: UserProfile;
  records: HealthRecord[];
  patternEntries: DailyHealthEntry[];
  preferences: WorkspacePreferences;
  aiConfigured: boolean;
  onUpdateProfile: (next: UserProfile, consentChangedOnly?: boolean) => Promise<boolean>;
  onUpdatePreferences: (nextPrefs: WorkspacePreferences) => Promise<number> | number | void;
  onClearAllData: () => void;
  onNavigate: (route: AppRoute) => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [updatingConsent, setUpdatingConsent] = useState(false);

  const handleExportAll = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: user.authProvider === 'firebase' ? 'cloud-firestore' : 'local-browser-mode',
      profile: user,
      preferences,
      healthRecords: records,
      dailyPatternLogs: patternEntries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `healthconnect-export-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onShowToast('success', 'Data exported', 'Downloaded your complete health archive as JSON.');
  };

  const handleConsentToggle = async () => {
    const nextConsent = !user.consentAccepted;
    setUpdatingConsent(true);
    try {
      const ok = await onUpdateProfile(
        {
          ...user,
          consentAccepted: nextConsent,
          consentAcceptedAt: nextConsent ? new Date().toISOString() : undefined,
        },
        true,
      );
      if (ok) {
        onShowToast(
          'info',
          nextConsent ? 'Consent granted' : 'Consent paused',
          nextConsent
            ? 'You can now save records to My Health Records.'
            : 'New records will not be saved until consent is re-enabled.',
        );
      }
    } finally {
      setUpdatingConsent(false);
    }
  };

  const handleNotificationsToggle = () => {
    const nextEnabled = !preferences.notificationsEnabled;
    void onUpdatePreferences({
      ...preferences,
      notificationsEnabled: nextEnabled,
    });
    onShowToast(
      'info',
      nextEnabled ? 'Notifications enabled' : 'Notifications paused',
      nextEnabled
        ? 'You will receive workspace alerts when health records are saved.'
        : 'Record save notifications are now silenced.',
    );
  };

  const handleRetentionChange = async (retentionDays: RetentionPolicy) => {
    const removedCount = (await onUpdatePreferences({
      ...preferences,
      retentionDays,
    })) ?? 0;
    onShowToast(
      'info',
      'Retention policy updated',
      retentionDays === 'forever'
        ? 'Records are kept until you manually delete them.'
        : removedCount > 0
          ? `Window set to ${retentionDays} days and pruned ${removedCount} older item(s).`
          : `Window set to ${retentionDays} days. No existing records exceeded this window.`,
    );
  };

  return (
    <div className="w-full space-y-6">
      <ModulePageHeader
        icon={SettingsIcon}
        kicker="Workspace Controls · Consent & Retention"
        title="Account & Privacy Settings"
        description="Manage service status, storage consent, notifications, retention window, and archive exports."
      />

      <section className="hc-surface p-6 sm:p-7 space-y-5">
        <h2 className="hc-title-section flex items-center gap-2">
          <Database className="h-5 w-5 text-[#087A55]" />
          Account &amp; Service Status
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-4">
          <UniformCard tone="cream" padding="md" className="min-h-[156px] justify-between space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="hc-title-card flex items-center gap-2">
                {aiConfigured ? (
                  <CheckCircle2 className="h-4 w-4 text-[#087A55] shrink-0" />
                ) : (
                  <Info className="h-4 w-4 text-[#C6A04A] shrink-0" />
                )}
                AI Health Guidance Service
              </p>
              <StatusBadge label={aiConfigured ? 'Active' : 'Fallback'} tone={aiConfigured ? 'emerald' : 'gold'} />
            </div>
            <p className="hc-supporting">
              {aiConfigured
                ? 'Active on the secure Express backend for triage, wellness insights, fact checking, prescriptions, and visit prep.'
                : 'Currently offline. Deterministic local safety fallbacks remain active across tools.'}
            </p>
          </UniformCard>

          <UniformCard tone="cream" padding="md" className="min-h-[156px] justify-between space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="hc-title-card flex items-center gap-2">
                {user.authProvider === 'firebase' ? (
                  <CheckCircle2 className="h-4 w-4 text-[#087A55] shrink-0" />
                ) : (
                  <Info className="h-4 w-4 text-[#741F36] shrink-0" />
                )}
                {user.authProvider === 'firebase'
                  ? `Cloud Firestore (${FIREBASE_PROJECT_ID})`
                  : user.isDemoUser
                    ? 'Demo Workspace'
                    : 'Local Browser Storage'}
              </p>
              <StatusBadge
                label={user.authProvider === 'firebase' ? 'Cloud Sync' : 'Browser Only'}
                tone={user.authProvider === 'firebase' ? 'emerald' : 'neutral'}
              />
            </div>
            <p className="hc-supporting">
              {user.authProvider === 'firebase'
                ? 'Profile, health records, and pattern logs sync privately under your authenticated account.'
                : isFirebaseConfigured
                  ? 'Records in this session stay in your browser. Sign in with Google or email for Cloud Firestore sync.'
                  : `Cloud sync for ${FIREBASE_PROJECT_ID || 'Firebase'} requires Web App API configuration; records stay in your browser.`}
            </p>
          </UniformCard>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#C6A04A]/25">
          <div className="space-y-1">
            <h3 className="hc-title-card flex items-center gap-2">
              <Bell className="h-5 w-5 text-[#087A55]" />
              Record Save Notifications
            </h3>
            <p className="hc-supporting">
              Choose whether saving a module assessment creates an entry in your notification bell.
            </p>
          </div>
          <button
            type="button"
            aria-pressed={preferences.notificationsEnabled}
            onClick={handleNotificationsToggle}
            className={preferences.notificationsEnabled ? 'hc-btn-primary' : 'hc-btn-cream'}
          >
            {preferences.notificationsEnabled ? 'Notifications Enabled' : 'Notifications Paused'}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <UniformCard as="section" className="xl:col-span-7 space-y-5">
          <h2 className="hc-title-section flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#087A55]" />
            Privacy Settings
          </h2>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#C6A04A]/25">
            <div className="space-y-1">
              <h3 className="hc-title-card">Health Data Storage Consent</h3>
              <p className="hc-supporting">
                Controls whether new assessments and daily logs may be saved for your profile.
              </p>
            </div>
            <button
              type="button"
              aria-pressed={Boolean(user.consentAccepted)}
              disabled={updatingConsent}
              onClick={() => void handleConsentToggle()}
              className={user.consentAccepted ? 'hc-btn-primary' : 'hc-btn-cream'}
            >
              {user.consentAccepted ? 'Consent Active (Pause)' : 'Grant Storage Consent'}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#C6A04A]/25">
            <div className="space-y-1">
              <h3 className="hc-title-card flex items-center gap-2">
                <Clock className="h-5 w-5 text-[#087A55]" />
                Data Retention Window
              </h3>
              <p className="hc-supporting">
                Shorter retention windows automatically prune records and daily logs older than the chosen window.
              </p>
            </div>
            <select
              aria-label="Data retention policy"
              value={preferences.retentionDays}
              onChange={(e) => handleRetentionChange(e.target.value as RetentionPolicy)}
              className="hc-input w-auto min-w-[190px] font-medium shrink-0"
            >
              <option value="forever">Keep Until Deleted</option>
              <option value="90">Last 90 Days</option>
              <option value="30">Last 30 Days</option>
            </select>
          </div>

          <div className="mt-auto">
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="text-[16px] font-semibold text-[#087A55] hover:underline"
            >
              View Full Privacy Policy &amp; Clinical Safety Charter
            </button>
          </div>
        </UniformCard>

        <UniformCard as="section" className="xl:col-span-5 justify-between space-y-5">
          <div className="space-y-3">
            <h2 className="hc-title-section">Data Export &amp; Removal</h2>
            <p className="hc-supporting">
              Download your complete archive or permanently erase all stored records and daily logs.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl border border-[#C6A04A]/40 bg-[#FAF6EC] p-4">
                <p className="hc-supporting">Saved Records</p>
                <p className="hc-metric text-[#087A55] mt-1">{records.length}</p>
              </div>
              <div className="rounded-xl border border-[#C6A04A]/40 bg-[#FAF6EC] p-4">
                <p className="hc-supporting">Pattern Logs</p>
                <p className="hc-metric text-[#741F36] mt-1">{patternEntries.length}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-3 border-t border-[#C6A04A]/25">
            <button type="button" onClick={handleExportAll} className="hc-btn-cream w-full">
              <Download className="h-4 w-4 text-[#087A55]" />
              Export My Archive (JSON)
            </button>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#741F36]/40 bg-[#741F36]/8 px-5 py-3 text-[16px] font-semibold text-[#741F36] hover:bg-[#741F36]/15 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                Delete All My Health Records
              </button>
            ) : (
              <WarningPanel title="Permanent Removal">
                <p className="hc-supporting text-[#1F2421]">
                  This permanently removes all saved assessments and pattern logs from your account.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllData();
                      setConfirmClear(false);
                    }}
                    className="hc-btn-burgundy flex-1"
                  >
                    {user.authProvider === 'firebase' ? 'Confirm Cloud Delete' : 'Confirm Local Delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="hc-btn-secondary"
                  >
                    Cancel
                  </button>
                </div>
              </WarningPanel>
            )}
          </div>
        </UniformCard>
      </div>
    </div>
  );
}
