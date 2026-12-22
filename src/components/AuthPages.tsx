import React, { useEffect, useState } from 'react';
import type { OAuthCredential } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  Info,
  Link2,
  Lock,
  MailCheck,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { FIREBASE_PROJECT_ID, isFirebaseConfigured } from '../firebase';
import type { AppRoute, UserProfile } from '../types/health';
import {
  checkEmailVerifiedAndConnect,
  linkPendingGoogleWithPassword,
  loginWithEmailFirebase,
  registerWithEmailFirebase,
  resendVerificationEmailFirebase,
  resetPasswordFirebase,
  signInWithGoogleFirebase,
  verifyGoogleAndLinkPassword,
  type ProfileExtrasInput,
} from '../utils/firestoreService';
import {
  loginWithCredentials,
  registerLocalAccount,
  resetLocalPassword,
} from '../utils/storage';
import { BrandLogo } from './CommonUI';

interface AuthPagesProps {
  mode: 'login' | 'signup' | 'forgot-password';
  onNavigate: (route: AppRoute) => void;
  onAuthSuccess: (user: UserProfile) => void;
  onDemoLogin: () => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

type AuthViewStep =
  | 'choose'
  | 'signin'
  | 'signup'
  | 'forgot-password'
  | 'verify-email'
  | 'link-google'
  | 'link-password';

interface PendingPasswordLink {
  email: string;
  password: string;
  extras: ProfileExtrasInput;
  existingMethods: string[];
}

interface PendingGoogleLink {
  email: string;
  credential: OAuthCredential | null;
  existingMethods: string[];
}

function getPasswordStrength(pw: string): { score: number; label: string; colorClass: string } {
  if (!pw) return { score: 0, label: '', colorClass: 'bg-[#E5DCC5]' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) score += 1;
  if (score <= 1) return { score: 1, label: 'Weak', colorClass: 'bg-[#741F36]' };
  if (score === 2) return { score: 2, label: 'Fair', colorClass: 'bg-[#C6A04A]' };
  if (score === 3) return { score: 3, label: 'Good', colorClass: 'bg-[#087A55]/80' };
  return { score: 4, label: 'Strong', colorClass: 'bg-[#087A55]' };
}

export function AuthPages({
  mode,
  onNavigate,
  onAuthSuccess,
  onDemoLogin,
  onShowToast,
}: AuthPagesProps) {
  const [step, setStep] = useState<AuthViewStep>(() =>
    mode === 'signup' ? 'signup' : mode === 'forgot-password' ? 'forgot-password' : 'choose',
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showLinkPassword, setShowLinkPassword] = useState(false);

  const [pendingGoogleLink, setPendingGoogleLink] = useState<PendingGoogleLink | null>(null);
  const [pendingPasswordLink, setPendingPasswordLink] = useState<PendingPasswordLink | null>(null);
  const [linkPasswordInput, setLinkPasswordInput] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState('');

  useEffect(() => {
    setError(null);
    setInfoMessage(null);
    setResetSent(false);
    if (mode === 'signup') {
      setStep('signup');
    } else if (mode === 'forgot-password') {
      setStep('forgot-password');
    } else {
      setStep('choose');
    }
  }, [mode]);

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  const strength = getPasswordStrength(password);
  const isBusy = submitting || googleLoading;

  const openStep = (next: AuthViewStep) => {
    setError(null);
    setInfoMessage(null);
    setResetSent(false);
    if (next !== 'link-google') {
      setPendingGoogleLink(null);
      setLinkPasswordInput('');
    }
    if (next !== 'link-password') {
      setPendingPasswordLink(null);
    }
    setStep(next);
  };

  const handleGoogleSignIn = async () => {
    if (isBusy) return;
    setError(null);
    setInfoMessage(null);
    if (!isFirebaseConfigured) {
      setError(
        `Google Cloud Sign-In requires Firebase Web App API configuration (${FIREBASE_PROJECT_ID || 'Firebase'}).`,
      );
      return;
    }
    setGoogleLoading(true);
    try {
      const outcome = await signInWithGoogleFirebase();
      if (outcome.status === 'linking_required') {
        // Scenario B: auth/account-exists-with-different-credential
        setPendingGoogleLink({
          email: outcome.email || email.trim().toLowerCase(),
          credential: outcome.pendingCredential,
          existingMethods: outcome.existingMethods,
        });
        if (outcome.email) setEmail(outcome.email);
        setLinkPasswordInput('');
        setInfoMessage(outcome.message);
        setStep('link-google');
        onShowToast('info', 'Account exists', outcome.message);
        return;
      }

      const cloudUser: UserProfile = { ...outcome.user, authProvider: 'firebase' };
      onShowToast('success', 'Signed in with Google', 'Your healthcare dashboard is ready.');
      onAuthSuccess(cloudUser);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setError(msg);
      if (msg === 'Google sign-in cancelled.') {
        onShowToast('info', 'Google sign-in cancelled');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleConfirmGoogleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy || !pendingGoogleLink) return;
    setError(null);
    const targetEmail = (pendingGoogleLink.email || email).trim().toLowerCase();
    if (!isValidEmail(targetEmail)) {
      setError('Please enter your existing HealthConnect email address.');
      return;
    }
    if (!linkPasswordInput) {
      setError('Please enter your existing HealthConnect password.');
      return;
    }

    setSubmitting(true);
    try {
      const { user, alreadyLinked } = await linkPendingGoogleWithPassword({
        email: targetEmail,
        password: linkPasswordInput,
        pendingCredential: pendingGoogleLink.credential,
      });
      setPendingGoogleLink(null);
      setLinkPasswordInput('');
      const cloudUser: UserProfile = { ...user, authProvider: 'firebase' };
      onShowToast(
        'success',
        alreadyLinked ? 'Signed in' : 'Google account linked successfully.',
        'Both sign-in methods now open the same HealthConnect account.',
      );
      onAuthSuccess(cloudUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account linking failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyGoogleAndLinkPassword = async () => {
    if (isBusy || !pendingPasswordLink) return;
    setError(null);
    setGoogleLoading(true);
    try {
      const { user, alreadyLinked } = await verifyGoogleAndLinkPassword({
        email: pendingPasswordLink.email,
        password: pendingPasswordLink.password,
        extras: pendingPasswordLink.extras,
      });
      setPendingPasswordLink(null);
      setPassword('');
      setConfirmPassword('');
      const cloudUser: UserProfile = { ...user, authProvider: 'firebase' };
      onShowToast(
        'success',
        alreadyLinked ? 'Signed in to existing account' : 'Email and password linked successfully.',
        'Your original HealthConnect account and records were preserved.',
      );
      onAuthSuccess(cloudUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account linking failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);
    setInfoMessage(null);
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      if (!isFirebaseConfigured) {
        const localUser = loginWithCredentials(email, password);
        onShowToast('success', 'Signed in (Browser Workspace)', `Welcome back, ${localUser.name}.`);
        onAuthSuccess({ ...localUser, authProvider: 'local' });
        return;
      }

      const res = await loginWithEmailFirebase(email, password);
      if (res.status === 'verification_required') {
        setPendingVerifyEmail(res.email);
        setStep('verify-email');
        return;
      }
      const cloudUser: UserProfile = { ...res.user, authProvider: 'firebase' };
      onShowToast('success', 'Signed in', `Welcome back, ${cloudUser.name}.`);
      onAuthSuccess(cloudUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);
    setInfoMessage(null);
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password confirmation does not match.');
      return;
    }
    const parsedAge = age.trim() ? Number(age) : undefined;
    if (parsedAge !== undefined && (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 120)) {
      setError('Please enter a valid age between 0 and 120.');
      return;
    }
    if (phone.trim()) {
      const digitCount = phone.trim().replace(/\D/g, '').length;
      if (!/^[+\d\s()-]+$/.test(phone.trim()) || digitCount < 7) {
        setError('Please enter a valid phone number with at least 7 digits.');
        return;
      }
    }
    if (!consentAccepted) {
      setError('Please accept the health data privacy consent before creating your account.');
      return;
    }

    setSubmitting(true);
    try {
      if (!isFirebaseConfigured) {
        const localUser = registerLocalAccount({
          name,
          email,
          password,
          consentAccepted,
        });
        onShowToast(
          'success',
          'Account created successfully.',
          `Welcome to HealthConnect, ${localUser.name}. Data stays privately on this device.`,
        );
        onAuthSuccess({ ...localUser, authProvider: 'local' });
        return;
      }

      const extras: ProfileExtrasInput = {
        name: name.trim(),
        gender: gender || undefined,
        age: parsedAge,
        phone: phone.trim() || undefined,
      };

      const res = await registerWithEmailFirebase({
        name,
        email,
        password,
        gender: extras.gender,
        age: extras.age,
        phone: extras.phone,
        consentAccepted,
      });

      if (res.status === 'linked') {
        const cloudUser: UserProfile = { ...res.user, authProvider: 'firebase' };
        setPassword('');
        setConfirmPassword('');
        onShowToast(
          'success',
          'Email and password linked successfully.',
          'Your existing Google account and health records were preserved.',
        );
        onAuthSuccess(cloudUser);
        return;
      }

      if (res.status === 'already_linked') {
        const cloudUser: UserProfile = { ...res.user, authProvider: 'firebase' };
        onShowToast('info', 'Account already linked', 'Email and password login is already active on this account.');
        onAuthSuccess(cloudUser);
        return;
      }

      if (res.status === 'existing_account_link_required') {
        // Scenario A (unauthenticated): hold password ONLY in React state memory, never localStorage
        setPendingPasswordLink({
          email: res.email,
          password,
          extras,
          existingMethods: res.existingMethods,
        });
        setInfoMessage(res.message);
        setStep('link-password');
        onShowToast('info', 'Account already exists', res.message);
        return;
      }

      if (res.status === 'verification_required') {
        setPendingVerifyEmail(res.email);
        setStep('verify-email');
        onShowToast(
          'success',
          'Account created successfully.',
          `Verification link sent to ${res.email}.`,
        );
        return;
      }

      const cloudUser: UserProfile = { ...res.user, authProvider: 'firebase' };
      onShowToast('success', 'Account created successfully.', `Welcome to HealthConnect, ${cloudUser.name}.`);
      onAuthSuccess(cloudUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      if (!isFirebaseConfigured) {
        if (password.length < 8) {
          setError('Enter a new password of at least 8 characters to update your local browser account.');
          return;
        }
        const ok = resetLocalPassword(email, password);
        if (!ok) {
          setError('No local browser account found with that email address.');
          return;
        }
        setResetSent(true);
        onShowToast('success', 'Local password updated', 'You can now sign in with your updated password.');
        return;
      }
      await resetPasswordFirebase(email);
      setResetSent(true);
      onShowToast('success', 'Reset link sent', 'Check your inbox for password reset instructions.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    if (isBusy) return;
    setError(null);
    setSubmitting(true);
    try {
      const profile = await checkEmailVerifiedAndConnect();
      if (!profile) {
        setError('Your email is not verified yet. Please open the verification link sent to your inbox.');
        return;
      }
      const cloudUser: UserProfile = { ...profile, authProvider: 'firebase' };
      onShowToast('success', 'Email verified', `Welcome to HealthConnect, ${cloudUser.name}.`);
      onAuthSuccess(cloudUser);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify email status.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (isBusy) return;
    setError(null);
    setSubmitting(true);
    try {
      await resendVerificationEmailFirebase();
      onShowToast('info', 'Verification email resent', `Sent a new verification email to ${pendingVerifyEmail}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend verification email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EEDC] flex flex-col justify-between">
      <header className="sticky top-0 z-30 border-b border-[#C6A04A]/45 bg-[#FAF6EC]/95 backdrop-blur px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
        <BrandLogo size="lg" showTagline onClick={() => onNavigate('landing')} />
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-[#741F36] hover:text-[#087A55] transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch hc-page-enter">
          {/* Left Brand Showcase Panel matching Landing Page */}
          <section className="hidden lg:flex lg:col-span-5 relative overflow-hidden rounded-3xl border-2 border-[#C6A04A] bg-[#087A55] text-white p-8 flex-col justify-between shadow-lg">
            <div
              className="pointer-events-none absolute inset-2.5 rounded-2xl border border-[#C6A04A]/35"
              aria-hidden="true"
            />
            <svg
              viewBox="0 0 360 80"
              className="pointer-events-none absolute right-6 bottom-6 w-64 h-16 opacity-20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M0 44h70l18-28 24 54 20-38 15 12h213"
                stroke="#C6A04A"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <div className="relative z-10 space-y-5">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#741F36] border border-[#C6A04A] shrink-0">
                  <Heart className="h-5 w-5 text-[#F5EEDC]" />
                </span>
                <span className="text-[16px] font-semibold text-[#C6A04A]">
                  HealthConnect Workspace
                </span>
              </div>

              <h2 className="font-display text-[32px] xl:text-[34px] leading-[1.15] font-extrabold text-white">
                Your Health. Your Data.{' '}
                <span className="text-[#C6A04A]">Your Future.</span>
              </h2>

              <p className="text-[16px] leading-[1.6] text-[#F5EEDC]/95">
                Sign in with Google or Email &amp; Password — both connect to the same HealthConnect account and health records.
              </p>
            </div>

            <div className="relative z-10 space-y-3 pt-6 border-t border-[#C6A04A]/35 text-[15px] text-[#F5EEDC]">
              <div className="flex items-center gap-2.5">
                <Stethoscope className="h-4.5 w-4.5 text-[#C6A04A] shrink-0" />
                <span>7 integrated care &amp; emergency tools</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Link2 className="h-4.5 w-4.5 text-[#C6A04A] shrink-0" />
                <span>Unified Google &amp; Email/Password account linking</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Lock className="h-4.5 w-4.5 text-[#C6A04A] shrink-0" />
                <span>Private records isolated to your account</span>
              </div>
            </div>
          </section>

          {/* Right Auth Form Card */}
          <section className="lg:col-span-7 rounded-3xl border border-[#C6A04A]/60 bg-white p-6 sm:p-9 shadow-sm flex flex-col justify-center">
            {!isFirebaseConfigured && step !== 'verify-email' && (
              <div className="mb-5 max-w-md mx-auto w-full rounded-xl border border-[#C6A04A]/55 bg-[#FAF6EC] px-4 py-3 text-[15px] text-[#57534E] flex items-start gap-2.5">
                <Info className="h-5 w-5 text-[#087A55] shrink-0 mt-0.5" />
                <span>
                  <strong className="text-[#1F2421]">Local Browser Mode:</strong> Cloud sync is awaiting Firebase Web App API configuration. Email sign-up stores data privately in this browser.
                </span>
              </div>
            )}

            {step === 'choose' && (
              <div className="space-y-5 max-w-md mx-auto w-full">
                <div className="space-y-1.5">
                  <p className="text-[15px] font-semibold text-[#087A55]">Personal Care Workspace</p>
                  <h1 className="hc-title-page">Welcome Back</h1>
                  <p className="hc-supporting">Choose how you would like to continue.</p>
                </div>

                {error && (
                  <div role="alert" className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[15px] font-medium text-[#741F36] leading-[1.5]">
                    {error}
                  </div>
                )}

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => void handleGoogleSignIn()}
                    disabled={isBusy}
                    className="hc-btn-primary w-full py-3"
                  >
                    <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#FFFFFF"
                        d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.24-.92 2.29-1.96 2.99v2.48h3.17c1.86-1.71 2.93-4.23 2.93-7.24 0-.7-.06-1.37-.24-2.01z"
                      />
                      <path
                        fill="#F5EEDC"
                        d="M12.18 21c2.65 0 4.88-.88 6.51-2.38l-3.17-2.48c-.88.59-2 .94-3.34.94-2.57 0-4.74-1.73-5.52-4.06H3.38v2.56C5 18.79 8.33 21 12.18 21z"
                      />
                      <path
                        fill="#C6A04A"
                        d="M6.66 13.02A5.38 5.38 0 0 1 6.38 11.3c0-.6.1-1.18.28-1.72V7.02H3.38A8.98 8.98 0 0 0 2.4 11.3c0 1.45.35 2.82.98 4.02l3.28-2.3z"
                      />
                      <path
                        fill="#FFFFFF"
                        d="M12.18 5.52c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.05 2.57 14.83 1.6 12.18 1.6 8.33 1.6 5 3.81 3.38 7.02l3.28 2.56c.78-2.33 2.95-4.06 5.52-4.06z"
                      />
                    </svg>
                    <span>{googleLoading ? 'Signing in with Google...' : 'Continue with Google'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openStep('signin')}
                    disabled={isBusy}
                    className="hc-btn-cream w-full py-3"
                  >
                    Sign In with Email
                  </button>

                  <button
                    type="button"
                    onClick={() => openStep('signup')}
                    disabled={isBusy}
                    className="hc-btn-secondary w-full py-3"
                  >
                    Create New Account
                  </button>

                  {!isFirebaseConfigured && (
                    <button
                      type="button"
                      onClick={onDemoLogin}
                      disabled={isBusy}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#741F36]/45 bg-[#741F36]/10 px-5 py-3 text-[16px] font-semibold text-[#741F36] hover:bg-[#741F36]/15 transition-colors"
                    >
                      <ShieldCheck className="h-4.5 w-4.5 shrink-0" />
                      <span>Explore Demo Account</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {step === 'signin' && (
              <div className="space-y-5 max-w-md mx-auto w-full">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => openStep('choose')}
                    className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#741F36] hover:text-[#087A55]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    All sign-in options
                  </button>
                  <h1 className="hc-title-page">Sign In</h1>
                  <p className="hc-supporting">Enter your email and HealthConnect password.</p>
                </div>

                {error && (
                  <div role="alert" className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[15px] font-medium text-[#741F36] leading-[1.5]">
                    {error}
                  </div>
                )}

                <form onSubmit={(e) => void handleSignInSubmit(e)} className="space-y-4">
                  <div>
                    <label htmlFor="signin-email" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                      Email Address
                    </label>
                    <input
                      id="signin-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="hc-input"
                    />
                  </div>

                  <div>
                    <label htmlFor="signin-password" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="signin-password"
                        type={showSignInPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        autoComplete="current-password"
                        className="hc-input pr-12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignInPassword((v) => !v)}
                        aria-label={showSignInPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#57534E] hover:text-[#1F2421]"
                      >
                        {showSignInPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="hc-btn-primary w-full py-3"
                  >
                    {submitting ? 'Signing In...' : 'Sign In'}
                  </button>
                </form>

                <div className="flex items-center justify-between text-[15px] text-[#57534E] pt-1">
                  <button
                    type="button"
                    onClick={() => openStep('forgot-password')}
                    className="font-medium hover:text-[#087A55]"
                  >
                    Forgot password?
                  </button>
                  <button
                    type="button"
                    onClick={() => openStep('signup')}
                    className="font-semibold text-[#087A55] hover:underline"
                  >
                    Create an account
                  </button>
                </div>
              </div>
            )}

            {step === 'signup' && (
              <div className="space-y-4 max-w-lg mx-auto w-full">
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => openStep('choose')}
                    className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#741F36] hover:text-[#087A55]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    All sign-in options
                  </button>
                  <h1 className="hc-title-page">Create Account</h1>
                  <p className="hc-supporting">
                    Already use Google with this email? Entering it here lets you link a HealthConnect password without creating a duplicate account.
                  </p>
                </div>

                {error && (
                  <div role="alert" className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[15px] font-medium text-[#741F36] leading-[1.5]">
                    {error}
                  </div>
                )}

                <form onSubmit={(e) => void handleSignUpSubmit(e)} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="signup-name" className="block text-[16px] font-semibold text-[#1F2421] mb-1">
                        Full Name
                      </label>
                      <input
                        id="signup-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        autoComplete="name"
                        className="hc-input"
                      />
                    </div>
                    <div>
                      <label htmlFor="signup-email" className="block text-[16px] font-semibold text-[#1F2421] mb-1">
                        Email Address
                      </label>
                      <input
                        id="signup-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="hc-input"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="signup-password" className="block text-[16px] font-semibold text-[#1F2421] mb-1">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="signup-password"
                          type={showSignUpPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Min 8 chars"
                          autoComplete="new-password"
                          className="hc-input pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignUpPassword((v) => !v)}
                          aria-label={showSignUpPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#57534E] hover:text-[#1F2421]"
                        >
                          {showSignUpPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="signup-confirm" className="block text-[16px] font-semibold text-[#1F2421] mb-1">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <input
                          id="signup-confirm"
                          type={showConfirmPassword ? 'text' : 'password'}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter"
                          autoComplete="new-password"
                          className="hc-input pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((v) => !v)}
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#57534E] hover:text-[#1F2421]"
                        >
                          {showConfirmPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {password.length > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5" aria-hidden="true">
                        {[1, 2, 3, 4].map((idx) => (
                          <div
                            key={idx}
                            className={`h-1.5 flex-1 rounded-full transition-colors ${
                              idx <= strength.score ? strength.colorClass : 'bg-[#E5DCC5]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[14px] text-[#57534E]">
                        Password strength: <span className="font-semibold text-[#1F2421]">{strength.label}</span>
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="signup-gender" className="block text-[15px] font-semibold text-[#1F2421] mb-1">
                        Gender <span className="text-[#57534E] font-normal">(Optional)</span>
                      </label>
                      <select
                        id="signup-gender"
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="hc-input"
                      >
                        <option value="">Select</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Non-binary">Non-binary</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="signup-age" className="block text-[15px] font-semibold text-[#1F2421] mb-1">
                        Age <span className="text-[#57534E] font-normal">(Optional)</span>
                      </label>
                      <input
                        id="signup-age"
                        type="number"
                        min={0}
                        max={120}
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="Years"
                        className="hc-input font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label htmlFor="signup-phone" className="block text-[15px] font-semibold text-[#1F2421] mb-1">
                        Phone <span className="text-[#57534E] font-normal">(Optional)</span>
                      </label>
                      <input
                        id="signup-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 ..."
                        className="hc-input font-mono-tabular"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 rounded-xl border border-[#C6A04A]/50 bg-[#FAF6EC] p-3.5 text-[15px] leading-[1.5] text-[#57534E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={consentAccepted}
                      onChange={(e) => setConsentAccepted(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-[#C6A04A] text-[#087A55] focus:ring-[#087A55]"
                    />
                    <span>
                      I consent to storing my health records securely and understand HealthConnect provides educational support, not medical diagnosis.{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onNavigate('privacy');
                        }}
                        className="text-[#741F36] font-semibold underline"
                      >
                        Privacy Policy
                      </button>
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={isBusy}
                    className="hc-btn-primary w-full py-3"
                  >
                    {submitting ? 'Creating Account...' : 'Sign Up'}
                  </button>
                </form>

                <p className="text-center text-[15px] text-[#57534E]">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => openStep('signin')}
                    className="font-semibold text-[#087A55] hover:underline"
                  >
                    Sign In
                  </button>
                </p>
              </div>
            )}

            {/* Scenario B: Google returned auth/account-exists-with-different-credential */}
            {step === 'link-google' && pendingGoogleLink && (
              <div className="space-y-5 max-w-md mx-auto w-full">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => openStep('choose')}
                    className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#741F36] hover:text-[#087A55]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to sign-in options
                  </button>
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#087A55]/10 border border-[#C6A04A]/50 text-[#087A55]">
                    <Link2 className="h-5.5 w-5.5" />
                  </div>
                  <h1 className="hc-title-page">Link Google Account</h1>
                  <p className="hc-supporting">
                    {infoMessage ||
                      'This email already has an account. Please sign in using your existing password to link Google.'}
                  </p>
                </div>

                {error && (
                  <div role="alert" className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[15px] font-medium text-[#741F36] leading-[1.5]">
                    {error}
                  </div>
                )}

                <form onSubmit={(e) => void handleConfirmGoogleLinkSubmit(e)} className="space-y-4">
                  <div>
                    <label htmlFor="link-google-email" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                      Existing Account Email
                    </label>
                    <input
                      id="link-google-email"
                      type="email"
                      value={pendingGoogleLink.email}
                      disabled={Boolean(pendingGoogleLink.email)}
                      onChange={(e) =>
                        setPendingGoogleLink((prev) => (prev ? { ...prev, email: e.target.value } : prev))
                      }
                      className="hc-input"
                    />
                  </div>

                  <div>
                    <label htmlFor="link-google-password" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                      Existing HealthConnect Password
                    </label>
                    <div className="relative">
                      <input
                        id="link-google-password"
                        type={showLinkPassword ? 'text' : 'password'}
                        required
                        value={linkPasswordInput}
                        onChange={(e) => setLinkPasswordInput(e.target.value)}
                        placeholder="Enter your password to verify ownership"
                        autoComplete="current-password"
                        className="hc-input pr-12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLinkPassword((v) => !v)}
                        aria-label={showLinkPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#57534E] hover:text-[#1F2421]"
                      >
                        {showLinkPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>

                  <button type="submit" disabled={isBusy} className="hc-btn-primary w-full py-3">
                    {submitting ? 'Verifying & Linking...' : 'Verify Password & Link Google'}
                  </button>
                </form>

                <div className="rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] p-3.5 text-[15px] text-[#57534E] flex items-start gap-2.5">
                  <CheckCircle2 className="h-4.5 w-4.5 text-[#087A55] shrink-0 mt-0.5" />
                  <span>Your existing account ID, profile details, and health records will remain unchanged.</span>
                </div>
              </div>
            )}

            {/* Scenario A: Sign-Up email already exists (e.g. Google user adding Email/Password) */}
            {step === 'link-password' && pendingPasswordLink && (
              <div className="space-y-5 max-w-md mx-auto w-full">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => openStep('signup')}
                    className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#741F36] hover:text-[#087A55]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Sign Up
                  </button>
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#087A55]/10 border border-[#C6A04A]/50 text-[#087A55]">
                    <Link2 className="h-5.5 w-5.5" />
                  </div>
                  <h1 className="hc-title-page">Link Email &amp; Password</h1>
                  <p className="hc-supporting">
                    {infoMessage ||
                      'This email already has an account. Please sign in using your existing method to link accounts.'}
                  </p>
                </div>

                <div className="rounded-xl border border-[#C6A04A]/50 bg-[#FAF6EC] p-4 text-[15px] space-y-1">
                  <p className="font-semibold text-[#1F2421]">{pendingPasswordLink.email}</p>
                  <p className="text-[#57534E]">
                    Verify ownership of this account to securely attach your new HealthConnect password and profile details without creating a duplicate account.
                  </p>
                </div>

                {error && (
                  <div role="alert" className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[15px] font-medium text-[#741F36] leading-[1.5]">
                    {error}
                  </div>
                )}

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => void handleVerifyGoogleAndLinkPassword()}
                    disabled={isBusy}
                    className="hc-btn-primary w-full py-3"
                  >
                    {googleLoading ? 'Verifying with Google...' : 'Sign In with Google & Link Password'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(pendingPasswordLink.email);
                      setPassword('');
                      openStep('signin');
                    }}
                    disabled={isBusy}
                    className="hc-btn-cream w-full py-3"
                  >
                    Sign In with Existing Password
                  </button>
                </div>
              </div>
            )}

            {step === 'forgot-password' && (
              <div className="space-y-5 max-w-md mx-auto w-full">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => openStep('signin')}
                    className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#741F36] hover:text-[#087A55]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Sign In
                  </button>
                  <h1 className="hc-title-page">Reset Password</h1>
                  <p className="hc-supporting">
                    {isFirebaseConfigured
                      ? 'Enter your account email to receive a reset link.'
                      : 'Enter your local account email and a new password.'}
                  </p>
                </div>

                {error && (
                  <div role="alert" className="rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[15px] font-medium text-[#741F36] leading-[1.5]">
                    {error}
                  </div>
                )}

                {resetSent ? (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-[#087A55]/40 bg-[#087A55]/10 p-4 text-[16px] leading-[1.55] text-[#1F2421]">
                      {isFirebaseConfigured
                        ? <>Password reset instructions have been sent to <span className="font-semibold">{email}</span>.</>
                        : <>Password updated for <span className="font-semibold">{email}</span>. You can now sign in.</>}
                    </div>
                    <button
                      type="button"
                      onClick={() => openStep('signin')}
                      className="hc-btn-primary w-full py-3"
                    >
                      Return to Sign In
                    </button>
                  </div>
                ) : (
                  <form onSubmit={(e) => void handleForgotSubmit(e)} className="space-y-4">
                    <div>
                      <label htmlFor="reset-email" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                        Email Address
                      </label>
                      <input
                        id="reset-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="hc-input"
                      />
                    </div>
                    {!isFirebaseConfigured && (
                      <div>
                        <label htmlFor="reset-new-password" className="block text-[16px] font-semibold text-[#1F2421] mb-1.5">
                          New Password
                        </label>
                        <input
                          id="reset-new-password"
                          type="password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimum 8 characters"
                          className="hc-input"
                        />
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={isBusy}
                      className="hc-btn-primary w-full py-3"
                    >
                      {submitting
                        ? 'Processing...'
                        : isFirebaseConfigured
                          ? 'Send Reset Email'
                          : 'Update Local Password'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {step === 'verify-email' && (
              <div className="space-y-5 max-w-md mx-auto w-full text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#087A55]/10 border border-[#C6A04A]/45 text-[#087A55]">
                  <MailCheck className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="hc-title-page">Verify Your Email</h1>
                  <p className="hc-supporting">
                    We sent a verification link to <span className="font-semibold text-[#1F2421]">{pendingVerifyEmail}</span>.
                  </p>
                </div>

                {error && (
                  <div role="alert" className="text-left rounded-xl border border-[#741F36]/40 bg-[#741F36]/10 px-4 py-3 text-[15px] font-medium text-[#741F36] leading-[1.5]">
                    {error}
                  </div>
                )}

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => void handleCheckVerification()}
                    disabled={isBusy}
                    className="hc-btn-primary w-full py-3"
                  >
                    {submitting ? 'Checking...' : 'I Verified My Email'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleResendVerification()}
                    disabled={isBusy}
                    className="hc-btn-cream w-full py-3"
                  >
                    Resend Verification Email
                  </button>
                  <button
                    type="button"
                    onClick={() => openStep('choose')}
                    className="w-full text-[15px] font-semibold text-[#741F36] hover:underline pt-1"
                  >
                    Back to sign-in options
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
