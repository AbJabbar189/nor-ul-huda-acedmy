import React from "react";
import Image from "next/image";
import Link from "next/link";
import { Dictionary, Locale } from "../../lib/types";
import { BookOpen, ShieldCheck, Mail, MapPin } from "lucide-react";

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
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 rounded-full overflow-hidden border border-[#DCE6D8] bg-[#F7FAF5] p-1 shrink-0">
                <Image
                  src="/brand/logo.jpg"
                  alt="Noorul Huda Academy Logo"
                  width={48}
                  height={48}
                  className="object-contain w-full h-full"
                />
              </div>
              <div>
                <h3 className="font-bold text-lg text-[#0A5F42]">
                  {dict.site.academyName}
                </h3>
                <p className="text-xs text-[#4A5E52]">{dict.site.academyNameArabic}</p>
              </div>
            </div>
            <p className="text-sm text-[#4A5E52] leading-relaxed">
              {dict.footer.aboutAcademy}
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#EAF2E7] text-xs font-medium text-[#0A5F42]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{dict.hero.trustFeatures.feature1}</span>
            </div>
          </div>

          {/* Col 2: Academic Programs */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#0A5F42] mb-4">
              {dict.footer.academicPrograms}
            </h4>
            <ul className="space-y-2.5 text-sm">
              {dict.coursesSection.courses.map((course) => (
                <li key={course.id}>
                  <a
                    href="#courses"
                    className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors flex items-center gap-2"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#68912B]" />
                    <span>{course.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: Navigation Links */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-[#0A5F42] mb-4">
              {dict.footer.quickLinks}
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a href="#about" className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.about}
                </a>
              </li>
              <li>
                <a href="#methodology" className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.methodology}
                </a>
              </li>
              <li>
                <a href="#teachers" className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.teachers}
                </a>
              </li>
              <li>
                <a href="#resources" className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.resources}
                </a>
              </li>
              <li>
                <a href="#testimonials" className="text-[#4A5E52] hover:text-[#0A5F42] transition-colors">
                  {dict.nav.testimonials}
                </a>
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
              <span>info@noorulhuda.academy</span>
            </div>
            <div className="pt-2">
              <p className="text-xs text-[#4A5E52] leading-relaxed p-3 rounded-lg bg-[#F7FAF5] border border-[#DCE6D8]">
                {dict.coursesSection.draftNotice}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-6 border-t border-[#DCE6D8] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#4A5E52]">
          <p>© 2026 {dict.footer.copyright}</p>
          <div className="flex items-center gap-6">
            <span className="hover:text-[#0A5F42] cursor-pointer">{dict.footer.privacy}</span>
            <span className="hover:text-[#0A5F42] cursor-pointer">{dict.footer.terms}</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
