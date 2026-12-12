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
    <footer className="border-t border-[#DCE6D8] bg-white text-[#1C2921]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Col 1: Brand & Identity */}
          <div className="space-y-4">
            <Link href={`/${locale}`} className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-full overflow-hidden border border-[#DCE6D8] bg-[#F7FAF5] p-1 shrink-0">
                <Image
                  src="/brand/logo.jpg"
                  alt="Noorul Huda Academy Logo"
                  width={48}
                  height={48}
                  className="object-contain w-full h-full"
                />
              </div>
              <div className="flex flex-col justify-center brand-text-container">
                <span className="font-bold text-lg text-[#0A5F42] brand-name leading-snug">
                  {dict.site.academyName}
                </span>
                <span className="text-xs text-[#4A5E52] brand-tagline leading-snug">
                  {dict.site.academyNameArabic}
                </span>
              </div>
            </Link>
            <p className="text-sm text-[#4A5E52] leading-relaxed">
              {dict.footer.aboutAcademy}
            </p>
          </div>

          {/* Col 2: Academic Programs */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#0A5F42] mb-4">
              {dict.footer.academicPrograms}
            </h4>
            <ul className="space-y-2.5 text-sm">
              {dict.coursesSection.courses.slice(0, 1).map((course) => (
                <li key={course.id}>
                  <Link
                    href={`/${locale}/courses/${course.slug}`}
                    className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors flex items-center gap-2"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#68912B]" />
                    <span>{course.title}</span>
                  </Link>
                </li>
              ))}
              <li className="pt-1">
                <Link
                  href={`/${locale}/courses`}
                  className="text-xs font-semibold text-[#0A5F42] hover:underline"
                >
                  {dict.coursesPage.badge} →
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Navigation Links */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#0A5F42] mb-4">
              {dict.footer.quickLinks}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href={`/${locale}/about`} className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.about}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/teachers`} className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.teachers}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/blog`} className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.blog}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/faq`} className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.faq}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/contact`} className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.contact}
                </Link>
              </li>
              <li>
                <Link href={`/${locale}/login`} className="text-[#0A5F42] font-semibold hover:underline">
                  {dict.nav.studentPortal}
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Institutional Integrity & Notice */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#0A5F42] mb-4">
              {dict.footer.contactInfo}
            </h4>
            <div className="flex items-start gap-2.5 text-sm text-[#4A5E52]">
              <MapPin className="w-4 h-4 text-[#0A5F42] shrink-0 mt-0.5" />
              <span>Pakistan / Online Worldwide Platform</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-[#4A5E52]">
              <Mail className="w-4 h-4 text-[#0A5F42] shrink-0" />
              <span>{siteConfig.officialEmail || "info@noorulhuda.academy"}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-[#4A5E52]">
              <Phone className="w-4 h-4 text-[#0A5F42] shrink-0" />
              <a
                href={`https://wa.me/${siteConfig.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="hover:text-[#0A5F42] transition-colors font-medium"
              >
                {siteConfig.whatsappDisplay}
              </a>
            </div>
            <div className="pt-2 flex items-center gap-2.5">
              <a
                href={siteConfig.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#EAF2E7] border border-[#DCE6D8] text-[#0A5F42] hover:bg-[#0A5F42] hover:text-white transition-colors"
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
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#EAF2E7] border border-[#DCE6D8] text-[#0A5F42] hover:bg-[#0A5F42] hover:text-white transition-colors"
              >
                <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-6 border-t border-[#DCE6D8] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#4A5E52]">
          <p>© 2026 {dict.footer.copyright}</p>
          <div className="flex items-center gap-6">
            <Link href={`/${locale}/privacy`} className="hover:text-[#0A5F42] transition-colors">
              {dict.footer.privacy}
            </Link>
            <Link href={`/${locale}/terms`} className="hover:text-[#0A5F42] transition-colors">
              {dict.footer.terms}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
