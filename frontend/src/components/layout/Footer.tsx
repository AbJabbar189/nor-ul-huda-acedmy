import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Dictionary, Locale } from "../../lib/types";
import { siteConfig } from "../../lib/config";
import { BookOpen, Mail, MapPin, Phone } from "lucide-react";

interface FooterProps {
  dict: Dictionary;
  locale: Locale;
}

export const Footer: React.FC<FooterProps> = ({ dict, locale }) => {
  return (
    <footer className="bg-[#063A28] text-white/90 relative overflow-hidden">
      {/* Subtle Gold Top Accent */}
      <div className="h-1 w-full bg-gradient-to-r from-[#0A5F42] via-[#C9A227] to-[#0A5F42]" />

      {/* Soft Ambient Glow */}
      <div className="absolute top-0 end-0 w-96 h-96 bg-[#0A5F42]/40 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 relative">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-10">
          {/* Col 1: Brand & Identity */}
          <div className="space-y-4">
            <Link href={`/${locale}`} className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-full overflow-hidden ring-2 ring-[#C9A227]/50 bg-white p-1 shrink-0 shadow-md">
                <Image
                  src="/brand/logo.jpg"
                  alt="Noorul Huda Academy Logo"
                  width={48}
                  height={48}
                  className="object-contain w-full h-full rounded-full"
                />
              </div>
              <div className="flex flex-col justify-center brand-text-container">
                <span className="font-bold text-lg text-white brand-name leading-snug">
                  {dict.site.academyName}
                </span>
                <span className="text-xs text-[#E3C878] brand-tagline leading-snug">
                  {dict.site.academyNameArabic}
                </span>
              </div>
            </Link>
            <p className="text-sm text-white/75 leading-relaxed">
              {dict.footer.aboutAcademy}
            </p>
          </div>

          {/* Col 2: Academic Programs */}
          <div>
            <h4 className="text-sm font-bold tracking-wider text-[#E3C878] mb-4">
              {dict.footer.academicPrograms}
            </h4>
            <ul className="space-y-2.5 text-sm">
              {dict.coursesSection.courses.slice(0, 1).map((course) => (
                <li key={course.id}>
                  <Link
                    href={`/${locale}/courses/${course.slug}`}
                    className="text-white/80 hover:text-white transition-colors flex items-center gap-2"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>{course.title}</span>
                  </Link>
                </li>
              ))}
              <li className="pt-1">
                <Link
                  href={`/${locale}/courses`}
                  className="text-xs font-semibold text-[#E3C878] hover:text-white transition-colors"
                >
                  {dict.coursesPage.badge} →
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Navigation Links */}
          <div>
            <h4 className="text-sm font-bold tracking-wider text-[#E3C878] mb-4">
              {dict.footer.quickLinks}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href={`/${locale}/about`} className="text-white/80 hover:text-white transition-colors">
                  {dict.nav.about}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/teachers`} className="text-white/80 hover:text-white transition-colors">
                  {dict.nav.teachers}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/blog`} className="text-white/80 hover:text-white transition-colors">
                  {dict.nav.blog}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/faq`} className="text-white/80 hover:text-white transition-colors">
                  {dict.nav.faq}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/contact`} className="text-white/80 hover:text-white transition-colors">
                  {dict.nav.contact}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/login`} className="text-[#E3C878] font-semibold hover:text-white transition-colors">
                  {dict.nav.studentPortal}
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Contact & Social Channels */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold tracking-wider text-[#E3C878] mb-4">
              {dict.footer.contactInfo}
            </h4>
            <div className="flex items-start gap-2.5 text-sm text-white/80">
              <MapPin className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
              <span>Pakistan / Online Worldwide Platform</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-white/80">
              <Mail className="w-4 h-4 text-[#C9A227] shrink-0" />
              <span>{siteConfig.officialEmail || "info@noorulhuda.academy"}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-white/80">
              <Phone className="w-4 h-4 text-[#C9A227] shrink-0" />
              <a
                href={`https://wa.me/${siteConfig.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="hover:text-[#E3C878] transition-colors font-medium"
              >
                {siteConfig.whatsappDisplay}
              </a>
            </div>
            {/* Official Social Links: Facebook, YouTube, TikTok, WhatsApp Channel */}
            <div className="pt-3 flex items-center gap-2.5 flex-wrap">
              <a
                href={siteConfig.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                title="Facebook"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/10 border border-white/15 text-white hover:bg-[#1877F2] hover:border-[#1877F2] transition-all"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
              </a>
              <a
                href={siteConfig.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                title="YouTube"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/10 border border-white/15 text-white hover:bg-[#FF0000] hover:border-[#FF0000] transition-all"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </a>
              <a
                href={siteConfig.tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="TikTok"
                title="TikTok"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/10 border border-white/15 text-white hover:bg-black hover:border-white/40 transition-all"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.21 8.21 0 0 0 4.76 1.52V6.79a4.84 4.84 0 0 1-1-.1z" />
                </svg>
              </a>
              <a
                href={siteConfig.whatsappChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp Channel"
                title="WhatsApp Channel"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/10 border border-white/15 text-white hover:bg-[#25D366] hover:border-[#25D366] transition-all"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.14 1.59 5.95L0 24l6.3-1.65a11.88 11.88 0 0 0 5.76 1.47h.01c6.55 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.44zM12.06 21.8h-.01a9.87 9.87 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.23-.37a9.84 9.84 0 0 1-1.51-5.27c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.89 7c0 5.45-4.44 9.89-9.9 9.89zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/65">
          <p>© 2026 {dict.footer.copyright}</p>
          <div className="flex items-center gap-6">
            <Link href={`/${locale}/privacy`} className="hover:text-[#E3C878] transition-colors">
              {dict.footer.privacy}
            </Link>
            <Link href={`/${locale}/terms`} className="hover:text-[#E3C878] transition-colors">
              {dict.footer.terms}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
