"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Dictionary, Locale } from "../../lib/types";
import { siteConfig } from "../../lib/config";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Button } from "../ui/Button";
import { Menu, X, MessageCircle, User } from "lucide-react";
import { useAuth } from "../../lib/auth-context";

interface NavbarProps {
  dict: Dictionary;
  locale: Locale;
}

export const Navbar: React.FC<NavbarProps> = ({ dict, locale }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const [currentPath, setCurrentPath] = useState<string>("");

  useEffect(() => {
    setCurrentPath(window.location.pathname);
    const handleLocationChange = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener("popstate", handleLocationChange);
    return () => window.removeEventListener("popstate", handleLocationChange);
  }, []);

  const isLinkActive = (href: string) => {
    if (!currentPath) return false;
    if (href === `/${locale}`) {
      return currentPath === `/${locale}` || currentPath === `/${locale}/`;
    }
    return currentPath.startsWith(href);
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
    },
    { label: dict.nav.courses, href: `/${locale}/courses` },
    { label: dict.nav.about, href: `/${locale}/about` },
    { label: dict.nav.teachers, href: `/${locale}/teachers` },
    { label: dict.nav.resources, href: `/${locale}/resources` },
    { label: dict.nav.blog, href: `/${locale}/blog` },
    { label: dict.nav.faq, href: `/${locale}/faq` },
    { label: dict.nav.contact, href: `/${locale}/contact` },
  ];

  const whatsappHref = siteConfig.whatsappNumber
    ? `https://wa.me/${siteConfig.whatsappNumber}?text=Assalamu%20Alaikum%20Noorul%20Huda%20Academy`
    : `/${locale}/contact`;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#DCE6D8] bg-[#F7FAF5]/95 backdrop-blur-md transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between min-h-[5.25rem] py-2">
          {/* Logo & Academy Brand */}
          <Link
            href={`/${locale}`}
            className="flex items-center gap-3.5 group focus:outline-none focus:ring-2 focus:ring-[#0A5F42] rounded-lg p-1"
          >
            <div className="relative w-12 h-12 rounded-full overflow-hidden border border-[#DCE6D8] bg-white shadow-xs shrink-0 flex items-center justify-center p-0.5">
              <Image
                src="/brand/logo.jpg"
                alt="Noorul Huda Academy Official Logo"
                width={48}
                height={48}
                className="object-contain w-full h-full"
                priority
              />
            </div>
            <div className="flex flex-col justify-center brand-text-container">
              <span className="font-bold text-lg sm:text-xl text-[#0A5F42] brand-name leading-[1.8]">
                {dict.site.academyName}
              </span>
              <span className="text-xs text-[#4A5E52] hidden sm:block brand-tagline leading-[1.8]">
                {dict.site.tagline}
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center gap-1.5" aria-label="Main Navigation">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-semibold transition-all px-3 py-1.5 rounded-lg relative ${
                    active
                      ? "text-[#0A5F42] bg-[#EAF2E7] shadow-xs"
                      : "text-[#1C2921] hover:text-[#0A5F42] hover:bg-[#EAF2E7]/50"
                  }`}
                >
                  {link.label}
                  {active && (
                    <span className="absolute bottom-0 inset-x-3 h-0.5 bg-[#008102] rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Island (Language Switcher, WhatsApp, Portal) */}
          <div className="hidden md:flex items-center gap-3">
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
        <div className="xl:hidden border-b border-[#DCE6D8] bg-[#F7FAF5] px-4 pt-3 pb-6 shadow-md animate-in slide-in-from-top-2">
          <nav className="flex flex-col gap-1 pb-4">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-3 py-2.5 rounded-lg text-base transition-colors ${
                    active
                      ? "font-bold text-[#0A5F42] bg-[#EAF2E7]"
                      : "font-medium text-[#1C2921] hover:bg-[#EAF2E7] hover:text-[#0A5F42]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex flex-col gap-2 pt-2 border-t border-[#DCE6D8]">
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
  );
};
