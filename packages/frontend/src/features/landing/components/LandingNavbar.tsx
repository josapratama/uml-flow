import React, { useState } from "react";
import { LanguageSwitcher, useI18n } from "../../../i18n";
import {
  clearAuthHubSession,
  getAuthHubUser,
  startAuthHubLogin,
  type AuthHubUser,
} from "../../../services/authhub";

interface LandingNavbarProps {
  scrolled: boolean;
  onOpenEditor: () => void;
  onOpenDocs?: () => void;
  onScrollToSection: (id: string) => void;
}

export function LandingNavbar({
  scrolled,
  onOpenEditor,
  onOpenDocs,
  onScrollToSection,
}: LandingNavbarProps) {
  const { t, locale } = useI18n();
  const isId = locale === "id";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthHubUser | null>(() =>
    getAuthHubUser(),
  );

  const handleAuthClick = async () => {
    if (authUser) {
      clearAuthHubSession();
      setAuthUser(null);
      return;
    }
    try {
      await startAuthHubLogin();
    } catch {
      // Ignore if AuthHub unavailable
    }
  };

  const navItems = [
    { id: "interactive-demo", label: isId ? "Demo" : t("nav.playground") },
    { id: "features", label: isId ? "Fitur" : t("nav.features") },
    { id: "diagrams", label: isId ? "Diagram" : t("nav.diagrams") },
    { id: "templates", label: isId ? "Templat" : t("nav.templates") },
    { id: "faq", label: "FAQ" },
  ];

  const handleNav = (id: string) => {
    setMobileOpen(false);
    onScrollToSection(id);
  };

  return (
    <nav
      className={`sticky top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? "bg-surface-2/90 backdrop-blur-xl border-b border-border shadow-xl shadow-black/25"
          : "bg-surface/60 backdrop-blur-md border-b border-border/40"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-linear-to-tr from-accent via-indigo-500 to-purple-500 flex items-center justify-center text-white shadow-md shadow-accent/25 shrink-0">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <rect x="3" y="3" width="7" height="7" rx="1.5" />
                <rect x="14" y="3" width="7" height="7" rx="1.5" />
                <rect x="8" y="14" width="7" height="7" rx="1.5" />
              </svg>
            </div>
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="font-extrabold text-base sm:text-lg tracking-tight bg-linear-to-r from-white via-text to-text-muted bg-clip-text text-transparent whitespace-nowrap">
                UML Flow
              </span>
              <span className="hidden sm:inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent/15 text-accent border border-accent/25">
                v2.0
              </span>
            </div>
          </div>

          {/* Nav Links (Desktop) */}
          <div className="hidden lg:flex items-center gap-5 xl:gap-6">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className="text-xs font-medium text-text-muted hover:text-text transition-colors whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
            <button
              onClick={() => {
                setMobileOpen(false);
                if (onOpenDocs) onOpenDocs();
                else onScrollToSection("quick-reference");
              }}
              className="text-xs font-semibold text-accent hover:text-accent-hover transition-colors flex items-center gap-1 whitespace-nowrap"
            >
              <span>{t("nav.docs")}</span>
              <span className="text-[10px]">↗</span>
            </button>
          </div>

          {/* Actions: Language Switcher + AuthHub SSO + Launch CTA + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <LanguageSwitcher variant="pill" />
            </div>

            <button
              type="button"
              onClick={handleAuthClick}
              title={
                authUser
                  ? `${authUser.name} (${authUser.email}) — Klik untuk logout`
                  : isId
                    ? "Masuk dengan AuthHub SSO"
                    : "Sign in with AuthHub SSO"
              }
              className={`hidden md:flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                authUser
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                  : "bg-surface-2 border-border text-text-muted hover:text-text hover:bg-surface-3"
              }`}
            >
              <span>{authUser ? "☁" : "🔐"}</span>
              <span>{authUser ? authUser.name.split(" ")[0] : "SSO"}</span>
            </button>

            <button
              onClick={() => onOpenEditor()}
              className="px-3 sm:px-4 py-2 bg-linear-to-r from-accent to-purple-600 hover:from-accent-hover hover:to-purple-500 text-white rounded-lg text-xs font-semibold transition-all hover:shadow-lg hover:shadow-accent/25 active:scale-95 flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{isId ? "Buka Editor" : t("landing.launchEditor")}</span>
              <span>🚀</span>
            </button>

            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg border border-border bg-surface-2 text-text-muted hover:text-text"
              aria-label="Toggle Menu"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                {mobileOpen ? (
                  <path d="M18 6L6 18M6 6l12 12" />
                ) : (
                  <path d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileOpen && (
          <div className="lg:hidden pb-4 pt-2 border-t border-border/50 space-y-2 animate-in fade-in duration-150">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className="px-3 py-2 text-xs font-medium text-text-muted hover:text-text bg-surface-2/80 rounded-lg text-left"
                >
                  {item.label}
                </button>
              ))}
              <button
                onClick={() => {
                  setMobileOpen(false);
                  if (onOpenDocs) onOpenDocs();
                  else onScrollToSection("quick-reference");
                }}
                className="px-3 py-2 text-xs font-semibold text-accent bg-surface-2/80 rounded-lg text-left"
              >
                {t("nav.docs")} ↗
              </button>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-border/40">
              <LanguageSwitcher variant="pill" />
              <button
                type="button"
                onClick={handleAuthClick}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-border bg-surface-2 text-text-muted hover:text-text"
              >
                {authUser ? `☁ ${authUser.name.split(" ")[0]} (Logout)` : "🔐 SSO Sync"}
              </button>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
