import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Bell,
  Brain,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  FolderHeart,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  PhoneCall,
  SearchCheck,
  Settings,
  ShieldCheck,
  Stethoscope,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import type { AppNotification, AppRoute, UserProfile } from '../types/health';
import { getEmergencyDirectory } from '../utils/emergency';
import { BrandLogo, UserAvatar, scrollToTop } from './CommonUI';

interface AppShellProps {
  user: UserProfile;
  currentRoute: AppRoute;
  notifications: AppNotification[];
  onNavigate: (route: AppRoute) => void;
  onMarkNotificationsRead: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const CORE_NAV_ITEMS: Array<{
  route: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  urgent?: boolean;
}> = [
  { route: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: 'symptoms', label: 'Symptom & Risk Checker', icon: Stethoscope },
  { route: 'wellness', label: 'Mental Wellness', icon: Brain },
  { route: 'fact-checker', label: 'Health Fact Checker', icon: SearchCheck },
  { route: 'emergency', label: 'Emergency Assistance', icon: PhoneCall, urgent: true },
  { route: 'patterns', label: 'Health Pattern Detective', icon: TrendingUp },
  { route: 'prescriptions', label: 'Prescription Assistant', icon: FileText },
  { route: 'doctor-visit', label: 'Doctor Visit Prep', icon: ClipboardList },
];

const ACCOUNT_NAV_ITEMS: Array<{
  route: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  urgent?: boolean;
}> = [
  { route: 'records', label: 'My Health Records', icon: FolderHeart },
  { route: 'profile', label: 'My Profile', icon: User },
  { route: 'settings', label: 'Settings & Privacy', icon: Settings },
];

export function AppShell({
  user,
  currentRoute,
  notifications,
  onNavigate,
  onMarkNotificationsRead,
  onLogout,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  const accountItems = useMemo(() => {
    if (user.role === 'admin' && !user.isDemoUser) {
      return [
        ...ACCOUNT_NAV_ITEMS,
        { route: 'admin' as AppRoute, label: 'Admin Console', icon: ShieldCheck },
      ];
    }
    return ACCOUNT_NAV_ITEMS;
  }, [user.role, user.isDemoUser]);

  const allNavItems = useMemo(() => [...CORE_NAV_ITEMS, ...accountItems], [accountItems]);
  const emergencyDir = getEmergencyDirectory(user.emergencyRegion);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeLabel =
    currentRoute === 'privacy'
      ? 'Privacy Policy'
      : currentRoute === 'admin'
        ? 'Admin Console'
        : allNavItems.find((i) => i.route === currentRoute)?.label || 'Workspace';

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 420);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifOpen]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileDrawerOpen]);

  const handleNavClick = (route: AppRoute) => {
    onNavigate(route);
    setMobileDrawerOpen(false);
    setNotifOpen(false);
  };

  const renderNavButton = (
    item: (typeof CORE_NAV_ITEMS)[number],
    isCollapsed: boolean,
  ) => {
    const Icon = item.icon;
    const active = currentRoute === item.route;
    return (
      <button
        key={item.route}
        type="button"
        onClick={() => handleNavClick(item.route)}
        aria-current={active ? 'page' : undefined}
        title={isCollapsed ? item.label : undefined}
        className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[16px] leading-[1.35] font-semibold transition-all ${
          active
            ? item.urgent
              ? 'bg-[#741F36] text-white shadow-xs ring-1 ring-[#C6A04A]/60'
              : 'bg-[#087A55] text-white shadow-xs ring-1 ring-[#C6A04A]/50'
            : item.urgent
              ? 'text-[#741F36] hover:bg-[#741F36]/10'
              : 'text-[#57534E] hover:bg-[#FAF6EC] hover:text-[#1F2421]'
        } ${isCollapsed ? 'justify-center px-2.5' : ''}`}
      >
        <Icon className="h-5 w-5 shrink-0" />
        {!isCollapsed && <span className="truncate text-left">{item.label}</span>}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#F5EEDC] text-[#1F2421] flex">
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 rounded-xl bg-[#087A55] border border-[#C6A04A] px-4 py-2.5 text-[15px] font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* LEFT SIDE: Sticky Full-Height Desktop Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className={`hidden lg:flex flex-col lg:sticky lg:top-0 lg:h-screen overflow-hidden border-r border-[#C6A04A]/45 bg-white transition-[width] duration-200 shrink-0 ${
          collapsed ? 'w-[84px]' : 'w-[280px] xl:w-[296px]'
        }`}
      >
        <div className="shrink-0 h-20 border-b border-[#C6A04A]/35 bg-gradient-to-r from-[#FAF6EC]/85 to-white px-4 flex items-center justify-between gap-2">
          {!collapsed ? (
            <BrandLogo size="sm" onClick={() => handleNavClick('landing')} />
          ) : (
            <button
              type="button"
              onClick={() => handleNavClick('landing')}
              aria-label="HealthConnect Home"
              className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#087A55] border-2 border-[#C6A04A] text-white shadow-sm shrink-0"
            >
              <svg viewBox="0 0 32 32" className="h-6.5 w-6.5" fill="none" aria-hidden="true">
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
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#F5EEDC] hover:text-[#1F2421] shrink-0"
          >
            {collapsed ? <ChevronRight className="h-4.5 w-4.5" /> : <ChevronLeft className="h-4.5 w-4.5" />}
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-1.5">
          <div className="space-y-1">
            {CORE_NAV_ITEMS.map((item) => renderNavButton(item, collapsed))}
          </div>

          <div className="pt-3 mt-3 border-t border-[#C6A04A]/30 space-y-1">
            {accountItems.map((item) => renderNavButton(item, collapsed))}
          </div>
        </nav>

        <div className="shrink-0 border-t border-[#C6A04A]/35 bg-[#FAF6EC]/50 p-3.5 space-y-1">
          <button
            type="button"
            onClick={() => handleNavClick('landing')}
            title={collapsed ? 'Public Home' : undefined}
            className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[16px] leading-[1.35] font-medium text-[#57534E] hover:bg-[#F5EEDC] hover:text-[#1F2421] ${
              collapsed ? 'justify-center px-2.5' : ''
            }`}
          >
            <Home className="h-5 w-5 shrink-0" />
            {!collapsed && <span className="whitespace-nowrap">Public Home</span>}
          </button>
          <button
            type="button"
            onClick={onLogout}
            title={collapsed ? 'Sign Out' : undefined}
            className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[16px] leading-[1.35] font-semibold text-[#741F36] hover:bg-[#741F36]/10 ${
              collapsed ? 'justify-center px-2.5' : ''
            }`}
          >
            <LogOut className="h-5 w-5 shrink-0" />
            {!collapsed && <span className="whitespace-nowrap">Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* RIGHT SIDE: Single Document Scroll Flow with Sticky Header */}
      <div className="flex-1 min-w-0 min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 h-[72px] border-b border-[#C6A04A]/40 bg-[#FAF6EC]/95 backdrop-blur px-4 sm:px-5 xl:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-xl border border-[#C6A04A]/50 bg-white p-2 text-[#087A55] hover:bg-[#FAF6EC]"
            >
              <Menu className="h-6 w-6" />
            </button>
            <div className="min-w-0">
              <div className="hidden sm:flex items-center gap-1.5 text-[15px] font-semibold leading-tight">
                <button
                  type="button"
                  onClick={() => handleNavClick('dashboard')}
                  className="text-[#741F36] hover:text-[#087A55] transition-colors"
                >
                  HealthConnect Workspace
                </button>
                {currentRoute !== 'dashboard' && (
                  <>
                    <span aria-hidden="true" className="text-[#C6A04A]">/</span>
                    <span className="text-[#57534E] truncate">{activeLabel}</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-[22px] sm:text-[24px] leading-[1.2] font-bold text-[#1F2421] truncate">
                {activeLabel}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('settings')}
              className="hidden sm:inline-flex items-center rounded-xl border border-[#C6A04A]/60 bg-white px-4 py-2 text-[15px] font-semibold text-[#1F2421] hover:bg-[#FAF6EC] whitespace-nowrap shrink-0"
            >
              {user.authProvider === 'firebase'
                ? 'Cloud Sync Active'
                : user.isDemoUser
                  ? 'Demo Workspace'
                  : 'Local Workspace'}
            </button>

            <div className="relative" ref={notifContainerRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative rounded-xl border border-[#C6A04A]/60 bg-white p-2.5 text-[#1F2421] hover:bg-[#FAF6EC]"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-5 min-w-5 rounded-full bg-[#741F36] px-1 text-[12px] font-bold text-white flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#C6A04A]/60 bg-white shadow-xl p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-[17px] font-bold text-[#1F2421]">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkNotificationsRead}
                        className="text-[15px] font-semibold text-[#087A55] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-[15px] text-[#57534E] py-3 text-center">No notifications yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            if (n.targetRoute) handleNavClick(n.targetRoute);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left rounded-xl p-3 text-[15px] transition-colors ${
                            n.read ? 'bg-[#F5EEDC]/60 text-[#57534E]' : 'bg-[#087A55]/10 text-[#1F2421]'
                          }`}
                        >
                          <p className="font-semibold text-[#1F2421]">{n.title}</p>
                          <p className="mt-0.5 leading-[1.5]">{n.message}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className="flex items-center gap-2.5 rounded-xl border border-[#C6A04A]/60 bg-white pl-1.5 pr-3.5 py-1.5 hover:bg-[#FAF6EC]"
            >
              <UserAvatar name={user.name} photoUrl={user.photoUrl} isDemoUser={user.isDemoUser} size="sm" />
              <span className="hidden sm:inline text-[16px] font-semibold text-[#1F2421] max-w-[150px] truncate">
                {user.name}
              </span>
            </button>
          </div>
        </header>

        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="flex-1 px-4 sm:px-5 xl:px-6 pt-4 pb-24 lg:pb-6 flex flex-col focus:outline-none"
        >
          <div key={currentRoute} className="w-full flex-1 hc-page-enter">
            {children}
          </div>

          {/* Clean Workspace Footer — spaced links with zero concatenation */}
          <footer className="w-full mt-6 pt-4 border-t border-[#C6A04A]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[15px] text-[#57534E]">
            <p className="leading-snug">
              HealthConnect · Educational support only, never a medical diagnosis.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-medium">
              <button
                type="button"
                onClick={() => handleNavClick('records')}
                className="hover:text-[#087A55] transition-colors whitespace-nowrap"
              >
                My Health Records
              </button>
              <span aria-hidden="true" className="text-[#C6A04A]">·</span>
              <button
                type="button"
                onClick={() => handleNavClick('privacy')}
                className="hover:text-[#087A55] transition-colors whitespace-nowrap"
              >
                Privacy Policy
              </button>
              <span aria-hidden="true" className="text-[#C6A04A]">·</span>
              <button
                type="button"
                onClick={() => handleNavClick('emergency')}
                className="font-semibold text-[#741F36] hover:underline whitespace-nowrap"
              >
                Emergency ({emergencyDir.primaryNumber})
              </button>
            </div>
          </footer>
        </main>
      </div>

      {/* Subtle Floating Back-to-Top Control on Scrolled Long Pages */}
      {showBackToTop && (
        <button
          type="button"
          onClick={() => scrollToTop(true)}
          aria-label="Back to top"
          className="fixed bottom-24 lg:bottom-6 right-5 z-40 inline-flex items-center gap-2 rounded-xl border border-[#C6A04A] bg-white/95 backdrop-blur px-3.5 py-2.5 text-[15px] font-semibold text-[#087A55] shadow-md hover:bg-[#FAF6EC] transition-all"
        >
          <ArrowUp className="h-4 w-4" />
          <span className="hidden sm:inline">Top</span>
        </button>
      )}

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Workspace navigation">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative w-76 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl z-10 border-r border-[#C6A04A]/50">
            <div className="shrink-0 h-20 border-b border-[#C6A04A]/35 bg-[#FAF6EC]/70 px-4 flex items-center justify-between">
              <BrandLogo size="sm" onClick={() => handleNavClick('landing')} />
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-[#57534E] hover:bg-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-1.5">
              <div className="space-y-1">
                {CORE_NAV_ITEMS.map((item) => renderNavButton(item, false))}
              </div>
              <div className="pt-3 mt-3 border-t border-[#C6A04A]/30 space-y-1">
                {accountItems.map((item) => renderNavButton(item, false))}
              </div>
            </nav>
            <div className="shrink-0 border-t border-[#C6A04A]/35 bg-[#FAF6EC]/50 p-3.5 space-y-1">
              <button
                type="button"
                onClick={() => handleNavClick('landing')}
                className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[16px] font-medium text-[#57534E] hover:bg-[#F5EEDC] hover:text-[#1F2421]"
              >
                <Home className="h-5 w-5 shrink-0" />
                <span>Public Home</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileDrawerOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[16px] font-semibold text-[#741F36] hover:bg-[#741F36]/10"
              >
                <LogOut className="h-5 w-5 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden h-[70px] border-t border-[#C6A04A]/45 bg-white shadow-[0_-4px_16px_rgba(31,36,33,0.06)] grid grid-cols-4 gap-1 px-1.5"
      >
        {[
          { route: 'dashboard' as AppRoute, label: 'Home', icon: LayoutDashboard },
          { route: 'symptoms' as AppRoute, label: 'Symptoms', icon: Stethoscope },
          { route: 'emergency' as AppRoute, label: 'Emergency', icon: PhoneCall, urgent: true },
          { route: 'records' as AppRoute, label: 'Records', icon: FolderHeart },
        ].map((item) => {
          const Icon = item.icon;
          const active = currentRoute === item.route;
          return (
            <button
              key={item.route}
              type="button"
              onClick={() => handleNavClick(item.route)}
              aria-current={active ? 'page' : undefined}
              className={`min-w-0 flex flex-col items-center justify-center gap-1 rounded-xl px-1.5 py-1.5 text-[13px] leading-tight font-semibold transition-colors ${
                item.urgent
                  ? active
                    ? 'bg-[#741F36]/10 text-[#741F36]'
                    : 'text-[#741F36] hover:bg-[#741F36]/5'
                  : active
                    ? 'bg-[#087A55]/10 text-[#087A55]'
                    : 'text-[#57534E] hover:bg-[#FAF6EC]'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" />
              <span className="w-full text-center truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
