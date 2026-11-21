"use client";

import React, { useState, useEffect } from "react";
import { X, Download, ExternalLink, Loader2, AlertCircle, FileText, ZoomIn, ZoomOut } from "lucide-react";
import { Locale, StudentEnrollmentsDictionary } from "../../lib/types";

interface StudentReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  paymentId: string | null;
  courseTitle: string;
  locale: Locale;
  dict: StudentEnrollmentsDictionary;
}

export function StudentReceiptModal({
  isOpen,
  onClose,
  paymentId,
  courseTitle,
  locale,
  dict,
}: StudentReceiptModalProps) {
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptMediaType, setReceiptMediaType] = useState<string>("application/octet-stream");
  const [receiptFileName, setReceiptFileName] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isZoomed, setIsZoomed] = useState<boolean>(false);

  const isRtl = locale === "ur" || locale === "ar";

  useEffect(() => {
    let activeObjectUrl: string | null = null;

    if (isOpen && paymentId) {
      setIsLoading(true);
      setError(null);
      setReceiptUrl(null);
      setIsZoomed(false);

      const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const endpoint = `${baseUrl}/api/v1/lms/student/payments/${encodeURIComponent(paymentId)}/receipt`;

      fetch(endpoint, {
        method: "GET",
        credentials: "include",
      })
        .then(async (res) => {
          if (!res.ok) {
            let msg = dict.receiptError;
            try {
              const err = await res.json();
              if (err.detail) msg = err.detail;
            } catch {
              // Not JSON
            }
            throw new Error(msg);
          }

          const disposition = res.headers.get("Content-Disposition") || "";
          let fname = `receipt-${paymentId}`;
          const match = disposition.match(/filename="?([^";]+)"?/i);
          if (match && match[1]) {
            fname = match[1];
          }
          setReceiptFileName(fname);

          const blob = await res.blob();
          const contentType =
            res.headers.get("Content-Type") || blob.type || "application/octet-stream";
          setReceiptMediaType(contentType);

          activeObjectUrl = URL.createObjectURL(blob);
          setReceiptUrl(activeObjectUrl);
        })
        .catch((err) => {
          setError(err?.message || dict.receiptError);
        })
        .finally(() => {
          setIsLoading(false);
        });
    }

    return () => {
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [isOpen, paymentId, dict.receiptError]);

  if (!isOpen || !paymentId) return null;

  const isPdf =
    receiptMediaType.includes("pdf") ||
    receiptFileName.toLowerCase().endsWith(".pdf");

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      dir={isRtl ? "rtl" : "ltr"}
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl overflow-hidden border border-[#DCE6D8] animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#EAF2E7] flex items-center justify-between bg-[#F6F9F5]">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#1C2921]">
              {dict.receiptModalTitle}
            </h3>
            <p className="text-xs text-[#4A5E52] mt-0.5 truncate max-w-md">
              {courseTitle}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#4A5E52] hover:text-[#1C2921] hover:bg-white transition-colors"
            aria-label={dict.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 flex-1 overflow-y-auto bg-[#F9FAF8] flex flex-col items-center justify-center min-h-[360px]">
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-12 text-[#4A5E52]">
              <Loader2 className="w-8 h-8 animate-spin text-[#0A5F42] mb-3" />
              <p className="text-sm font-medium">{dict.receiptLoading}</p>
            </div>
          )}

          {error && !isLoading && (
            <div className="max-w-md w-full bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 text-red-700">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold">{dict.receiptError}</p>
                <p className="text-xs mt-1 text-red-600">{error}</p>
              </div>
            </div>
          )}

          {!isLoading && !error && receiptUrl && (
            <div className="w-full flex flex-col items-center">
              {isPdf ? (
                <div className="w-full h-[520px] rounded-xl overflow-hidden border border-[#DCE6D8] bg-white shadow-inner">
                  <iframe
                    src={receiptUrl}
                    title={receiptFileName}
                    className="w-full h-full"
                  />
                </div>
              ) : (
                <div className="relative w-full max-h-[520px] overflow-auto flex items-center justify-center bg-white rounded-xl border border-[#DCE6D8] p-2 shadow-inner">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={receiptUrl}
                    alt={receiptFileName}
                    className={`rounded transition-transform duration-200 ${
                      isZoomed
                        ? "scale-150 cursor-zoom-out"
                        : "max-h-[480px] w-auto object-contain cursor-zoom-in"
                    }`}
                    onClick={() => setIsZoomed(!isZoomed)}
                  />
                </div>
              )}

              {/* Action Toolbar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 w-full bg-white p-3 rounded-xl border border-[#DCE6D8]">
                <div className="flex items-center gap-2 text-xs text-[#4A5E52] truncate max-w-xs">
                  <FileText className="w-4 h-4 text-[#0A5F42] shrink-0" />
                  <span className="truncate font-mono">{receiptFileName}</span>
                </div>

                <div className="flex items-center gap-2">
                  {!isPdf && (
                    <button
                      onClick={() => setIsZoomed(!isZoomed)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE6D8] bg-white text-[#1C2921] hover:bg-[#F6F9F5] text-xs font-semibold transition-colors"
                    >
                      {isZoomed ? (
                        <>
                          <ZoomOut className="w-3.5 h-3.5" />
                          <span>-</span>
                        </>
                      ) : (
                        <>
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>+</span>
                        </>
                      )}
                    </button>
                  )}

                  <a
                    href={receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE6D8] bg-white text-[#1C2921] hover:bg-[#F6F9F5] text-xs font-semibold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{dict.receiptOpenTab}</span>
                  </a>

                  <a
                    href={receiptUrl}
                    download={receiptFileName}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A5F42] text-white hover:bg-[#084D35] text-xs font-semibold transition-colors shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{dict.receiptDownload}</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-[#EAF2E7] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-[#4A5E52] hover:bg-[#F6F9F5] border border-[#DCE6D8] transition-colors"
          >
            {dict.close}
          </button>
        </div>
      </div>
    </div>
  );
}
