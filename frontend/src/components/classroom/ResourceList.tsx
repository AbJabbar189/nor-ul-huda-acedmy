"use client";

import React, { useState } from "react";
import { siteConfig } from "../../lib/config";
import { Locale } from "../../lib/types";
import {
  Download,
  FileText,
  FileArchive,
  FileSpreadsheet,
  FileCode,
  ShieldAlert,
  Loader2,
  CheckCircle2,
} from "lucide-react";

export interface LessonResourceItem {
  id: string;
  title: string;
  description?: string | null;
  file_path: string;
  file_size_bytes: number;
  is_protected: boolean;
  download_count: number;
}

interface ResourceListProps {
  locale: Locale;
  resources: LessonResourceItem[];
}

export function ResourceList({ locale, resources }: ResourceListProps) {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  if (!resources || resources.length === 0) {
    return null;
  }

  const t = {
    ur: {
      title: "تعلیمی وسائل و معاون کتب",
      downloadBtn: "ڈاؤن لوڈ کریں",
      downloading: "ڈاؤن لوڈ جاری...",
      protectedBadge: "محفوظ مواد",
      downloads: "ڈاؤن لوڈز",
    },
    ar: {
      title: "المرفقات والوسائل التعليمية",
      downloadBtn: "تحميل الملف",
      downloading: "جاري التحميل...",
      protectedBadge: "محتوى محمي",
      downloads: "مرات التحميل",
    },
    en: {
      title: "Lesson Attachments & Resources",
      downloadBtn: "Download",
      downloading: "Downloading...",
      protectedBadge: "Protected",
      downloads: "downloads",
    },
  }[locale];

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes <= 0) return "—";
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    return `${mb.toFixed(1)} MB`;
  };

  const getFileIcon = (filePath: string) => {
    const ext = filePath.split(".").pop()?.toLowerCase();
    switch (ext) {
      case "pdf":
        return <FileText className="w-5 h-5 text-red-500 shrink-0" />;
      case "zip":
      case "rar":
        return <FileArchive className="w-5 h-5 text-amber-500 shrink-0" />;
      case "xlsx":
      case "csv":
        return <FileSpreadsheet className="w-5 h-5 text-emerald-500 shrink-0" />;
      default:
        return <FileCode className="w-5 h-5 text-[#0A5F42] shrink-0" />;
    }
  };

  const handleDownload = async (resItem: LessonResourceItem) => {
    setDownloadingId(resItem.id);
    try {
      const downloadUrl = `${siteConfig.apiBaseUrl}/api/v1/lms/student/resources/${resItem.id}/download`;
      // Open in window or trigger native authenticated download
      window.open(downloadUrl, "_blank");
    } finally {
      setTimeout(() => setDownloadingId(null), 1000);
    }
  };

  return (
    <div className="rounded-3xl bg-white border border-[#DCE6D8] p-6 shadow-xs space-y-4">
      <div className="flex items-center gap-2 text-sm font-bold text-[#0A5F42]">
        <Download className="w-4 h-4 text-[#0A5F42]" />
        <h3>{t.title}</h3>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {resources.map((res) => {
          const isDownloading = downloadingId === res.id;

          return (
            <div
              key={res.id}
              className="p-3.5 rounded-2xl bg-[#F7FAF5] border border-[#DCE6D8] flex items-center justify-between gap-3 hover:bg-[#EAF2E7]/50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {getFileIcon(res.file_path)}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1C2921] truncate">
                    {res.title}
                  </p>
                  <p className="text-[11px] text-[#4A5E52] flex items-center gap-2">
                    <span>{formatFileSize(res.file_size_bytes)}</span>
                    {res.download_count > 0 && (
                      <span>• {res.download_count} {t.downloads}</span>
                    )}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDownload(res)}
                disabled={isDownloading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#0A5F42] hover:text-white text-[#0A5F42] border border-[#DCE6D8] text-xs font-semibold transition-all shrink-0 shadow-2xs"
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t.downloading}</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.downloadBtn}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
