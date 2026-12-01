"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dictionary, Locale } from "../../lib/types";
import { siteConfig } from "../../lib/config";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Button } from "../ui/Button";
import {
  Menu,
  X,
  MessageCircle,
  User,
  Home,
  BookOpen,
  Info,
  GraduationCap,
  FolderArchive,
  FileText,
  HelpCircle,
  PhoneCall,
} from "lucide-react";
import { useAuth } from "../../lib/auth-context";

interface NavbarProps {
  dict: Dictionary;
  locale: Locale;
}

/**
 * Isolated client hook reader wrapped in Suspense so Next.js 16 static prerendering succeeds
 * while client-side navigation updates the active route immediately.
 */
function ActivePathSync({ onPathChange }: { onPathChange: (path: string) => void }) {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) {
      onPathChange(pathname);
    }
  }, [pathname, onPathChange]);

  return null;
}

export const Navbar: React.FC<NavbarProps> = ({ dict, locale }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentPath, setCurrentPath] = useState<string>("");
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const [hasAutoHiddenOnce, setHasAutoHiddenOnce] = useState(false);

  const autoHideActiveRef = useRef(false);
  const isHoveringHeaderRef = useRef(false);
  const hideCooldownUntilRef = useRef(0);
  const movedBelowAfterClickRef = useRef(false);

  const { user, isAuthenticated } = useAuth();

  // Initialize path on mount as fallback before Suspense resolves
  useEffect(() => {
    if (typeof window !== "undefined") {
      setCurrentPath(window.location.pathname);
    }
  }, []);

  // Mouse hover reveal/hide behavior after a tab click
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!autoHideActiveRef.current) return;

      const now = Date.now();
      if (e.clientY > 110) {
        movedBelowAfterClickRef.current = true;
      }

      const canReveal =
        now > hideCooldownUntilRef.current &&
        (movedBelowAfterClickRef.current || e.clientY <= 24);

      if (canReveal && e.clientY <= 72) {
        setIsHeaderHidden(false);
      } else if (!isHoveringHeaderRef.current && e.clientY > 130) {
        setIsHeaderHidden(true);
      }
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const handleTabClick = (href: string) => {
    setCurrentPath(href);
    setMobileMenuOpen(false);
    autoHideActiveRef.current = true;
    hideCooldownUntilRef.current = Date.now() + 700;
    movedBelowAfterClickRef.current = false;
    isHoveringHeaderRef.current = false;
    setHasAutoHiddenOnce(true);
    setIsHeaderHidden(true);
  };

  const isLinkActive = (href: string) => {
    if (!currentPath) return false;
    if (href === `/${locale}`) {
      return currentPath === `/${locale}` || currentPath === `/${locale}/`;
    }
    return currentPath === href || currentPath.startsWith(`${href}/`);
  };

  const isAdmin =
    user?.roles?.includes("SUPER_ADMIN") ||
    user?.roles?.includes("ADMIN") ||
    user?.roles?.includes("ACADEMIC_MANAGER") ||
    user?.roles?.includes("FINANCE_MANAGER");
  const isTeacher = user?.roles?.includes("TEACHER");

  const portalHref = !isAuthenticated
    ? `/${locale}/login`
    : isAdmin
    ? `/${locale}/portal/admin`
    : isTeacher
    ? `/${locale}/portal/teacher`
    : `/${locale}/portal/student`;

  const portalLabel = !isAuthenticated
    ? dict.nav.studentPortal
    : isAdmin
    ? (locale === "en" ? "Admin Portal" : locale === "ar" ? "بوابة الإدارة" : "ایڈمن پورٹل")
    : isTeacher
    ? (locale === "en" ? "Faculty Portal" : locale === "ar" ? "بوابة المدرس" : "اساتذہ پورٹل")
    : (locale === "en" ? "My Dashboard" : locale === "ar" ? "لوحة الطالب" : "طالب علم ڈیش بورڈ");

  const navLinks = [
    {
      label: dict.nav.home || (locale === "ur" ? "مرکزی صفحہ" : locale === "ar" ? "الرئيسية" : "Home"),
      href: `/${locale}`,
      icon: Home,
    },
    { label: dict.nav.courses, href: `/${locale}/courses`, icon: BookOpen },
    { label: dict.nav.about, href: `/${locale}/about`, icon: Info },
    { label: dict.nav.teachers, href: `/${locale}/teachers`, icon: GraduationCap },
    { label: dict.nav.resources, href: `/${locale}/resources`, icon: FolderArchive },
    { label: dict.nav.blog, href: `/${locale}/blog`, icon: FileText },
    { label: dict.nav.faq, href: `/${locale}/faq`, icon: HelpCircle },
    { label: dict.nav.contact, href: `/${locale}/contact`, icon: PhoneCall },
  ];

  const whatsappHref = siteConfig.whatsappNumber
    ? `https://wa.me/${siteConfig.whatsappNumber}?text=Assalamu%20Alaikum%20Noorul%20Huda%20Academy`
    : `/${locale}/contact`;

  return (
    <>
      <Suspense fallback={null}>
        <ActivePathSync onPathChange={setCurrentPath} />
      </Suspense>

      {/* Top invisible hover zone to summon navbar when hidden */}
      {isHeaderHidden && (
        <div
          aria-hidden="true"
          onMouseEnter={() => {
            if (Date.now() > hideCooldownUntilRef.current || movedBelowAfterClickRef.current) {
              setIsHeaderHidden(false);
            }
          }}
          className="fixed top-0 inset-x-0 h-5 z-50 hidden xl:block"
        />
      )}

      {/* Subtle mobile/touch button to reveal menu when header is auto-hidden */}
      {isHeaderHidden && (
        <button
          type="button"
          onClick={() => {
            setIsHeaderHidden(false);
            setMobileMenuOpen(true);
          }}
          aria-label="Show navigation menu"
          className="fixed top-3 end-3 z-50 xl:hidden flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#0A5F42]/90 text-white shadow-lg backdrop-blur-md text-xs font-semibold hover:bg-[#0A5F42] transition-all"
        >
          <Menu className="w-4 h-4" />
          <span>{locale === "ur" ? "مینیو" : locale === "ar" ? "القائمة" : "Menu"}</span>
        </button>
      )}

      {/* Spacer prevents layout jump on initial load, collapses cleanly once auto-hide activates */}
      <div
        className={`transition-all duration-300 ${
          hasAutoHiddenOnce ? "h-0" : "h-[4.75rem] sm:h-[5.25rem]"
        }`}
      />

      <header
        onMouseEnter={() => {
          isHoveringHeaderRef.current = true;
        }}
        onMouseLeave={() => {
          isHoveringHeaderRef.current = false;
        }}
        className={`fixed top-0 inset-x-0 z-40 w-full border-b border-[#DCE6D8] bg-[#F7FAF5]/95 backdrop-blur-md transition-all duration-300 ${
          isHeaderHidden
            ? "-translate-y-full opacity-0 pointer-events-none"
            : "translate-y-0 opacity-100 shadow-xs"
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 min-h-[4.75rem] sm:min-h-[5.25rem] py-2">
            {/* Logo & Academy Brand */}
            <Link
              href={`/${locale}`}
              onClick={() => handleTabClick(`/${locale}`)}
              className="flex items-center gap-2.5 sm:gap-3 group focus:outline-none focus:ring-2 focus:ring-[#0A5F42] rounded-lg p-1 shrink-0"
            >
              <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden border border-[#DCE6D8] bg-white shadow-xs shrink-0 flex items-center justify-center p-0.5">
                <Image
                  src="/brand/logo.jpg"
                  alt="Noorul Huda Academy Official Logo"
                  width={44}
                  height={44}
                  className="object-contain w-full h-full"
                  priority
                />
              </div>
              <div className="flex flex-col justify-center brand-text-container min-w-0">
                <span className="font-bold text-base sm:text-lg text-[#0A5F42] brand-name leading-snug whitespace-nowrap">
                  {dict.site.academyName}
                </span>
                <span className="text-[11px] text-[#4A5E52] hidden 2xl:block brand-tagline leading-snug max-w-[230px] truncate">
                  {dict.site.tagline}
                </span>
              </div>
            </Link>

            {/* Desktop Navigation Links */}
            <nav className="hidden xl:flex items-center gap-0.5 2xl:gap-1" aria-label="Main Navigation">
              {navLinks.map((link) => {
                const active = isLinkActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => handleTabClick(link.href)}
                    className={`text-[13px] 2xl:text-sm font-semibold whitespace-nowrap transition-all px-2.5 py-1.5 rounded-lg relative ${
                      active
                        ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
                        : "text-[#1C2921] hover:text-[#0A5F42] hover:bg-[#EAF2E7]/50"
                    }`}
                  >
                    {link.label}
                    {active && (
                      <span className="absolute bottom-0 inset-x-2.5 h-0.5 bg-[#008102] rounded-full" />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right Action Island (Language Switcher, WhatsApp, Portal) */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <LanguageSwitcher currentLocale={locale} />

              <Button
                variant="whatsapp"
                size="sm"
                href={whatsappHref}
                external={Boolean(siteConfig.whatsappNumber)}
                icon={<MessageCircle className="w-4 h-4" />}
              >
                {dict.nav.whatsappConsult}
              </Button>

              <Button
                variant="outline"
                size="sm"
                href={portalHref}
                icon={<User className="w-4 h-4" />}
              >
                {portalLabel}
              </Button>
            </div>

            {/* Mobile Menu & Language Toggle */}
            <div className="flex items-center gap-2 xl:hidden">
              <LanguageSwitcher currentLocale={locale} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-lg text-[#1C2921] hover:bg-[#EAF2E7] focus:outline-none focus:ring-2 focus:ring-[#0A5F42]"
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle navigation menu"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-b border-[#DCE6D8] bg-[#F7FAF5]/98 backdrop-blur-md px-4 pt-4 pb-6 shadow-xl animate-in slide-in-from-top-2">
            <nav className="flex flex-col gap-1.5 pb-4">
              {navLinks.map((link) => {
                const active = isLinkActive(link.href);
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => handleTabClick(link.href)}
                    className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-base transition-all ${
                      active
                        ? "font-bold text-[#0A5F42] bg-[#EAF2E7] shadow-xs border border-[#68912B]/30"
                        : "font-medium text-[#1C2921] hover:bg-[#EAF2E7]/70 hover:text-[#0A5F42]"
                    }`}
                  >
                    <span
                      className={`p-1.5 rounded-lg shrink-0 ${
                        active
                          ? "bg-[#0A5F42] text-white"
                          : "bg-white text-[#4A5E52] border border-[#DCE6D8]"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="flex flex-col gap-2.5 pt-3 border-t border-[#DCE6D8]">
              <Button
                variant="whatsapp"
                size="md"
                href={whatsappHref}
                external={Boolean(siteConfig.whatsappNumber)}
                icon={<MessageCircle className="w-4 h-4" />}
                className="w-full justify-center"
              >
                {dict.nav.whatsappConsult}
              </Button>
              <Button
                variant="outline"
                size="md"
                href={portalHref}
                icon={<User className="w-4 h-4" />}
                className="w-full justify-center"
              >
                {portalLabel}
              </Button>
            </div>
          </div>
        )}
      </header>
    </>
  );
};
