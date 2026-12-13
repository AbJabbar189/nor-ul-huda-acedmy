import "./globals.css";
import {
  fontUrdu,
  fontArabic,
  fontArabicBody,
  fontEnglish,
  fontEnglishHeading,
} from "../lib/fonts";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      suppressHydrationWarning
      className={`${fontUrdu.variable} ${fontArabic.variable} ${fontArabicBody.variable} ${fontEnglish.variable} ${fontEnglishHeading.variable}`}
    >
      <body className="min-h-screen bg-[#F7FAF5] text-[#1C2921] antialiased">
        {children}
      </body>
    </html>
  );
}
