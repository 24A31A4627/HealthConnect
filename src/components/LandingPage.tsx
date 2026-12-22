import React, { useState } from 'react';
import {
  ArrowRight,
  Droplets,
  Heart,
  Home,
  LayoutGrid,
  Lock,
  Menu,
  Moon,
  PhoneCall,
  Rocket,
  ShieldCheck,
  TrendingUp,
  User,
  X,
  Zap,
} from 'lucide-react';
import type { AppRoute } from '../types/health';
import { BrandLogo } from './CommonUI';

interface LandingPageProps {
  isAuthenticated: boolean;
  onNavigate: (route: AppRoute) => void;
  onDemoLogin: (targetRoute?: AppRoute) => void;
  onShowToast: (type: 'success' | 'error' | 'info', title: string, message?: string) => void;
}

function ModuleVisual({ route }: { route: AppRoute }) {
  switch (route) {
    case 'symptoms':
      return (
        <div className="h-14 w-14 rounded-full bg-[#F5EEDC] border border-[#C6A04A]/50 flex items-center justify-center shadow-2xs">
          <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
            <path
              d="M15 11v9a9 9 0 0 0 18 0v-9"
              stroke="#087A55"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path d="M13 11h4M31 11h4" stroke="#741F36" strokeWidth="2.8" strokeLinecap="round" />
            <path
              d="M24 29v5a6 6 0 0 0 12 0v-3"
              stroke="#087A55"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle cx="36" cy="28" r="3.5" fill="#C6A04A" stroke="#741F36" strokeWidth="1.8" />
          </svg>
        </div>
      );
    case 'wellness':
      return (
        <div className="h-14 w-14 rounded-full bg-[#741F36]/10 border border-[#C6A04A]/50 flex items-center justify-center shadow-2xs">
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
        <div className="h-14 w-14 rounded-full bg-[#087A55]/12 border border-[#C6A04A]/50 flex items-center justify-center shadow-2xs">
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
        <div className="h-14 w-14 rounded-full bg-[#741F36]/12 border border-[#741F36]/30 flex items-center justify-center shadow-2xs">
          <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" aria-hidden="true">
            <path
              d="M24 10v4M13.5 14.5l2.8 2.8M34.5 14.5l-2.8 2.8"
              stroke="#741F36"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M17 31v-7a7 7 0 0 1 14 0v7H17Z"
              fill="#741F36"
              stroke="#C6A04A"
              strokeWidth="1.8"
            />
            <rect x="13" y="31" width="22" height="5" rx="2" fill="#087A55" />
            <circle cx="24" cy="24" r="2.2" fill="#F5EEDC" />
          </svg>
        </div>
      );
    case 'patterns':
      return (
        <div className="h-14 w-14 rounded-full bg-[#087A55]/12 border border-[#C6A04A]/50 flex items-center justify-center shadow-2xs">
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
            <path
              d="M31 11h4.5v4.5"
              stroke="#741F36"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      );
    case 'prescriptions':
      return (
        <div className="h-14 w-14 rounded-full bg-[#F5EEDC] border border-[#C6A04A]/55 flex items-center justify-center shadow-2xs">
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
    default:
      return (
        <div className="h-14 w-14 rounded-full bg-[#087A55]/12 border border-[#C6A04A]/50 flex items-center justify-center shadow-2xs">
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
  }
}

const HEALTH_MODULES: Array<{
  num: string;
  route: AppRoute;
  title: string;
  description: string;
  urgent?: boolean;
}> = [
  {
    num: '01',
    route: 'symptoms',
    title: 'Symptom & Risk Checker',
    description: 'Check symptoms and understand urgency.',
  },
  {
    num: '02',
    route: 'wellness',
    title: 'Mental Wellness',
    description: 'Track mood, stress and get support.',
  },
  {
    num: '03',
    route: 'fact-checker',
    title: 'Health Fact Checker',
    description: 'Verify health claims and myths.',
  },
  {
    num: '04',
    route: 'emergency',
    title: 'Emergency Assistance',
    description: 'Call 112 / 911 & find nearby hospitals.',
    urgent: true,
  },
  {
    num: '05',
    route: 'patterns',
    title: 'Health Pattern Detective',
    description: 'Find patterns in your health data.',
  },
  {
    num: '06',
    route: 'prescriptions',
    title: 'Prescription Assistant',
    description: 'Read medicine details from prescriptions.',
  },
  {
    num: '07',
    route: 'doctor-visit',
    title: 'Doctor Visit Preparation',
    description: 'Prepare your visit with a checklist.',
  },
];

const BENEFITS = [
  {
    title: 'Safety-First Design',
    description: 'Your data, your control',
    icon: ShieldCheck,
    accent: false,
  },
  {
    title: 'Zero-Delay Care',
    description: 'Emergency access in one tap',
    icon: Zap,
    accent: true,
  },
  {
    title: 'Smarter Insights',
    description: 'Understand your health better',
    icon: TrendingUp,
    accent: false,
  },
  {
    title: 'Complete Privacy',
    description: 'Your information is secure',
    icon: Lock,
    accent: false,
  },
];

export function LandingPage({
  isAuthenticated,
  onNavigate,
  onDemoLogin,
  onShowToast,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSent, setContactSent] = useState(false);

  const handleModuleOpen = (route: AppRoute) => {
    if (isAuthenticated) {
      onNavigate(route);
    } else {
      onDemoLogin(route);
    }
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !contactName.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim()) ||
      contactMessage.trim().length < 10
    ) {
      onShowToast(
        'error',
        'Please complete all fields',
        'Enter your name, a valid email, and at least 10 characters.',
      );
      return;
    }
    setContactSent(true);
    setContactName('');
    setContactEmail('');
    setContactMessage('');
    onShowToast('success', 'Message received', 'Thank you for contacting HealthConnect.');
  };

  return (
    <div className="min-h-screen bg-[#F5EEDC] text-[#1F2421]">
      {/* 1 & 2. UNIFIED HERO HEADER + FULL-WIDTH REFERENCE HERO SECTION */}
      <section
        id="home"
        className="relative w-full overflow-hidden bg-[#F5EEDC] lg:min-h-[410px] xl:min-h-[436px] flex flex-col justify-between"
      >
        {/* Full-bleed Extracted Reference Hero Background */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <img
            src="/src/assets/images/hero_reference_final.jpg"
            alt=""
            className="h-full w-full object-cover object-[62%_center]"
          />
          {/* Subtle Cream atmospheric blend on left for crisp readability & sweeping bottom Emerald/Gold/Cream waves */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#F5EEDC]/70 via-[#F5EEDC]/15 to-transparent" />
          <svg
            viewBox="0 0 1440 520"
            preserveAspectRatio="none"
            className="absolute bottom-0 left-0 w-full h-[105px] sm:h-[125px]"
          >
            <defs>
              <linearGradient id="heroWaveEmerald" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#087A55" stopOpacity="0.16" />
                <stop offset="55%" stopColor="#C6A04A" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#087A55" stopOpacity="0.28" />
              </linearGradient>
            </defs>
            <path
              d="M0,44 C280,10 580,82 920,38 C1170,6 1320,-4 1440,18 L1440,120 L0,120 Z"
              transform="translate(0,400)"
              fill="url(#heroWaveEmerald)"
            />
            <path
              d="M0,68 C310,40 630,94 980,56 C1200,32 1340,26 1440,44 L1440,120 L0,120 Z"
              transform="translate(0,400)"
              fill="#F5EEDC"
            />
            <path
              d="M0,68 C310,40 630,94 980,56 C1200,32 1340,26 1440,44"
              transform="translate(0,400)"
              fill="none"
              stroke="#C6A04A"
              strokeOpacity="0.45"
              strokeWidth="2"
            />
          </svg>
        </div>

        {/* Desktop Transparent Doctor Cutout — Head anchored inside navbar band beside Contact & left of Login/Get Started */}
        <div className="pointer-events-none absolute inset-0 w-full z-30 hidden lg:block">
          <img
            src="/src/assets/images/hero_doctor_cutout.png"
            alt="Smiling doctor in white lab coat holding a digital health tablet"
            referrerPolicy="no-referrer"
            className="absolute top-[12px] xl:top-[10px] bottom-0 h-[calc(100%-12px)] xl:h-[calc(100%-10px)] w-auto lg:right-[165px] xl:right-[210px] object-contain object-bottom select-none drop-shadow-[0_14px_24px_rgba(31,36,33,0.12)]"
          />

          {/* 3. HEALTH HIGHLIGHTS — Floating staggered mini-cards to the right of the doctor, below Login/Get Started */}
          <div className="flex flex-col gap-3 absolute right-5 lg:right-7 xl:right-9 top-[98px] xl:top-[104px] w-[205px] xl:w-[225px]">
            {/* Card 1: Good Health */}
            <div className="rounded-2xl border border-[#C6A04A]/55 bg-white/95 backdrop-blur-xs px-4 py-3 shadow-[0_10px_24px_rgba(31,36,33,0.08)] flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#741F36]/12 text-[#741F36] shrink-0">
                  <Heart className="h-5 w-5 fill-[#741F36]" />
                </span>
                <div className="leading-tight">
                  <p className="text-[13px] font-bold text-[#1F2421]">Good Health</p>
                  <p className="text-[12px] text-[#57534E] font-medium">Keep going!</p>
                </div>
              </div>
              <svg viewBox="0 0 38 18" className="w-9 h-4 shrink-0" fill="none" aria-hidden="true">
                <path
                  d="M2 15l8-5 5 2 8-6 4 2 9-6"
                  stroke="#087A55"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Card 2: Hydration */}
            <div className="-ml-5 mr-5 rounded-2xl border border-[#C6A04A]/55 bg-white/95 backdrop-blur-xs px-4 py-3 shadow-[0_10px_24px_rgba(31,36,33,0.08)] flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#087A55]/12 text-[#087A55] shrink-0">
                <Droplets className="h-5 w-5 fill-[#087A55]" />
              </span>
              <div className="leading-tight">
                <p className="text-[12px] text-[#57534E] font-medium">Hydration</p>
                <p className="text-[16px] font-extrabold text-[#1F2421] tabular-nums">
                  72% <span className="text-[12px] text-[#087A55] font-semibold ml-1">↑ +5%</span>
                </p>
              </div>
            </div>

            {/* Card 3: Sleep */}
            <div className="ml-2 rounded-2xl border border-[#C6A04A]/55 bg-white/95 backdrop-blur-xs px-4 py-3 shadow-[0_10px_24px_rgba(31,36,33,0.08)] flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5EEDC] text-[#741F36] border border-[#C6A04A]/45 shrink-0">
                <Moon className="h-5 w-5 fill-[#741F36]" />
              </span>
              <div className="leading-tight">
                <p className="text-[12px] text-[#57534E] font-medium">Sleep</p>
                <p className="text-[16px] font-extrabold text-[#1F2421] tabular-nums">
                  7.5 hrs <span className="text-[12px] text-[#087A55] font-semibold ml-1">↑ +0.5h</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 1. NAVBAR BAR (Translucent top strip across Hero; Contact sits left of Doctor, Login & Get Started sit right of Doctor) */}
        <header className="relative z-20 w-full border-b border-[#C6A04A]/35 bg-[#FAF6EC]/75 backdrop-blur-sm">
          <div className="flex w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-7 xl:px-9 h-20">
            <BrandLogo
              size="lg"
              showTagline
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            />

            <nav className="hidden lg:flex items-center gap-4 xl:gap-7 text-[17px] font-semibold text-[#57534E] lg:ml-auto lg:mr-[215px] xl:mr-[280px]">
              <a
                href="#home"
                className="inline-flex items-center gap-1.5 text-[#087A55] border-b-2 border-[#087A55] pb-1 whitespace-nowrap shrink-0"
              >
                <Home className="h-4 w-4" />
                Home
              </a>
              <a
                href="#features"
                className="hover:text-[#087A55] transition-colors pb-1 whitespace-nowrap shrink-0"
              >
                Features
              </a>
              <a
                href="#about"
                className="hover:text-[#087A55] transition-colors pb-1 whitespace-nowrap shrink-0"
              >
                About
              </a>
              <button
                type="button"
                onClick={() => {
                  setContactSent(false);
                  setContactOpen(true);
                }}
                className="hover:text-[#087A55] transition-colors pb-1 whitespace-nowrap shrink-0"
              >
                Contact
              </button>
            </nav>

            <div className="hidden lg:flex items-center gap-3 shrink-0 relative z-40">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#087A55] px-6 py-2.5 text-[16px] font-semibold text-white hover:bg-[#066345] transition-colors whitespace-nowrap shrink-0 shadow-xs"
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#C6A04A] bg-white px-5 py-2.5 text-[16px] font-semibold text-[#741F36] hover:bg-[#FAF6EC] transition-colors whitespace-nowrap shrink-0"
                  >
                    <User className="h-4 w-4" />
                    Login
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('signup')}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#087A55] px-6 py-2.5 text-[16px] font-semibold text-white hover:bg-[#066345] transition-colors whitespace-nowrap shrink-0 shadow-xs"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="lg:hidden rounded-lg p-2.5 text-[#087A55] hover:bg-white/60"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>

          {mobileMenuOpen && (
            <div className="lg:hidden border-t border-[#C6A04A]/40 bg-[#F5EEDC] px-5 py-4 space-y-3 shadow-lg">
              <div className="flex flex-col space-y-2 text-[17px] font-semibold text-[#1F2421]">
                <a href="#home" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[#087A55]">
                  Home
                </a>
                <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                  Features
                </a>
                <a href="#about" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                  About
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setContactSent(false);
                    setContactOpen(true);
                  }}
                  className="py-1.5 text-left"
                >
                  Contact
                </button>
              </div>
              <div className="pt-3 border-t border-[#C6A04A]/35 flex flex-col sm:flex-row gap-2.5">
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('dashboard');
                    }}
                    className="w-full rounded-xl bg-[#087A55] py-3 text-[16px] font-semibold text-white"
                  >
                    Open Dashboard
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onNavigate('login');
                      }}
                      className="w-full rounded-xl border border-[#C6A04A] bg-white py-3 text-[16px] font-semibold text-[#741F36]"
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onNavigate('signup');
                      }}
                      className="w-full rounded-xl bg-[#087A55] py-3 text-[16px] font-semibold text-white"
                    >
                      Get Started
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </header>

        {/* 2. HERO MAIN CONTENT */}
        <div className="relative z-20 w-full px-4 sm:px-6 lg:px-7 xl:px-9 pt-6 pb-8 lg:pt-7 lg:pb-10">
          <div className="max-w-full lg:max-w-[53%] xl:max-w-[56%] 2xl:max-w-[58%] space-y-5">
            <h1 className="font-display text-[38px] sm:text-[48px] lg:text-[50px] xl:text-[56px] font-extrabold tracking-tight text-[#1F2421] leading-[1.06]">
              Your Health. Your Data.{' '}
              <span className="text-[#087A55]">Your Future.</span>
            </h1>

            <p className="text-[17px] sm:text-[18.5px] text-[#57534E] leading-[1.55]">
              Experience smarter healthcare with AI-powered health insights, wellness support and personalized care.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => (isAuthenticated ? onNavigate('dashboard') : onNavigate('signup'))}
                className="inline-flex items-center gap-2.5 rounded-xl bg-[#087A55] px-8 py-3.5 text-[17px] font-semibold text-white shadow-sm hover:bg-[#066345] transition-colors whitespace-nowrap shrink-0"
              >
                <Rocket className="h-5 w-5" />
                Get Started
                <ArrowRight className="h-5 w-5" />
              </button>
              <a
                href="#features"
                className="inline-flex items-center gap-2.5 rounded-xl border border-[#C6A04A] bg-white px-7 py-3.5 text-[17px] font-semibold text-[#1F2421] hover:bg-[#F5EEDC]/60 transition-colors whitespace-nowrap shrink-0 shadow-2xs"
              >
                <LayoutGrid className="h-5 w-5 text-[#087A55]" />
                Explore Features
              </a>
            </div>

            {/* Three inline trust markers */}
            <div className="pt-3 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#C6A04A]/35">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087A55] text-white shrink-0 shadow-2xs">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div className="leading-tight">
                  <p className="text-[15px] font-bold text-[#1F2421]">7 Integrated</p>
                  <p className="text-sm text-[#57534E]">Care Tools</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#087A55] text-white shrink-0 shadow-2xs">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div className="leading-tight">
                  <p className="text-[15px] font-bold text-[#1F2421]">Safety-First</p>
                  <p className="text-sm text-[#57534E]">AI Guidance</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleModuleOpen('emergency')}
                className="flex items-center gap-3 text-left group"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#741F36] text-white shrink-0 shadow-2xs group-hover:scale-105 transition-transform">
                  <PhoneCall className="h-5 w-5" />
                </span>
                <div className="leading-tight">
                  <p className="text-[15px] font-bold text-[#741F36] group-hover:underline">112 / 911</p>
                  <p className="text-sm text-[#57534E]">Emergency Access</p>
                </div>
              </button>
            </div>
          </div>

          {/* Mobile/Tablet Responsive Cutout + Mini-Card Stack (< lg) */}
          <div className="lg:hidden mt-6 flex flex-col items-center">
            <img
              src="/src/assets/images/hero_doctor_cutout.png"
              alt="Smiling doctor in white lab coat holding a digital health tablet"
              referrerPolicy="no-referrer"
              className="w-[290px] sm:w-[350px] h-auto object-contain select-none pointer-events-none drop-shadow-[0_14px_24px_rgba(31,36,33,0.12)]"
            />
            <div className="grid grid-cols-3 auto-rows-fr gap-2.5 w-full pt-3">
              <div className="h-full min-h-[58px] rounded-xl border border-[#C6A04A]/55 bg-white px-2.5 py-2 shadow-xs flex items-center gap-2">
                <Heart className="h-4 w-4 text-[#741F36] fill-[#741F36] shrink-0" />
                <div className="leading-tight min-w-0">
                  <p className="text-[11px] font-bold text-[#1F2421] truncate">Good Health</p>
                  <p className="text-[10px] text-[#087A55] font-semibold">Keep going!</p>
                </div>
              </div>
              <div className="h-full min-h-[58px] rounded-xl border border-[#C6A04A]/55 bg-white px-2.5 py-2 shadow-xs flex items-center gap-2">
                <Droplets className="h-4 w-4 text-[#087A55] fill-[#087A55] shrink-0" />
                <div className="leading-tight min-w-0">
                  <p className="text-[10px] text-[#57534E] truncate">Hydration</p>
                  <p className="text-[11px] font-bold text-[#1F2421] tabular-nums">72%</p>
                </div>
              </div>
              <div className="h-full min-h-[58px] rounded-xl border border-[#C6A04A]/55 bg-white px-2.5 py-2 shadow-xs flex items-center gap-2">
                <Moon className="h-4 w-4 text-[#741F36] fill-[#741F36] shrink-0" />
                <div className="leading-tight min-w-0">
                  <p className="text-[10px] text-[#57534E] truncate">Sleep</p>
                  <p className="text-[11px] font-bold text-[#1F2421] tabular-nums">7.5 hrs</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SEVEN HEALTHCARE MODULES */}
      <section id="features" className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-6 pb-8 lg:pt-8 lg:pb-10">
        <div className="text-center max-w-2xl mx-auto space-y-1.5">
          <h2 className="font-display text-[32px] sm:text-[36px] font-extrabold tracking-tight text-[#1F2421] leading-tight">
            Seven <span className="text-[#087A55]">Healthcare Modules</span>
          </h2>
          <p className="text-[17px] sm:text-[18px] text-[#57534E] font-medium">
            Every essential health workflow in one connected platform
          </p>
        </div>

        <div
          data-testid="landing-seven-feature-grid"
          className="mt-10 grid grid-cols-1 auto-rows-[256px] sm:grid-cols-2 sm:auto-rows-[264px] lg:grid-cols-8 lg:auto-rows-[272px] gap-x-5 gap-y-7"
        >
          {HEALTH_MODULES.map((mod, idx) => (
            <div
              key={mod.route}
              className={`min-w-0 h-full ${
                idx === 4 ? 'lg:col-start-2 lg:col-span-2' : 'lg:col-span-2'
              }`}
            >
              <button
                type="button"
                onClick={() => handleModuleOpen(mod.route)}
                className="group relative box-border w-full h-full min-w-0 text-center rounded-2xl border border-[#C6A04A]/60 bg-white pt-7 pb-5 px-5 flex flex-col items-center shadow-xs hover:border-[#087A55] hover:shadow-md transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55]"
              >
                {/* Top centered module index badge matching reference screenshot */}
                <span
                  className={`absolute -top-3 left-1/2 -translate-x-1/2 rounded-full border border-[#C6A04A] px-2.5 py-0.5 text-xs font-bold tabular-nums shadow-xs ${
                    mod.urgent ? 'bg-[#741F36] text-white' : 'bg-[#087A55] text-white'
                  }`}
                >
                  {mod.num}
                </span>

                <div className="flex flex-col items-center space-y-2.5 w-full">
                  <ModuleVisual route={mod.route} />
                  <h3 className="font-display text-[17px] font-bold text-[#1F2421] leading-snug min-h-[2.75rem] flex items-center justify-center line-clamp-2">
                    {mod.title}
                  </h3>
                  <p className="text-[14px] text-[#57534E] leading-snug min-h-[2.5rem] line-clamp-2">
                    {mod.description}
                  </p>
                </div>

                <span className="mt-auto pt-3 w-full flex justify-center">
                  <span
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-1.5 text-[14px] font-semibold transition-colors ${
                      mod.urgent
                        ? 'border-[#741F36]/45 text-[#741F36] group-hover:bg-[#741F36] group-hover:text-white'
                        : 'border-[#C6A04A]/65 text-[#087A55] group-hover:bg-[#087A55] group-hover:text-white'
                    }`}
                  >
                    Open Tool
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 5. WHY CHOOSE HEALTHCONNECT? */}
      <section id="about" className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 pb-7 lg:pb-8">
        <div className="rounded-2xl border border-[#C6A04A]/65 bg-gradient-to-r from-white via-[#FAF6EC] to-white px-6 py-6 sm:px-8 sm:py-7 shadow-sm flex flex-col xl:flex-row xl:items-center gap-6">
          <div className="xl:w-[240px] shrink-0">
            <h2 className="font-display text-[28px] sm:text-[32px] font-extrabold tracking-tight text-[#1F2421] leading-tight">
              Why Choose <span className="text-[#087A55] xl:block">HealthConnect?</span>
            </h2>
          </div>

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 auto-rows-fr gap-5 xl:border-l xl:border-[#C6A04A]/45 xl:pl-7">
            {BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="h-full min-h-[60px] flex items-center gap-3.5">
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#C6A04A]/45 shrink-0 shadow-2xs ${
                      item.accent
                        ? 'bg-[#741F36] text-white'
                        : 'bg-[#087A55] text-white'
                    }`}
                  >
                    <Icon className="h-5.5 w-5.5" />
                  </span>
                  <div className="leading-snug">
                    <h3 className="font-display text-[17px] font-bold text-[#1F2421]">{item.title}</h3>
                    <p className="text-[14px] text-[#57534E] mt-0.5">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. CREATE WORKSPACE SECTION (Balanced full-width visual presence) */}
      <section className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 pb-8 lg:pb-10">
        <div className="relative overflow-hidden rounded-3xl border-2 border-[#C6A04A] bg-[#087A55] text-white px-6 py-9 sm:px-10 sm:py-11 lg:px-12 shadow-lg">
          {/* Subtle inner Gold hairline frame */}
          <div
            className="pointer-events-none absolute inset-2.5 rounded-2xl border border-[#C6A04A]/35"
            aria-hidden="true"
          />

          {/* Decorative subtle Gold ECG waveform watermark across top-right */}
          <svg
            viewBox="0 0 360 80"
            className="hidden lg:block absolute right-10 top-4 w-72 h-20 opacity-20 pointer-events-none"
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

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Side: Strong Headline, Concise Subtitle & 3 Inline Gold Highlights */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#741F36] border border-[#C6A04A] shadow-xs shrink-0">
                  <Heart className="h-5.5 w-5.5 text-[#F5EEDC]" />
                </span>
                <span className="h-px w-12 bg-[#C6A04A]/80" aria-hidden="true" />
                <span className="text-[15px] font-semibold tracking-wide text-[#C6A04A]">
                  HealthConnect Workspace
                </span>
              </div>

              <h2 className="font-display text-[28px] sm:text-[34px] lg:text-[38px] font-extrabold text-white leading-[1.15] tracking-tight">
                Take organized, informed steps toward better health.
              </h2>

              <p className="text-[17px] sm:text-[18px] text-[#F5EEDC]/95 leading-relaxed max-w-2xl">
                Create your free workspace and explore all features today.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-[15px] font-medium text-[#F5EEDC]">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4.5 w-4.5 text-[#C6A04A]" />
                  Safety-First Guidance
                </span>
                <span className="inline-flex items-center gap-2">
                  <LayoutGrid className="h-4.5 w-4.5 text-[#C6A04A]" />
                  All 7 Care Modules
                </span>
                <span className="inline-flex items-center gap-2">
                  <Lock className="h-4.5 w-4.5 text-[#C6A04A]" />
                  Private Health Records
                </span>
              </div>
            </div>

            {/* Right Side: Structured Gold & Burgundy Action Panel */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#C6A04A]/70 bg-[#066345]/90 p-6 sm:p-7 shadow-md space-y-4">
                <div className="flex items-center justify-between gap-4 border-b border-[#C6A04A]/35 pb-3.5">
                  <div className="leading-snug">
                    <p className="font-display text-lg font-bold text-white">Ready in seconds</p>
                    <p className="text-sm text-[#F5EEDC]/85">Personal dashboard, records &amp; AI tools</p>
                  </div>
                  <svg viewBox="0 0 64 28" className="w-16 h-7 shrink-0" fill="none" aria-hidden="true">
                    <path
                      d="M2 16h12l5-10 7 18 6-12 4 4h26"
                      stroke="#C6A04A"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <button
                  type="button"
                  onClick={() => (isAuthenticated ? onNavigate('dashboard') : onNavigate('signup'))}
                  className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#741F36] border-2 border-[#C6A04A] px-7 py-4 text-[17px] sm:text-[18px] font-bold text-white hover:bg-[#5E182B] transition-colors whitespace-nowrap shrink-0 shadow-md"
                >
                  {isAuthenticated ? 'Open Workspace' : 'Create Free Workspace'}
                  <ArrowRight className="h-5 w-5" />
                </button>

                <div className="flex items-center justify-between gap-3 text-sm text-[#F5EEDC]/90 pt-0.5">
                  <span>No setup fee · Instant access</span>
                  <button
                    type="button"
                    onClick={() => handleModuleOpen('emergency')}
                    className="font-semibold text-[#C6A04A] hover:underline whitespace-nowrap"
                  >
                    Urgent Care 112 / 911 →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. PROFESSIONAL FOOTER */}
      <footer id="contact" className="bg-[#741F36] text-[#F5EEDC] border-t-2 border-[#C6A04A]/80">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <BrandLogo
            light
            size="lg"
            showTagline
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          />

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[16px] font-medium text-[#F5EEDC]">
            <a href="#features" className="hover:text-[#C6A04A] transition-colors">
              Features
            </a>
            <span aria-hidden="true" className="text-[#C6A04A]/60">|</span>
            <a href="#about" className="hover:text-[#C6A04A] transition-colors">
              Safety &amp; About
            </a>
            <span aria-hidden="true" className="text-[#C6A04A]/60">|</span>
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="hover:text-[#C6A04A] transition-colors"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-[#C6A04A]/60">|</span>
            <button
              type="button"
              onClick={() => {
                setContactSent(false);
                setContactOpen(true);
              }}
              className="hover:text-[#C6A04A] transition-colors"
            >
              Contact
            </button>
            <span aria-hidden="true" className="text-[#C6A04A]/60">|</span>
            <button
              type="button"
              onClick={() => handleModuleOpen('emergency')}
              className="font-bold text-[#C6A04A] hover:underline"
            >
              Emergency Care (112 / 911)
            </button>
          </div>

          <p className="text-sm text-[#F5EEDC]/85">
            © {new Date().getFullYear()} HealthConnect. All rights reserved. · Educational support only.
          </p>
        </div>
      </footer>

      {/* Contact Us Modal */}
      {contactOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Contact HealthConnect"
          className="fixed inset-0 z-50 bg-[#1F2421]/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border-2 border-[#C6A04A] bg-[#F5EEDC] text-[#1F2421] p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-[#C6A04A]/40 pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#1F2421]">Contact HealthConnect</h2>
                <p className="text-sm text-[#57534E]">Send a question or feedback to our team.</p>
              </div>
              <button
                type="button"
                onClick={() => setContactOpen(false)}
                aria-label="Close contact dialog"
                className="rounded-lg p-1.5 text-[#57534E] hover:text-[#1F2421] hover:bg-white/70"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {contactSent ? (
              <div className="rounded-xl border border-[#087A55] bg-white p-6 space-y-3 text-center">
                <p className="font-display text-xl font-bold text-[#087A55]">Message received</p>
                <p className="text-[17px] text-[#57534E]">
                  Thank you for reaching out to HealthConnect.
                </p>
                <button
                  type="button"
                  onClick={() => setContactOpen(false)}
                  className="rounded-xl bg-[#087A55] px-6 py-2.5 text-base font-semibold text-white hover:bg-[#066345]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4">
                <div>
                  <label htmlFor="contact-name" className="block text-sm font-semibold text-[#1F2421] mb-1">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Dr. Kavya Nair"
                    className="w-full rounded-xl border border-[#C6A04A]/70 bg-white px-4 py-2.5 text-[16px] focus:border-[#087A55] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-email" className="block text-sm font-semibold text-[#1F2421] mb-1">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="name@organization.org"
                    className="w-full rounded-xl border border-[#C6A04A]/70 bg-white px-4 py-2.5 text-[16px] focus:border-[#087A55] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="contact-msg" className="block text-sm font-semibold text-[#1F2421] mb-1">
                    Message
                  </label>
                  <textarea
                    id="contact-msg"
                    rows={3}
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder="How can we help?"
                    className="w-full rounded-xl border border-[#C6A04A]/70 bg-white px-4 py-2.5 text-[16px] focus:border-[#087A55] focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setContactOpen(false)}
                    className="rounded-xl border border-[#C6A04A] bg-white px-5 py-2.5 text-[16px] font-semibold text-[#1F2421]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#087A55] px-6 py-2.5 text-[16px] font-semibold text-white hover:bg-[#066345] transition-colors"
                  >
                    Send Message
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
