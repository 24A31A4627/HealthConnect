import { FirebaseError } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  fetchSignInMethodsForEmail,
  getRedirectResult,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  linkWithCredential,
  linkWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type OAuthCredential,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  FIREBASE_PROJECT_ID,
  handleFirestoreError,
  isFirebaseConfigured,
  missingFirebaseConfigFields,
  OperationType,
} from '../firebase';
import type {
  AppNotification,
  AppRoute,
  DailyHealthEntry,
  EmergencyRegion,
  HealthRecord,
  HealthRecordType,
  UserProfile,
} from '../types/health';
import {
  consumePendingConsentIntent,
  getLocalAccountsForMigration,
  isLocalAccountMigrated,
  markLocalAccountMigrated,
  savePendingConsentIntent,
} from './storage';

const PENDING_PROFILE_PREFIX = 'dh_pending_profile_';

export interface ProfileExtrasInput {
  name?: string;
  gender?: string;
  age?: number;
  phone?: string;
}

export type GoogleSignInOutcome =
  | { status: 'authenticated'; user: UserProfile }
  | {
      status: 'linking_required';
      email: string;
      pendingCredential: OAuthCredential | null;
      existingMethods: string[];
      message: string;
    };

export type EmailRegisterOutcome =
  | { status: 'authenticated'; user: UserProfile }
  | { status: 'verification_required'; email: string }
  | { status: 'linked'; user: UserProfile }
  | { status: 'already_linked'; user: UserProfile }
  | {
      status: 'existing_account_link_required';
      email: string;
      existingMethods: string[];
      message: string;
    };

export type EmailLoginOutcome =
  | { status: 'authenticated'; user: UserProfile }
  | { status: 'verification_required'; email: string };

function requireFirebase() {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error(
      `Firebase project "${FIREBASE_PROJECT_ID || 'unconfigured'}" is missing required Web App config (${missingFirebaseConfigFields.join(', ')}).`,
    );
  }
  return { auth, db };
}

function getAuthErrorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err
    ? String((err as { code?: unknown }).code || '')
    : '';
}

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  const code = getAuthErrorCode(err);
  return (
    code === 'permission-denied' ||
    msg.includes('permission-denied') ||
    msg.includes('Missing or insufficient permissions')
  );
}

function sanitizeMap(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { value: value ?? null };
  }
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      result[k] = v.map((item) =>
        typeof item === 'object' && item !== null && !Array.isArray(item)
          ? sanitizeMap(item)
          : (item ?? null),
      );
    } else if (typeof v === 'object' && v !== null) {
      result[k] = sanitizeMap(v);
    } else {
      result[k] = v;
    }
  }
  return result;
}

function toIsoString(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export function getFirebaseProviderIds(fbUser: FirebaseUser | null | undefined): string[] {
  if (!fbUser) return [];
  const ids = (fbUser.providerData || [])
    .map((p) => (p.providerId || '').trim().slice(0, 40))
    .filter(Boolean);
  return Array.from(new Set(ids)).slice(0, 10);
}

export function getCurrentFirebaseProviderIds(): string[] {
  return getFirebaseProviderIds(auth?.currentUser);
}

function savePendingProfileExtras(email: string, extras: ProfileExtrasInput): void {
  try {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    const payload: ProfileExtrasInput = {};
    if (extras.name?.trim()) payload.name = extras.name.trim().slice(0, 120);
    if (extras.gender?.trim()) payload.gender = extras.gender.trim().slice(0, 40);
    if (
      typeof extras.age === 'number' &&
      Number.isFinite(extras.age) &&
      extras.age >= 0 &&
      extras.age <= 120
    ) {
      payload.age = extras.age;
    }
    if (extras.phone?.trim()) payload.phone = extras.phone.trim().slice(0, 40);
    sessionStorage.setItem(`${PENDING_PROFILE_PREFIX}${cleanEmail}`, JSON.stringify(payload));
  } catch {
    // Ignore storage unavailability
  }
}

function consumePendingProfileExtras(email: string): ProfileExtrasInput {
  try {
    const key = `${PENDING_PROFILE_PREFIX}${email.trim().toLowerCase()}`;
    const raw = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    if (!raw) return {};
    return JSON.parse(raw) as ProfileExtrasInput;
  } catch {
    return {};
  }
}

const inFlightProfileLoads = new Map<string, Promise<UserProfile>>();

async function ensureAuthPersistence(fbAuth: Auth): Promise<void> {
  try {
    await setPersistence(fbAuth, indexedDBLocalPersistence);
  } catch {
    await setPersistence(fbAuth, browserLocalPersistence).catch(() => undefined);
  }
}

export function formatAuthError(err: unknown, context: 'google' | 'email' | 'link' = 'email'): string {
  const code = getAuthErrorCode(err);
  const message = err instanceof Error ? err.message : String(err || '');

  if (code === 'auth/popup-closed-by-user' || message.includes('popup-closed-by-user')) {
    return 'Google sign-in cancelled.';
  }
  if (code === 'auth/cancelled-popup-request' || message.includes('cancelled-popup-request')) {
    return 'Google sign-in cancelled.';
  }
  if (code === 'auth/popup-blocked' || message.includes('popup-blocked')) {
    return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
  }
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential' || code === 'auth/invalid-login-credentials') {
    return 'Incorrect password.';
  }
  if (code === 'auth/user-not-found') {
    return 'No HealthConnect account was found with that email address.';
  }
  if (code === 'auth/email-already-in-use' || code === 'auth/account-exists-with-different-credential') {
    return 'This email already has an account. Please sign in using your existing method to link accounts.';
  }
  if (code === 'auth/credential-already-in-use') {
    return 'Account linking failed. This sign-in method is already linked to a different HealthConnect account.';
  }
  if (code === 'auth/provider-already-linked') {
    return 'This sign-in method is already linked to your HealthConnect account.';
  }
  if (code === 'auth/weak-password') {
    return 'Please choose a stronger password with at least 8 characters.';
  }
  if (code === 'auth/invalid-email') {
    return 'Please enter a valid email address.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'Please sign out and sign back in to link a new sign-in method.';
  }
  if (code === 'auth/multi-factor-auth-required') {
    return 'Additional multi-factor verification is required by your account. Complete the prompt to continue.';
  }
  if (code === 'auth/operation-not-allowed') {
    return context === 'google'
      ? 'Google Sign-In is not enabled in Firebase Authentication for this project yet.'
      : 'Email/Password sign-in is not enabled in Firebase Authentication for this project yet.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This app domain is not authorized in Firebase Authentication > Settings > Authorized domains.';
  }
  if (context === 'link') {
    return 'Account linking failed. Please try again.';
  }
  return message || (context === 'google' ? 'Unable to sign in with Google.' : 'Unable to complete authentication.');
}

export function formatGoogleAuthError(err: unknown): string {
  return formatAuthError(err, 'google');
}

function buildGoogleProvider(loginHint?: string): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  const params: Record<string, string> = { prompt: 'select_account' };
  if (loginHint?.trim()) {
    params.login_hint = loginHint.trim().toLowerCase();
  }
  provider.setCustomParameters(params);
  return provider;
}

export async function signInWithGoogleFirebase(): Promise<GoogleSignInOutcome> {
  const { auth: fbAuth } = requireFirebase();
  await ensureAuthPersistence(fbAuth);
  const provider = buildGoogleProvider();

  try {
    const cred = await signInWithPopup(fbAuth, provider);
    // Validate returned Google OAuth credential safely when available
    GoogleAuthProvider.credentialFromResult(cred);
    const user = await ensureFirestoreUserProfile(cred.user);
    return { status: 'authenticated', user };
  } catch (err) {
    const code = getAuthErrorCode(err);
    if (code === 'auth/account-exists-with-different-credential') {
      const pendingCredential =
        err instanceof FirebaseError ? GoogleAuthProvider.credentialFromError(err) : null;
      const emailFromErr =
        typeof err === 'object' &&
        err !== null &&
        'customData' in err &&
        typeof (err as { customData?: { email?: unknown } }).customData?.email === 'string'
          ? String((err as { customData: { email: string } }).customData.email).trim().toLowerCase()
          : '';
      const existingMethods = emailFromErr
        ? await fetchSignInMethodsForEmail(fbAuth, emailFromErr).catch(() => [])
        : [];
      return {
        status: 'linking_required',
        email: emailFromErr,
        pendingCredential,
        existingMethods,
        message: 'This email already has an account. Please sign in using your existing method to link accounts.',
      };
    }
    throw new Error(formatAuthError(err, 'google'));
  }
}

export async function linkPendingGoogleWithPassword(params: {
  email: string;
  password: string;
  pendingCredential: OAuthCredential | null;
}): Promise<{ user: UserProfile; alreadyLinked: boolean }> {
  const { auth: fbAuth } = requireFirebase();
  await ensureAuthPersistence(fbAuth);
  const cleanEmail = params.email.trim().toLowerCase();

  let cred;
  try {
    cred = await signInWithEmailAndPassword(fbAuth, cleanEmail, params.password);
  } catch (err) {
    throw new Error(formatAuthError(err, 'email'));
  }

  const authedEmail = (cred.user.email || '').trim().toLowerCase();
  if (authedEmail && cleanEmail && authedEmail !== cleanEmail) {
    throw new Error('Account linking failed. Signed-in email does not match the Google account.');
  }

  const alreadyHasGoogle = getFirebaseProviderIds(cred.user).includes('google.com');
  let alreadyLinked = alreadyHasGoogle;

  if (!alreadyHasGoogle) {
    try {
      if (params.pendingCredential) {
        await linkWithCredential(cred.user, params.pendingCredential);
      } else {
        const provider = buildGoogleProvider(cleanEmail);
        await linkWithPopup(cred.user, provider);
      }
      await cred.user.reload();
    } catch (err) {
      const code = getAuthErrorCode(err);
      if (code === 'auth/provider-already-linked') {
        alreadyLinked = true;
      } else {
        throw new Error(formatAuthError(err, 'link'));
      }
    }
  }

  const user = await ensureFirestoreUserProfile(cred.user);
  await syncLinkedProvidersToFirestore(cred.user, user).catch(() => undefined);
  return { user: { ...user, authProviders: getFirebaseProviderIds(cred.user) }, alreadyLinked };
}

export async function completeGoogleRedirectIfPending(): Promise<UserProfile | null> {
  if (!isFirebaseConfigured || !auth) return null;
  try {
    const result = await getRedirectResult(auth);
    if (!result?.user) return null;
    return await ensureFirestoreUserProfile(result.user);
  } catch (err) {
    throw new Error(formatGoogleAuthError(err));
  }
}

export async function registerWithEmailFirebase(params: {
  name: string;
  email: string;
  password: string;
  gender?: string;
  age?: number;
  phone?: string;
  consentAccepted: boolean;
}): Promise<EmailRegisterOutcome> {
  const { auth: fbAuth } = requireFirebase();
  await ensureAuthPersistence(fbAuth);
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.name.trim().slice(0, 120);
  const extras: ProfileExtrasInput = {
    name: cleanName || undefined,
    gender: params.gender?.trim().slice(0, 40) || undefined,
    age:
      typeof params.age === 'number' && Number.isFinite(params.age) && params.age >= 0 && params.age <= 120
        ? params.age
        : undefined,
    phone: params.phone?.trim().slice(0, 40) || undefined,
  };

  // Scenario A (signed-in Google user linking Email/Password directly on the same UID)
  const currentUser = fbAuth.currentUser;
  if (currentUser && (currentUser.email || '').trim().toLowerCase() === cleanEmail) {
    const currentProviders = getFirebaseProviderIds(currentUser);
    if (currentProviders.includes('password')) {
      const merged = await syncLinkedProvidersToFirestore(currentUser, undefined, extras);
      return { status: 'already_linked', user: merged };
    }
    try {
      const emailCred = EmailAuthProvider.credential(cleanEmail, params.password);
      await linkWithCredential(currentUser, emailCred);
      await currentUser.reload();
      if (cleanName && !currentUser.displayName) {
        await updateProfile(currentUser, { displayName: cleanName }).catch(() => undefined);
      }
      const merged = await syncLinkedProvidersToFirestore(currentUser, undefined, extras);
      return { status: 'linked', user: merged };
    } catch (err) {
      const code = getAuthErrorCode(err);
      if (code === 'auth/provider-already-linked') {
        const merged = await syncLinkedProvidersToFirestore(currentUser, undefined, extras);
        return { status: 'already_linked', user: merged };
      }
      throw new Error(formatAuthError(err, 'link'));
    }
  }

  // Persist only non-sensitive profile extras & consent intent (NEVER passwords)
  savePendingConsentIntent(cleanEmail, params.consentAccepted);
  savePendingProfileExtras(cleanEmail, extras);

  try {
    const cred = await createUserWithEmailAndPassword(fbAuth, cleanEmail, params.password);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName });
    }

    if (!cred.user.emailVerified) {
      await sendEmailVerification(cred.user);
      return { status: 'verification_required', email: cleanEmail };
    }

    const profile = await ensureFirestoreUserProfile(cred.user, extras);
    return { status: 'authenticated', user: profile };
  } catch (err) {
    const code = getAuthErrorCode(err);
    if (code === 'auth/email-already-in-use') {
      const existingMethods = await fetchSignInMethodsForEmail(fbAuth, cleanEmail).catch(() => []);
      return {
        status: 'existing_account_link_required',
        email: cleanEmail,
        existingMethods,
        message: 'This email already has an account. Please sign in using your existing method to link accounts.',
      };
    }
    throw new Error(formatAuthError(err, 'email'));
  }
}

export async function verifyGoogleAndLinkPassword(params: {
  email: string;
  password: string;
  extras?: ProfileExtrasInput;
}): Promise<{ user: UserProfile; alreadyLinked: boolean }> {
  const { auth: fbAuth } = requireFirebase();
  await ensureAuthPersistence(fbAuth);
  const cleanEmail = params.email.trim().toLowerCase();

  let cred;
  try {
    cred = await signInWithPopup(fbAuth, buildGoogleProvider(cleanEmail));
    GoogleAuthProvider.credentialFromResult(cred);
  } catch (err) {
    throw new Error(formatAuthError(err, 'google'));
  }

  const verifiedEmail = (cred.user.email || '').trim().toLowerCase();
  if (!verifiedEmail || verifiedEmail !== cleanEmail) {
    // Do NOT merge two different email addresses!
    await signOut(fbAuth).catch(() => undefined);
    throw new Error(
      `Account linking failed. Please choose the Google account matching ${cleanEmail} (selected ${verifiedEmail || 'a different account'}).`,
    );
  }

  const currentProviders = getFirebaseProviderIds(cred.user);
  let alreadyLinked = currentProviders.includes('password');

  if (!alreadyLinked) {
    try {
      const emailCred = EmailAuthProvider.credential(cleanEmail, params.password);
      await linkWithCredential(cred.user, emailCred);
      await cred.user.reload();
    } catch (err) {
      const code = getAuthErrorCode(err);
      if (code === 'auth/provider-already-linked') {
        alreadyLinked = true;
      } else {
        throw new Error(formatAuthError(err, 'link'));
      }
    }
  }

  const user = await syncLinkedProvidersToFirestore(cred.user, undefined, params.extras);
  return { user, alreadyLinked };
}

export async function linkGoogleToCurrentUser(): Promise<{ user: UserProfile; alreadyLinked: boolean }> {
  const { auth: fbAuth } = requireFirebase();
  const currentUser = fbAuth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in first before linking a Google account.');
  }

  const currentProviders = getFirebaseProviderIds(currentUser);
  if (currentProviders.includes('google.com')) {
    const user = await ensureFirestoreUserProfile(currentUser);
    return { user, alreadyLinked: true };
  }

  const expectedEmail = (currentUser.email || '').trim().toLowerCase();
  try {
    const res = await linkWithPopup(currentUser, buildGoogleProvider(expectedEmail));
    const linkedEmail = (res.user.providerData.find((p) => p.providerId === 'google.com')?.email || '')
      .trim()
      .toLowerCase();
    if (expectedEmail && linkedEmail && linkedEmail !== expectedEmail) {
      // Informational check only — Firebase already verified ownership on same UID
    }
    await currentUser.reload();
    const user = await syncLinkedProvidersToFirestore(currentUser);
    return { user, alreadyLinked: false };
  } catch (err) {
    const code = getAuthErrorCode(err);
    if (code === 'auth/provider-already-linked') {
      const user = await syncLinkedProvidersToFirestore(currentUser);
      return { user, alreadyLinked: true };
    }
    throw new Error(formatAuthError(err, 'link'));
  }
}

export async function linkPasswordToCurrentUser(params: {
  password: string;
  extras?: ProfileExtrasInput;
}): Promise<{ user: UserProfile; alreadyLinked: boolean }> {
  const { auth: fbAuth } = requireFirebase();
  const currentUser = fbAuth.currentUser;
  if (!currentUser || !currentUser.email) {
    throw new Error('Please sign in first before linking an Email & Password login.');
  }

  const currentProviders = getFirebaseProviderIds(currentUser);
  if (currentProviders.includes('password')) {
    const user = await syncLinkedProvidersToFirestore(currentUser, undefined, params.extras);
    return { user, alreadyLinked: true };
  }

  try {
    const emailCred = EmailAuthProvider.credential(currentUser.email.trim().toLowerCase(), params.password);
    await linkWithCredential(currentUser, emailCred);
    await currentUser.reload();
    const user = await syncLinkedProvidersToFirestore(currentUser, undefined, params.extras);
    return { user, alreadyLinked: false };
  } catch (err) {
    const code = getAuthErrorCode(err);
    if (code === 'auth/provider-already-linked') {
      const user = await syncLinkedProvidersToFirestore(currentUser, undefined, params.extras);
      return { user, alreadyLinked: true };
    }
    throw new Error(formatAuthError(err, 'link'));
  }
}

export async function loginWithEmailFirebase(
  email: string,
  password: string,
): Promise<EmailLoginOutcome> {
  const { auth: fbAuth } = requireFirebase();
  await ensureAuthPersistence(fbAuth);
  let cred;
  try {
    cred = await signInWithEmailAndPassword(fbAuth, email.trim().toLowerCase(), password);
  } catch (err) {
    throw new Error(formatAuthError(err, 'email'));
  }
  const providers = getFirebaseProviderIds(cred.user);
  if (!cred.user.emailVerified && !providers.includes('google.com')) {
    return { status: 'verification_required', email: cred.user.email || email.trim() };
  }
  const profile = await ensureFirestoreUserProfile(cred.user);
  return { status: 'authenticated', user: profile };
}

export async function resendVerificationEmailFirebase(): Promise<void> {
  const { auth: fbAuth } = requireFirebase();
  if (!fbAuth.currentUser) {
    throw new Error('No pending signed-in user session. Please sign in again.');
  }
  await sendEmailVerification(fbAuth.currentUser);
}

export async function checkEmailVerifiedAndConnect(): Promise<UserProfile | null> {
  const { auth: fbAuth } = requireFirebase();
  if (!fbAuth.currentUser) return null;
  await fbAuth.currentUser.reload();
  if (!fbAuth.currentUser.emailVerified) {
    return null;
  }
  return ensureFirestoreUserProfile(fbAuth.currentUser);
}

export async function resetPasswordFirebase(email: string): Promise<void> {
  const { auth: fbAuth } = requireFirebase();
  try {
    await sendPasswordResetEmail(fbAuth, email.trim().toLowerCase());
  } catch (err) {
    throw new Error(formatAuthError(err, 'email'));
  }
}

export async function signOutFirebase(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

function buildCoreProfilePatch(params: {
  name: string;
  age?: number;
  gender?: string;
  phone?: string;
  authProviders?: string[];
  emergencyRegion: EmergencyRegion;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  includeExtendedFields: boolean;
}): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    name: params.name.trim().slice(0, 120) || 'HealthConnect User',
    emergencyRegion: params.emergencyRegion,
    updatedAt: serverTimestamp(),
  };
  patch.age = typeof params.age === 'number' && Number.isFinite(params.age) ? params.age : deleteField();
  patch.gender = params.gender?.trim() ? params.gender.trim().slice(0, 40) : deleteField();
  patch.emergencyContactName = params.emergencyContactName?.trim()
    ? params.emergencyContactName.trim().slice(0, 120)
    : deleteField();
  patch.emergencyContactPhone = params.emergencyContactPhone?.trim()
    ? params.emergencyContactPhone.trim().slice(0, 40)
    : deleteField();
  if (params.includeExtendedFields) {
    patch.phone = params.phone?.trim() ? params.phone.trim().slice(0, 40) : deleteField();
    if (params.authProviders && params.authProviders.length > 0) {
      patch.authProviders = params.authProviders.slice(0, 10);
    }
  }
  return patch;
}

async function syncLinkedProvidersToFirestore(
  fbUser: FirebaseUser,
  existingProfile?: UserProfile,
  extras?: ProfileExtrasInput,
): Promise<UserProfile> {
  const base = existingProfile || (await ensureFirestoreUserProfile(fbUser, extras));
  const providers = getFirebaseProviderIds(fbUser);

  // Non-destructive merge: NEVER overwrite existing populated fields with empty values
  const mergedName = (base.name?.trim() || extras?.name?.trim() || fbUser.displayName?.trim() || 'HealthConnect User').slice(0, 120);
  const mergedGender = (base.gender?.trim() || extras?.gender?.trim() || '') || undefined;
  const mergedAge =
    typeof base.age === 'number' && Number.isFinite(base.age)
      ? base.age
      : typeof extras?.age === 'number' && Number.isFinite(extras.age)
        ? extras.age
        : undefined;
  const mergedPhone = (base.phone?.trim() || extras?.phone?.trim() || '') || undefined;

  const merged: UserProfile = {
    ...base,
    name: mergedName,
    gender: mergedGender,
    age: mergedAge,
    phone: mergedPhone,
    authProviders: providers,
    updatedAt: new Date().toISOString(),
  };

  const prevProviders = (base.authProviders || []).slice().sort().join(',');
  const nextProviders = providers.slice().sort().join(',');
  const hasNewData =
    prevProviders !== nextProviders ||
    (mergedGender && mergedGender !== base.gender) ||
    (mergedAge !== undefined && mergedAge !== base.age) ||
    (mergedPhone && mergedPhone !== base.phone) ||
    (mergedName && mergedName !== base.name);

  if (hasNewData) {
    await updateFirestoreUserProfile(merged, false).catch(() => undefined);
  }
  return merged;
}

export async function ensureFirestoreUserProfile(
  fbUser: FirebaseUser,
  extras?: ProfileExtrasInput,
): Promise<UserProfile> {
  const existingPromise = inFlightProfileLoads.get(fbUser.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async (): Promise<UserProfile> => {
    const { db: fbDb } = requireFirebase();
    const path = `users/${fbUser.uid}`;
    const ref = doc(fbDb, 'users', fbUser.uid);
    const providerIds = getFirebaseProviderIds(fbUser);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data();
        const storedProviders = Array.isArray(data.authProviders)
          ? data.authProviders.map(String).filter(Boolean)
          : [];
        const mergedProviders = Array.from(new Set([...storedProviders, ...providerIds])).slice(0, 10);

        const profile: UserProfile = {
          id: fbUser.uid,
          name: String(data.name || extras?.name || fbUser.displayName || 'HealthConnect User'),
          email: String(data.email || fbUser.email || ''),
          age: typeof data.age === 'number' ? data.age : extras?.age,
          gender:
            typeof data.gender === 'string' && data.gender.trim()
              ? data.gender
              : extras?.gender || undefined,
          phone:
            typeof data.phone === 'string' && data.phone.trim()
              ? data.phone
              : extras?.phone || undefined,
          authProviders: mergedProviders,
          emergencyRegion: (data.emergencyRegion as EmergencyRegion) || 'IN',
          emergencyContactName:
            typeof data.emergencyContactName === 'string' ? data.emergencyContactName : undefined,
          emergencyContactPhone:
            typeof data.emergencyContactPhone === 'string' ? data.emergencyContactPhone : undefined,
          consentAccepted: Boolean(data.consentAccepted),
          consentAcceptedAt:
            typeof data.consentAcceptedAt === 'string' ? data.consentAcceptedAt : undefined,
          createdAt: toIsoString(data.createdAt),
          updatedAt: data.updatedAt ? toIsoString(data.updatedAt) : undefined,
          isDemoUser: false,
          photoUrl: fbUser.photoURL || undefined,
        };

        // Keep authProviders in sync if a second provider was auto-linked by Firebase
        if (mergedProviders.slice().sort().join(',') !== storedProviders.slice().sort().join(',')) {
          await updateDoc(ref, {
            authProviders: mergedProviders,
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }

        return profile;
      }

      const nowIso = new Date().toISOString();
      const rawEmail = (fbUser.email || 'user@example.com').trim();
      const cleanEmail = (rawEmail.length >= 3 ? rawEmail : 'user@example.com').slice(0, 160);
      const localSeed = getLocalAccountsForMigration(cleanEmail)[0]?.profile;
      const pendingConsent = consumePendingConsentIntent(cleanEmail);
      const pendingExtras = consumePendingProfileExtras(cleanEmail);
      const consentAccepted = pendingConsent ?? localSeed?.consentAccepted ?? true;

      const cleanName = (
        fbUser.displayName ||
        extras?.name ||
        pendingExtras.name ||
        localSeed?.name ||
        cleanEmail.split('@')[0] ||
        'HealthConnect User'
      )
        .trim()
        .slice(0, 120) || 'HealthConnect User';

      const validAge =
        typeof extras?.age === 'number' && Number.isFinite(extras.age) && extras.age >= 0 && extras.age <= 120
          ? extras.age
          : typeof pendingExtras.age === 'number' &&
              Number.isFinite(pendingExtras.age) &&
              pendingExtras.age >= 0 &&
              pendingExtras.age <= 120
            ? pendingExtras.age
            : typeof localSeed?.age === 'number' &&
                Number.isFinite(localSeed.age) &&
                localSeed.age >= 0 &&
                localSeed.age <= 120
              ? localSeed.age
              : undefined;

      const cleanGender = (extras?.gender || pendingExtras.gender || localSeed?.gender || '').trim().slice(0, 40);
      const cleanPhone = (extras?.phone || pendingExtras.phone || '').trim().slice(0, 40);

      const coreDoc: Record<string, unknown> = {
        userId: fbUser.uid,
        name: cleanName,
        email: cleanEmail,
        emergencyRegion: localSeed?.emergencyRegion || 'IN',
        consentAccepted,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (consentAccepted) {
        coreDoc.consentAcceptedAt = (localSeed?.consentAcceptedAt || nowIso).slice(0, 64);
      }
      if (validAge !== undefined) {
        coreDoc.age = validAge;
      }
      if (cleanGender) {
        coreDoc.gender = cleanGender;
      }
      if (localSeed?.emergencyContactName) {
        coreDoc.emergencyContactName = localSeed.emergencyContactName.slice(0, 120);
      }
      if (localSeed?.emergencyContactPhone) {
        coreDoc.emergencyContactPhone = localSeed.emergencyContactPhone.slice(0, 40);
      }

      const fullDoc: Record<string, unknown> = { ...coreDoc };
      if (cleanPhone) fullDoc.phone = cleanPhone;
      if (providerIds.length > 0) fullDoc.authProviders = providerIds;

      try {
        await setDoc(ref, fullDoc);
      } catch (writeErr) {
        // Backwards compatibility if remote firestore.rules hasn't added phone/authProviders yet
        if (isPermissionDeniedError(writeErr) && (cleanPhone || providerIds.length > 0)) {
          await setDoc(ref, coreDoc);
        } else {
          throw writeErr;
        }
      }

      await createFirestoreNotification(fbUser.uid, {
        title: 'Cloud Workspace Connected',
        message: 'Your health records and pattern logs are synced securely to Firestore.',
        targetRoute: 'dashboard',
      }).catch(() => undefined);

      return {
        id: fbUser.uid,
        name: cleanName,
        email: cleanEmail,
        age: validAge,
        gender: cleanGender || undefined,
        phone: cleanPhone || undefined,
        authProviders: providerIds,
        emergencyRegion: localSeed?.emergencyRegion || 'IN',
        emergencyContactName: localSeed?.emergencyContactName,
        emergencyContactPhone: localSeed?.emergencyContactPhone,
        consentAccepted,
        consentAcceptedAt: consentAccepted ? localSeed?.consentAcceptedAt || nowIso : undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
        isDemoUser: false,
        photoUrl: fbUser.photoURL || undefined,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  })().finally(() => {
    inFlightProfileLoads.delete(fbUser.uid);
  });

  inFlightProfileLoads.set(fbUser.uid, task);
  return task;
}

export async function migrateLocalDataToFirestore(
  firebaseUid: string,
  email: string,
): Promise<{ migratedRecords: number; migratedLogs: number }> {
  const { db: fbDb } = requireFirebase();
  const candidates = getLocalAccountsForMigration(email);
  let migratedRecords = 0;
  let migratedLogs = 0;

  for (const localAcc of candidates) {
    if (isLocalAccountMigrated(localAcc.profile.id, firebaseUid)) continue;

    for (const rec of localAcc.records) {
      const safeId = `mig_${rec.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100)}`;
      const path = `users/${firebaseUid}/records/${safeId}`;
      try {
        await setDoc(doc(fbDb, 'users', firebaseUid, 'records', safeId), {
          userId: firebaseUid,
          type: rec.type,
          title: (rec.title || 'Health Record').trim().slice(0, 200),
          subtitle: (rec.subtitle || '').trim().slice(0, 400),
          payload: sanitizeMap(rec.payload),
          createdAt: serverTimestamp(),
        });
        migratedRecords += 1;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }

    for (const log of localAcc.patternEntries) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(log.date || '').trim())) continue;
      await saveFirestorePatternLog(firebaseUid, log);
      migratedLogs += 1;
    }

    markLocalAccountMigrated(localAcc.profile.id, firebaseUid);
  }

  return { migratedRecords, migratedLogs };
}

export async function updateFirestoreUserProfile(
  profile: UserProfile,
  consentChangedOnly = false,
): Promise<UserProfile> {
  const { db: fbDb } = requireFirebase();
  const path = `users/${profile.id}`;
  const ref = doc(fbDb, 'users', profile.id);
  try {
    if (consentChangedOnly) {
      await updateDoc(ref, {
        consentAccepted: profile.consentAccepted,
        consentAcceptedAt: profile.consentAcceptedAt ? profile.consentAcceptedAt.slice(0, 64) : deleteField(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const fullPatch = buildCoreProfilePatch({
        name: profile.name,
        age: profile.age,
        gender: profile.gender,
        phone: profile.phone,
        authProviders: profile.authProviders,
        emergencyRegion: profile.emergencyRegion,
        emergencyContactName: profile.emergencyContactName,
        emergencyContactPhone: profile.emergencyContactPhone,
        includeExtendedFields: true,
      });
      try {
        await updateDoc(ref, fullPatch);
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          await updateDoc(
            ref,
            buildCoreProfilePatch({
              name: profile.name,
              age: profile.age,
              gender: profile.gender,
              emergencyRegion: profile.emergencyRegion,
              emergencyContactName: profile.emergencyContactName,
              emergencyContactPhone: profile.emergencyContactPhone,
              includeExtendedFields: false,
            }),
          );
        } else {
          throw err;
        }
      }
    }
    return { ...profile, updatedAt: new Date().toISOString() };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchFirestoreHealthRecords(uid: string): Promise<HealthRecord[]> {
  const { db: fbDb } = requireFirebase();
  const path = `users/${uid}/records`;
  try {
    const q = query(collection(fbDb, path), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          type: data.type as HealthRecordType,
          title: String(data.title),
          subtitle: String(data.subtitle || ''),
          createdAt: toIsoString(data.createdAt),
          payload: data.payload ?? {},
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createFirestoreHealthRecord(params: {
  userId: string;
  type: HealthRecordType;
  title: string;
  subtitle: string;
  payload: unknown;
}): Promise<HealthRecord> {
  const { db: fbDb } = requireFirebase();
  const recordId = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${params.userId}/records/${recordId}`;
  try {
    const cleanTitle = params.title.trim().slice(0, 200) || 'Health Record';
    const cleanSubtitle = params.subtitle.trim().slice(0, 400);
    const cleanPayload = sanitizeMap(params.payload);

    await setDoc(doc(fbDb, 'users', params.userId, 'records', recordId), {
      userId: params.userId,
      type: params.type,
      title: cleanTitle,
      subtitle: cleanSubtitle,
      payload: cleanPayload,
      createdAt: serverTimestamp(),
    });

    return {
      id: recordId,
      userId: params.userId,
      type: params.type,
      title: cleanTitle,
      subtitle: cleanSubtitle,
      createdAt: new Date().toISOString(),
      payload: cleanPayload,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteFirestoreHealthRecord(uid: string, recordId: string): Promise<void> {
  const { db: fbDb } = requireFirebase();
  const path = `users/${uid}/records/${recordId}`;
  try {
    await deleteDoc(doc(fbDb, 'users', uid, 'records', recordId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchFirestorePatternLogs(uid: string): Promise<DailyHealthEntry[]> {
  const { db: fbDb } = requireFirebase();
  const path = `users/${uid}/patternLogs`;
  try {
    const q = query(collection(fbDb, path), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          date: String(data.date),
          symptoms: Array.isArray(data.symptoms) ? data.symptoms.map(String) : [],
          sleepHours: Number(data.sleepHours ?? 0),
          moodScore: Number(data.moodScore ?? 5),
          stressScore: Number(data.stressScore ?? 5),
          foodSummary: String(data.foodSummary ?? ''),
          waterLiters: Number(data.waterLiters ?? 0),
          activityMinutes: Number(data.activityMinutes ?? 0),
        };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveFirestorePatternLog(uid: string, entry: DailyHealthEntry): Promise<void> {
  const { db: fbDb } = requireFirebase();
  const cleanDate = String(entry.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate)) {
    throw new Error('Pattern log date must use YYYY-MM-DD format.');
  }
  const logId = `log_${cleanDate}`;
  const path = `users/${uid}/patternLogs/${logId}`;
  const ref = doc(fbDb, 'users', uid, 'patternLogs', logId);

  const clamp = (val: unknown, min: number, max: number, fallback: number): number => {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  };

  const cleanSymptoms = (Array.isArray(entry.symptoms) ? entry.symptoms : [])
    .map((s) => String(s).trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 20);
  const cleanFood = String(entry.foodSummary || '').trim().slice(0, 500) || 'Not recorded';
  const sleepHours = clamp(entry.sleepHours, 0, 24, 0);
  const moodScore = clamp(entry.moodScore, 1, 10, 5);
  const stressScore = clamp(entry.stressScore, 1, 10, 5);
  const waterLiters = clamp(entry.waterLiters, 0, 20, 0);
  const activityMinutes = clamp(entry.activityMinutes, 0, 600, 0);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        symptoms: cleanSymptoms,
        sleepHours,
        moodScore,
        stressScore,
        foodSummary: cleanFood,
        waterLiters,
        activityMinutes,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: uid,
        date: cleanDate,
        symptoms: cleanSymptoms,
        sleepHours,
        moodScore,
        stressScore,
        foodSummary: cleanFood,
        waterLiters,
        activityMinutes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteFirestorePatternLog(uid: string, logId: string): Promise<void> {
  const { db: fbDb } = requireFirebase();
  const path = `users/${uid}/patternLogs/${logId}`;
  try {
    await deleteDoc(doc(fbDb, 'users', uid, 'patternLogs', logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function seedSamplePatternLogsFirestore(uid: string): Promise<void> {
  const { db: fbDb } = requireFirebase();
  const today = Date.now();
  const dayMs = 86400000;
  const fmt = (offset: number) => new Date(today - offset * dayMs).toISOString().slice(0, 10);

  const samples: DailyHealthEntry[] = [
    {
      id: `log_${fmt(6)}`,
      date: fmt(6),
      symptoms: ['Mild Headache', 'Eye Strain'],
      sleepHours: 5.5,
      moodScore: 6,
      stressScore: 7,
      foodSummary: 'Oats, lentil rice, evening coffee',
      waterLiters: 1.5,
      activityMinutes: 20,
    },
    {
      id: `log_${fmt(5)}`,
      date: fmt(5),
      symptoms: ['Fatigue'],
      sleepHours: 6.0,
      moodScore: 6,
      stressScore: 6,
      foodSummary: 'Steamed breakfast, roasted vegetables',
      waterLiters: 2.0,
      activityMinutes: 30,
    },
    {
      id: `log_${fmt(4)}`,
      date: fmt(4),
      symptoms: [],
      sleepHours: 7.5,
      moodScore: 8,
      stressScore: 4,
      foodSummary: 'Protein bowl, mixed greens, fruit',
      waterLiters: 2.5,
      activityMinutes: 45,
    },
    {
      id: `log_${fmt(3)}`,
      date: fmt(3),
      symptoms: ['Mild Headache'],
      sleepHours: 5.0,
      moodScore: 5,
      stressScore: 8,
      foodSummary: 'Skipped lunch, late dinner',
      waterLiters: 1.2,
      activityMinutes: 15,
    },
    {
      id: `log_${fmt(2)}`,
      date: fmt(2),
      symptoms: [],
      sleepHours: 8.0,
      moodScore: 9,
      stressScore: 3,
      foodSummary: 'Home-cooked meals, herbal tea',
      waterLiters: 2.8,
      activityMinutes: 50,
    },
    {
      id: `log_${fmt(1)}`,
      date: fmt(1),
      symptoms: ['Neck Tension'],
      sleepHours: 6.5,
      moodScore: 7,
      stressScore: 5,
      foodSummary: 'Light breakfast, soup, almonds',
      waterLiters: 2.2,
      activityMinutes: 35,
    },
    {
      id: `log_${fmt(0)}`,
      date: fmt(0),
      symptoms: [],
      sleepHours: 7.5,
      moodScore: 8,
      stressScore: 4,
      foodSummary: 'Whole grain toast, greens, yogurt',
      waterLiters: 2.6,
      activityMinutes: 40,
    },
  ];

  const path = `users/${uid}/patternLogs`;
  try {
    const batch = writeBatch(fbDb);
    for (const s of samples) {
      batch.set(doc(fbDb, path, `log_${s.date}`), {
        userId: uid,
        date: s.date,
        symptoms: s.symptoms,
        sleepHours: s.sleepHours,
        moodScore: s.moodScore,
        stressScore: s.stressScore,
        foodSummary: s.foodSummary,
        waterLiters: s.waterLiters,
        activityMinutes: s.activityMinutes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchFirestoreNotifications(uid: string): Promise<AppNotification[]> {
  const { db: fbDb } = requireFirebase();
  const path = `users/${uid}/notifications`;
  try {
    const q = query(collection(fbDb, path), where('userId', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title),
          message: String(data.message),
          createdAt: toIsoString(data.createdAt),
          read: Boolean(data.read),
          targetRoute: typeof data.targetRoute === 'string' ? (data.targetRoute as AppRoute) : undefined,
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createFirestoreNotification(
  uid: string,
  item: { title: string; message: string; targetRoute?: AppRoute },
): Promise<void> {
  const { db: fbDb } = requireFirebase();
  const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `users/${uid}/notifications/${notifId}`;
  try {
    const payload: Record<string, unknown> = {
      userId: uid,
      title: (item.title.trim() || 'HealthConnect Update').slice(0, 160),
      message: (item.message.trim() || 'Your workspace has been updated.').slice(0, 500),
      read: false,
      createdAt: serverTimestamp(),
    };
    if (item.targetRoute) {
      payload.targetRoute = item.targetRoute.slice(0, 40);
    }
    await setDoc(doc(fbDb, 'users', uid, 'notifications', notifId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markFirestoreNotificationsRead(
  uid: string,
  notifications: AppNotification[],
): Promise<void> {
  const { db: fbDb } = requireFirebase();
  const unread = notifications.filter((n) => !n.read);
  if (unread.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    const batch = writeBatch(fbDb);
    for (const n of unread) {
      batch.update(doc(fbDb, path, n.id), { read: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function clearFirestoreUserHealthData(uid: string): Promise<void> {
  const { db: fbDb } = requireFirebase();
  const subcollections = ['records', 'patternLogs', 'notifications'] as const;
  for (const sub of subcollections) {
    const path = `users/${uid}/${sub}`;
    try {
      while (true) {
        const q = query(collection(fbDb, path), where('userId', '==', uid), limit(100));
        const snap = await getDocs(q);
        if (snap.empty) break;
        const batch = writeBatch(fbDb);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }
}
