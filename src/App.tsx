import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from './firebase';
import type {
  AppNotification,
  AppRoute,
  DailyHealthEntry,
  DoctorVisitPrefill,
  HealthRecord,
  HealthRecordType,
  ToastMessage,
  UserProfile,
  WorkspacePreferences,
} from './types/health';
import { fetchServerHealth } from './utils/api';
import {
  clearFirestoreUserHealthData,
  completeGoogleRedirectIfPending,
  createFirestoreHealthRecord,
  createFirestoreNotification,
  deleteFirestoreHealthRecord,
  deleteFirestorePatternLog,
  ensureFirestoreUserProfile,
  fetchFirestoreHealthRecords,
  fetchFirestoreNotifications,
  fetchFirestorePatternLogs,
  markFirestoreNotificationsRead,
  migrateLocalDataToFirestore,
  saveFirestorePatternLog,
  seedSamplePatternLogsFirestore,
  signOutFirebase,
  updateFirestoreUserProfile,
} from './utils/firestoreService';
import {
  addNotification,
  applyLocalRetentionPolicy,
  clearUserHealthData,
  deleteHealthRecord,
  deletePatternEntry,
  getActiveUser,
  getHealthRecords,
  getNotifications,
  getPatternEntries,
  getWorkspacePreferences,
  isWithinRetentionWindow,
  loadSamplePatternEntries,
  loginDemoUser,
  logoutUser,
  markAllNotificationsRead,
  sanitizeHealthRecord,
  saveHealthRecord,
  savePatternEntry,
  saveWorkspacePreferences,
  updateUserProfile,
} from './utils/storage';
import { AdminConsole } from './components/AdminConsole';
import { AppShell } from './components/AppShell';
import { AuthPages } from './components/AuthPages';
import { BrandLogo, ToastStack, scrollToTop } from './components/CommonUI';
import { DashboardHome } from './components/DashboardHome';
import { LandingPage } from './components/LandingPage';
import { MyHealthRecords } from './components/MyHealthRecords';
import { PrivacyPage } from './components/PrivacyPage';
import { ProfilePage, SettingsPage } from './components/ProfileAndSettings';
import { DoctorVisitPrep } from './components/modules/DoctorVisitPrep';
import { EmergencyAssistance } from './components/modules/EmergencyAssistance';
import { HealthFactChecker } from './components/modules/HealthFactChecker';
import { HealthPatternDetective } from './components/modules/HealthPatternDetective';
import { MentalWellness } from './components/modules/MentalWellness';
import { PrescriptionAssistant } from './components/modules/PrescriptionAssistant';
import { SymptomChecker } from './components/modules/SymptomChecker';

const PROTECTED_ROUTES: AppRoute[] = [
  'dashboard',
  'symptoms',
  'wellness',
  'fact-checker',
  'emergency',
  'patterns',
  'prescriptions',
  'doctor-visit',
  'records',
  'profile',
  'settings',
  'admin',
];

const AUTH_ENTRY_ROUTES: AppRoute[] = ['login', 'signup', 'forgot-password'];

const ALL_ROUTES: AppRoute[] = [
  'landing',
  ...AUTH_ENTRY_ROUTES,
  'privacy',
  ...PROTECTED_ROUTES,
];

function routeToHash(target: AppRoute): string {
  return target === 'landing' ? '#/' : `#/${target}`;
}

function parseRouteFromHash(hash: string): AppRoute | null {
  if (!hash || hash === '#' || hash === '#/') return 'landing';
  const match = hash.match(/^#\/([a-z-]+)$/);
  if (!match) return null;
  const candidate = match[1] as AppRoute;
  return ALL_ROUTES.includes(candidate) ? candidate : null;
}

function formatCloudErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
    return 'Firestore denied access to your subcollections (records, patternLogs, notifications). Publish the project firestore.rules file in Firebase Console > Firestore Database > Rules for healthconnect-11a9c.';
  }
  return raw || fallback;
}

export default function App() {
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [user, setUser] = useState<UserProfile | null>(() => {
    const local = getActiveUser();
    return local ? { ...local, authProvider: 'local' } : null;
  });
  const [route, setRoute] = useState<AppRoute>(() => {
    const local = getActiveUser();
    const fromHash = typeof window !== 'undefined' ? parseRouteFromHash(window.location.hash) : null;
    if (fromHash) {
      if (!local && PROTECTED_ROUTES.includes(fromHash)) return 'login';
      if (local && AUTH_ENTRY_ROUTES.includes(fromHash)) return 'dashboard';
      return fromHash;
    }
    return local ? 'dashboard' : 'landing';
  });
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [patternEntries, setPatternEntries] = useState<DailyHealthEntry[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [preferences, setPreferences] = useState<WorkspacePreferences>({
    notificationsEnabled: true,
    retentionDays: 'forever',
  });
  const [aiConfigured, setAiConfigured] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [doctorVisitPrefill, setDoctorVisitPrefill] = useState<DoctorVisitPrefill | null>(null);
  const [privacyBackRoute, setPrivacyBackRoute] = useState<AppRoute>('landing');
  const savingRecordRef = useRef(false);
  const hasResolvedInitialAuthRef = useRef(false);
  const userRef = useRef<UserProfile | null>(user);
  const routeRef = useRef<AppRoute>(route);
  userRef.current = user;
  routeRef.current = route;

  const showToast = useCallback((type: ToastMessage['type'], title: string, message?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const syncHistoryRoute = useCallback((nextRoute: AppRoute, mode: 'push' | 'replace' = 'push') => {
    const targetHash = routeToHash(nextRoute);
    if (typeof window !== 'undefined') {
      const currentHash = window.location.hash || '#/';
      if (currentHash !== targetHash) {
        if (mode === 'replace') {
          window.history.replaceState({ route: nextRoute }, '', targetHash);
        } else {
          window.history.pushState({ route: nextRoute }, '', targetHash);
        }
      }
    }
    if (routeRef.current !== nextRoute) {
      setRoute(nextRoute);
      scrollToTop(true);
    }
  }, []);

  // Ensure initial history entry reflects resolved startup route
  useEffect(() => {
    const fromHash = parseRouteFromHash(window.location.hash);
    if (fromHash === null && route !== 'landing') {
      window.history.replaceState({ route }, '', routeToHash(route));
    } else if (!window.location.hash) {
      window.history.replaceState({ route }, '', routeToHash(route));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Browser Back / Forward navigation support
  useEffect(() => {
    const handleHistoryChange = () => {
      const parsed = parseRouteFromHash(window.location.hash);
      if (!parsed) return; // Allow in-page LandingPage anchors like #features / #about
      const activeUser = userRef.current;

      if (activeUser && AUTH_ENTRY_ROUTES.includes(parsed)) {
        window.history.replaceState({ route: 'dashboard' }, '', routeToHash('dashboard'));
        setRoute('dashboard');
        scrollToTop(true);
        return;
      }
      if (!activeUser && PROTECTED_ROUTES.includes(parsed)) {
        window.history.replaceState({ route: 'login' }, '', routeToHash('login'));
        setRoute('login');
        scrollToTop(true);
        return;
      }
      if (routeRef.current !== parsed) {
        setRoute(parsed);
        scrollToTop(true);
      }
    };

    window.addEventListener('popstate', handleHistoryChange);
    window.addEventListener('hashchange', handleHistoryChange);
    return () => {
      window.removeEventListener('popstate', handleHistoryChange);
      window.removeEventListener('hashchange', handleHistoryChange);
    };
  }, []);

  useEffect(() => {
    void fetchServerHealth()
      .then((h) => setAiConfigured(h.aiConfigured))
      .catch(() => setAiConfigured(false));
  }, []);

  // Auth Readiness Gate & Persistent Firebase Session Restoration
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setUser((prev) => (prev?.authProvider === 'firebase' ? null : prev));
      hasResolvedInitialAuthRef.current = true;
      setAuthReady(true);
      return;
    }

    let cancelled = false;

    void completeGoogleRedirectIfPending().catch((err) => {
      if (!cancelled) {
        showToast('error', 'Google sign-in', err instanceof Error ? err.message : 'Unable to complete sign-in.');
      }
    });

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      const isGoogleUser = Boolean(fbUser?.providerData?.some((p) => p.providerId === 'google.com'));
      const isInitialResolution = !hasResolvedInitialAuthRef.current;

      if (fbUser && (fbUser.emailVerified || isGoogleUser)) {
        logoutUser();
        void ensureFirestoreUserProfile(fbUser)
          .then((profile) => {
            if (cancelled) return;
            const cloudUser: UserProfile = { ...profile, authProvider: 'firebase' };
            void migrateLocalDataToFirestore(cloudUser.id, cloudUser.email).catch(() => undefined);
            setUser(cloudUser);
            const cur = routeRef.current;
            if (AUTH_ENTRY_ROUTES.includes(cur) || (isInitialResolution && cur === 'landing')) {
              syncHistoryRoute('dashboard', 'replace');
            }
            hasResolvedInitialAuthRef.current = true;
            setAuthReady(true);
          })
          .catch((err) => {
            if (cancelled) return;
            showToast(
              'error',
              'Cloud profile error',
              formatCloudErrorMessage(err, 'Unable to load cloud profile.'),
            );
            hasResolvedInitialAuthRef.current = true;
            setAuthReady(true);
          });
      } else {
        setUser((prev) => (prev?.authProvider === 'firebase' ? null : prev));
        hasResolvedInitialAuthRef.current = true;
        setAuthReady(true);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [showToast, syncHistoryRoute]);

  // Load user-scoped records, logs, preferences, and apply retention policy
  useEffect(() => {
    if (!user) {
      setRecords([]);
      setPatternEntries([]);
      setNotifications([]);
      setPreferences({ notificationsEnabled: true, retentionDays: 'forever' });
      return;
    }

    const userPrefs = getWorkspacePreferences(user.id);
    setPreferences(userPrefs);

    if (user.authProvider === 'firebase') {
      if (!authReady || !auth?.currentUser) return;
      const uid = user.id;
      void Promise.all([
        fetchFirestoreHealthRecords(uid),
        fetchFirestorePatternLogs(uid),
        fetchFirestoreNotifications(uid),
      ])
        .then(async ([rawRecs, logs, notifs]) => {
          const recs = rawRecs.map(sanitizeHealthRecord);
          if (userPrefs.retentionDays !== 'forever') {
            const expiredRecs = recs.filter((r) => !isWithinRetentionWindow(r.createdAt, userPrefs.retentionDays));
            const expiredLogs = logs.filter((l) => !isWithinRetentionWindow(l.date, userPrefs.retentionDays));
            await Promise.all([
              ...expiredRecs.map((r) => deleteFirestoreHealthRecord(uid, r.id).catch(() => undefined)),
              ...expiredLogs.map((l) => deleteFirestorePatternLog(uid, l.id).catch(() => undefined)),
            ]);
            setRecords(recs.filter((r) => isWithinRetentionWindow(r.createdAt, userPrefs.retentionDays)));
            setPatternEntries(logs.filter((l) => isWithinRetentionWindow(l.date, userPrefs.retentionDays)));
          } else {
            setRecords(recs);
            setPatternEntries(logs);
          }
          setNotifications(notifs);
        })
        .catch((err) => {
          showToast(
            'error',
            'Unable to load cloud records',
            formatCloudErrorMessage(err, 'Please check your connection and try again.'),
          );
        });
      return;
    }

    const retained = applyLocalRetentionPolicy(user.id, userPrefs.retentionDays);
    setRecords(retained.records);
    setPatternEntries(retained.entries);
    setNotifications(getNotifications(user.id));
  }, [user, authReady, showToast]);

  const navigate = (nextRoute: AppRoute) => {
    if (nextRoute === 'privacy') {
      setPrivacyBackRoute(route);
    }
    if (user && AUTH_ENTRY_ROUTES.includes(nextRoute)) {
      syncHistoryRoute('dashboard');
      return;
    }
    if (!user && PROTECTED_ROUTES.includes(nextRoute)) {
      showToast('info', 'Sign in or launch Demo Mode', 'Please sign in to access your private health workspace.');
      syncHistoryRoute('login');
      return;
    }
    syncHistoryRoute(nextRoute);
  };

  const handlePrepareDoctorVisit = (prefill: DoctorVisitPrefill) => {
    setDoctorVisitPrefill(prefill);
    navigate('doctor-visit');
  };

  const handleAuthSuccess = (nextUser: UserProfile, targetRoute: AppRoute = 'dashboard') => {
    if (nextUser.authProvider === 'firebase') {
      logoutUser();
    }
    setUser(nextUser);
    syncHistoryRoute(targetRoute);
  };

  const handleDemoLogin = (targetRoute: AppRoute = 'dashboard') => {
    const demo = loginDemoUser();
    showToast('info', 'Local Demo Mode active', 'Exploring HealthConnect with sample local data.');
    handleAuthSuccess({ ...demo, authProvider: 'local' }, targetRoute);
  };

  const handleLogout = async () => {
    if (isFirebaseConfigured && auth) {
      await signOutFirebase().catch(() => undefined);
    }
    logoutUser();
    setSelectedRecordId(null);
    setDoctorVisitPrefill(null);
    setRecords([]);
    setPatternEntries([]);
    setNotifications([]);
    setUser(null);
    syncHistoryRoute('landing', 'replace');
    showToast('info', 'Signed out', 'Your authenticated session has ended.');
  };

  const saveModuleRecord = async (
    type: HealthRecordType,
    title: string,
    subtitle: string,
    payload: unknown,
  ): Promise<boolean> => {
    if (!user) return false;
    if (!user.consentAccepted) {
      showToast(
        'error',
        'Storage consent paused',
        'Enable Health Data Storage Consent in Settings before saving records.',
      );
      return false;
    }
    if (savingRecordRef.current) return false;
    savingRecordRef.current = true;

    try {
      const sanitized = sanitizeHealthRecord({
        id: 'pending',
        userId: user.id,
        type,
        title,
        subtitle,
        createdAt: new Date().toISOString(),
        payload,
      });

      if (user.authProvider === 'firebase') {
        const created = await createFirestoreHealthRecord({
          userId: user.id,
          type,
          title: sanitized.title,
          subtitle: sanitized.subtitle,
          payload,
        });
        setRecords((prev) => [sanitizeHealthRecord(created), ...prev]);
        if (preferences.notificationsEnabled) {
          await createFirestoreNotification(user.id, {
            title: 'Health Record Saved',
            message: sanitized.title,
            targetRoute: 'records',
          });
          setNotifications(await fetchFirestoreNotifications(user.id));
        }
        return true;
      }

      saveHealthRecord({
        userId: user.id,
        type,
        title: sanitized.title,
        subtitle: sanitized.subtitle,
        payload,
      });
      setRecords(getHealthRecords(user.id));
      if (preferences.notificationsEnabled) {
        setNotifications(
          addNotification(user.id, {
            title: 'Health Record Saved',
            message: sanitized.title,
            targetRoute: 'records',
          }),
        );
      }
      return true;
    } catch (err) {
      showToast(
        'error',
        'Save failed',
        formatCloudErrorMessage(err, 'Unable to save record right now.'),
      );
      return false;
    } finally {
      savingRecordRef.current = false;
    }
  };

  const handleProfileUpdate = async (next: UserProfile, consentChangedOnly = false): Promise<boolean> => {
    if (user?.authProvider === 'firebase') {
      try {
        const updated = await updateFirestoreUserProfile(next, consentChangedOnly);
        setUser({ ...updated, authProvider: 'firebase' });
        return true;
      } catch (err) {
        showToast(
          'error',
          'Cloud update failed',
          formatCloudErrorMessage(err, 'Unable to update profile in Firestore.'),
        );
        return false;
      }
    }
    setUser({ ...updateUserProfile(next), authProvider: 'local' });
    return true;
  };

  const handlePreferencesChange = async (nextPrefs: WorkspacePreferences): Promise<number> => {
    if (!user) return 0;
    saveWorkspacePreferences(user.id, nextPrefs);
    setPreferences(nextPrefs);

    if (nextPrefs.retentionDays !== 'forever') {
      if (user.authProvider === 'firebase') {
        const expiredRecs = records.filter((r) => !isWithinRetentionWindow(r.createdAt, nextPrefs.retentionDays));
        const expiredLogs = patternEntries.filter((l) => !isWithinRetentionWindow(l.date, nextPrefs.retentionDays));
        const totalRemoved = expiredRecs.length + expiredLogs.length;
        if (totalRemoved > 0) {
          await Promise.all([
            ...expiredRecs.map((r) => deleteFirestoreHealthRecord(user.id, r.id).catch(() => undefined)),
            ...expiredLogs.map((l) => deleteFirestorePatternLog(user.id, l.id).catch(() => undefined)),
          ]);
          setRecords((prev) => prev.filter((r) => isWithinRetentionWindow(r.createdAt, nextPrefs.retentionDays)));
          setPatternEntries((prev) => prev.filter((l) => isWithinRetentionWindow(l.date, nextPrefs.retentionDays)));
        }
        return totalRemoved;
      }
      const retained = applyLocalRetentionPolicy(user.id, nextPrefs.retentionDays);
      setRecords(retained.records);
      setPatternEntries(retained.entries);
      return retained.removedCount;
    }
    return 0;
  };

  const renderPage = () => {
    if (isFirebaseConfigured && !authReady && !user) {
      return (
        <div className="min-h-screen bg-[#F5EEDC] flex flex-col items-center justify-center px-4 text-center space-y-4">
          <BrandLogo size="lg" />
          <p className="text-[16px] font-medium text-[#57534E]">
            Checking your active session...
          </p>
        </div>
      );
    }

    if (route === 'landing') {
      return (
        <LandingPage
          isAuthenticated={Boolean(user)}
          onNavigate={navigate}
          onDemoLogin={handleDemoLogin}
          onShowToast={showToast}
        />
      );
    }

    if (route === 'privacy' && !user) {
      return <PrivacyPage isAuthenticated={false} backRoute={privacyBackRoute} onNavigate={navigate} />;
    }

    if (!user && AUTH_ENTRY_ROUTES.includes(route)) {
      return (
        <AuthPages
          mode={route === 'signup' ? 'signup' : route === 'forgot-password' ? 'forgot-password' : 'login'}
          onNavigate={navigate}
          onAuthSuccess={(u) => handleAuthSuccess(u, 'dashboard')}
          onDemoLogin={() => handleDemoLogin('dashboard')}
          onShowToast={showToast}
        />
      );
    }

    if (!user) {
      return (
        <AuthPages
          mode="login"
          onNavigate={navigate}
          onAuthSuccess={(u) => handleAuthSuccess(u, 'dashboard')}
          onDemoLogin={() => handleDemoLogin('dashboard')}
          onShowToast={showToast}
        />
      );
    }

    const effectiveRoute: AppRoute = AUTH_ENTRY_ROUTES.includes(route) ? 'dashboard' : route;

    const handleDeletePatternLog = (id: string) => {
      if (user.authProvider === 'firebase') {
        void deleteFirestorePatternLog(user.id, id)
          .then(() => fetchFirestorePatternLogs(user.id))
          .then((next) => {
            setPatternEntries(next);
            showToast('info', 'Entry removed');
          })
          .catch((err) =>
            showToast('error', 'Delete failed', formatCloudErrorMessage(err, 'Try again.')),
          );
      } else {
        setPatternEntries(deletePatternEntry(user.id, id));
        showToast('info', 'Entry removed');
      }
    };

    const activeView = (() => {
      switch (effectiveRoute) {
        case 'dashboard':
          return (
            <DashboardHome
              user={user}
              records={records}
              patternEntries={patternEntries}
              aiConfigured={aiConfigured}
              onNavigate={navigate}
              onOpenRecord={(recordId) => {
                setSelectedRecordId(recordId);
                navigate('records');
              }}
            />
          );
        case 'symptoms':
          return (
            <SymptomChecker
              user={user}
              onSaveRecord={(title, subtitle, payload) => saveModuleRecord('symptom', title, subtitle, payload)}
              onNavigate={navigate}
              onPrepareVisit={handlePrepareDoctorVisit}
              onShowToast={showToast}
            />
          );
        case 'wellness':
          return (
            <MentalWellness
              user={user}
              onSaveRecord={(title, subtitle, payload) => saveModuleRecord('wellness', title, subtitle, payload)}
              onNavigate={navigate}
              onShowToast={showToast}
            />
          );
        case 'fact-checker':
          return (
            <HealthFactChecker
              user={user}
              onSaveRecord={(title, subtitle, payload) => saveModuleRecord('fact-check', title, subtitle, payload)}
              onNavigate={navigate}
              onShowToast={showToast}
            />
          );
        case 'emergency':
          return <EmergencyAssistance user={user} onNavigate={navigate} />;
        case 'patterns':
          return (
            <HealthPatternDetective
              entries={patternEntries}
              onSaveEntry={async (entry) => {
                if (!user.consentAccepted) {
                  showToast('error', 'Storage consent paused', 'Enable storage consent in Settings to save entries.');
                  return false;
                }
                if (user.authProvider === 'firebase') {
                  try {
                    await saveFirestorePatternLog(user.id, entry);
                    const next = await fetchFirestorePatternLogs(user.id);
                    setPatternEntries(next);
                    return true;
                  } catch (err) {
                    showToast('error', 'Cloud save failed', formatCloudErrorMessage(err, 'Try again.'));
                    return false;
                  }
                }
                setPatternEntries(savePatternEntry(user.id, entry));
                return true;
              }}
              onDeleteEntry={handleDeletePatternLog}
              onLoadSample={() => {
                if (user.authProvider === 'firebase') {
                  void seedSamplePatternLogsFirestore(user.id)
                    .then(() => fetchFirestorePatternLogs(user.id))
                    .then((next) => {
                      setPatternEntries(next);
                      showToast('success', '7-Day Sample Data Loaded', 'Synced sample logs to Cloud Firestore.');
                    })
                    .catch((err) =>
                      showToast('error', 'Sample load failed', formatCloudErrorMessage(err, 'Try again.')),
                    );
                } else {
                  setPatternEntries(loadSamplePatternEntries(user.id));
                  showToast('success', '7-Day Sample Data Loaded', 'Charts updated with sample daily tracking logs.');
                }
              }}
              onSavePatternRecord={(title, subtitle, payload) =>
                saveModuleRecord('pattern-log', title, subtitle, payload)
              }
              onNavigate={navigate}
              onShowToast={showToast}
            />
          );
        case 'prescriptions':
          return (
            <PrescriptionAssistant
              user={user}
              onSaveRecord={(title, subtitle, payload) => saveModuleRecord('prescription', title, subtitle, payload)}
              onNavigate={navigate}
              onShowToast={showToast}
            />
          );
        case 'doctor-visit':
          return (
            <DoctorVisitPrep
              user={user}
              prefill={doctorVisitPrefill}
              onClearPrefill={() => setDoctorVisitPrefill(null)}
              onSaveRecord={(title, subtitle, payload) => saveModuleRecord('doctor-visit', title, subtitle, payload)}
              onNavigate={navigate}
              onShowToast={showToast}
            />
          );
        case 'records':
          return (
            <MyHealthRecords
              records={records}
              patternEntries={patternEntries}
              initialRecordId={selectedRecordId}
              onClearInitialRecord={() => setSelectedRecordId(null)}
              onDeleteRecord={(id) => {
                if (user.authProvider === 'firebase') {
                  void deleteFirestoreHealthRecord(user.id, id)
                    .then(() => {
                      setRecords((prev) => prev.filter((r) => r.id !== id));
                      showToast('info', 'Record deleted');
                    })
                    .catch((err) =>
                      showToast('error', 'Delete failed', err instanceof Error ? err.message : 'Try again.'),
                    );
                } else {
                  setRecords(deleteHealthRecord(user.id, id));
                  showToast('info', 'Record deleted');
                }
              }}
              onDeletePatternEntry={handleDeletePatternLog}
              onPrepareVisit={handlePrepareDoctorVisit}
              onNavigate={navigate}
              onShowToast={showToast}
            />
          );
        case 'profile':
          return (
            <ProfilePage
              user={user}
              onUpdateProfile={(next) => handleProfileUpdate(next, false)}
              onLogout={() => {
                void handleLogout();
              }}
              onShowToast={showToast}
            />
          );
        case 'settings':
          return (
            <SettingsPage
              user={user}
              records={records}
              patternEntries={patternEntries}
              preferences={preferences}
              aiConfigured={aiConfigured}
              onUpdateProfile={(next, consentOnly) => handleProfileUpdate(next, Boolean(consentOnly))}
              onUpdatePreferences={(nextPrefs) => handlePreferencesChange(nextPrefs)}
              onClearAllData={() => {
                if (user.authProvider === 'firebase') {
                  void clearFirestoreUserHealthData(user.id)
                    .then(() => {
                      setRecords([]);
                      setPatternEntries([]);
                      setNotifications([]);
                      showToast('info', 'Cloud health data cleared', 'All records and logs for your account were deleted from Firestore.');
                    })
                    .catch((err) =>
                      showToast('error', 'Clear failed', err instanceof Error ? err.message : 'Try again.'),
                    );
                } else {
                  clearUserHealthData(user.id);
                  setRecords([]);
                  setPatternEntries([]);
                  setNotifications([]);
                  showToast('info', 'Local health data cleared', 'All saved records and daily logs for this account were removed.');
                }
              }}
              onNavigate={navigate}
              onShowToast={showToast}
            />
          );
        case 'privacy':
          return <PrivacyPage isAuthenticated backRoute={privacyBackRoute} onNavigate={navigate} />;
        case 'admin':
          return <AdminConsole user={user} aiConfigured={aiConfigured} onNavigate={navigate} />;
        default:
          return null;
      }
    })();

    return (
      <AppShell
        user={user}
        currentRoute={effectiveRoute}
        notifications={notifications}
        onNavigate={navigate}
        onMarkNotificationsRead={() => {
          if (user.authProvider === 'firebase') {
            void markFirestoreNotificationsRead(user.id, notifications)
              .then(() => setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))))
              .catch(() => undefined);
          } else {
            setNotifications(markAllNotificationsRead(user.id));
          }
        }}
        onLogout={() => {
          void handleLogout();
        }}
      >
        {activeView}
      </AppShell>
    );
  };

  return (
    <>
      {renderPage()}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </>
  );
}
