"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { siteConfig } from "../../lib/config";
import { Locale } from "../../lib/types";
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize,
  AlertTriangle,
  Loader2,
  CheckCircle,
  Clock,
  ShieldCheck,
} from "lucide-react";

interface VideoPlayerProps {
  locale: Locale;
  lessonId: string;
  durationSeconds: number;
  initialWatchedSeconds: number;
  isCompleted: boolean;
  onThresholdReached: () => void;
  onSessionTerminated: (reason: string) => void;
}

interface PlaybackTicket {
  provider: string;
  playback_url: string;
  session_id: string;
  expires_at: number;
  manifest_type: string;
}

export function VideoPlayer({
  locale,
  lessonId,
  durationSeconds,
  initialWatchedSeconds,
  isCompleted,
  onThresholdReached,
  onSessionTerminated,
}: VideoPlayerProps) {
  const [ticket, setTicket] = useState<PlaybackTicket | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState<boolean>(false);

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [watchedSeconds, setWatchedSeconds] = useState<number>(initialWatchedSeconds);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const duration = durationSeconds > 0 ? durationSeconds : 300;
  const minRequiredWatched = Math.floor(duration * 0.8);
  const hasReached80 = watchedSeconds >= minRequiredWatched;

  const sessionIdRef = useRef<string | null>(null);
  const currentTimeRef = useRef<number>(0);
  const isPlayingRef = useRef<boolean>(false);
  const playbackRateRef = useRef<number>(1.0);
  const hasNotified80Ref = useRef<boolean>(false);

  currentTimeRef.current = currentTime;
  isPlayingRef.current = isPlaying;
  playbackRateRef.current = playbackRate;

  const t = {
    ur: {
      loadingVideo: "ویڈیو لوڈ کی جا رہی ہے...",
      errorLoading: "ویڈیو ٹکٹ حاصل کرنے میں خرابی۔ براہ کرم صفحہ دوبارہ لوڈ کریں۔",
      conflictTitle: "نشریات روک دی گئی",
      conflictMsg: "کسی دوسرے ٹیب یا ڈیوائس پر نیا سیشن شروع ہونے کی وجہ سے یہ سیشن بند کر دیا گیا ہے۔",
      refreshSession: "تازہ سیشن شروع کریں",
      watchProgress: "دیکھنے کی پیش رفت:",
      watchRequirement: "سبق کی تکمیل کے لیے کم از کم 80% ویڈیو دیکھنا لازمی ہے۔",
      readyToComplete: "80% دیکھ لیا گیا ہے۔ اب آپ سبق مکمل نشان زد کر سکتے ہیں۔",
      speed: "رفتار",
    },
    ar: {
      loadingVideo: "جاري تحميل مشغل الفيديو...",
      errorLoading: "تعذر الحصول على تذكرة المشاهدة. يرجى إعادة تحميل الصفحة.",
      conflictTitle: "تم إيقاف التشغيل",
      conflictMsg: "تم إنهاء جلسة التشغيل لبدء جلسة جديدة من نافذة أو جهاز آخر.",
      refreshSession: "بدء جلسة جديدة",
      watchProgress: "نسبة المشاهدة:",
      watchRequirement: "يجب مشاهدة 80% على الأقل من الدرس لاكتماله بنجاح.",
      readyToComplete: "تمت مشاهدة 80% بنجاح. يمكنك الآن تأكيد إكمال الدرس.",
      speed: "السرعة",
    },
    en: {
      loadingVideo: "Initializing secure video player...",
      errorLoading: "Failed to generate video ticket. Please refresh the page.",
      conflictTitle: "Playback Suspended",
      conflictMsg: "Playback was terminated because a new session was initiated in another tab or device.",
      refreshSession: "Start Fresh Session",
      watchProgress: "Watch Progress:",
      watchRequirement: "At least 80% watch time is required to mark this lesson complete.",
      readyToComplete: "80% watch threshold reached. You may now complete this lesson.",
      speed: "Speed",
    },
  }[locale];

  // 1. Fetch video ticket & initialize playback session
  const initPlayer = useCallback(
    async (existingSessionId?: string) => {
      setIsLoading(true);
      setError(null);
      setIsConflict(false);

      try {
        const url = existingSessionId
          ? `${siteConfig.apiBaseUrl}/api/v1/lms/student/lessons/${lessonId}/video-ticket?session_id=${existingSessionId}`
          : `${siteConfig.apiBaseUrl}/api/v1/lms/student/lessons/${lessonId}/video-ticket`;

        const res = await fetch(url, { credentials: "include" });
        if (!res.ok) {
          if (res.status === 409) {
            setIsConflict(true);
            return;
          }
          throw new Error(`Failed to fetch video ticket: ${res.status}`);
        }

        const data: PlaybackTicket = await res.json();
        setTicket(data);
        sessionIdRef.current = data.session_id;
      } catch (err: unknown) {
        setError(t.errorLoading);
      } finally {
        setIsLoading(false);
      }
    },
    [lessonId, t.errorLoading]
  );

  useEffect(() => {
    initPlayer();
    setCurrentTime(0);
    setIsPlaying(false);
    hasNotified80Ref.current = false;
  }, [lessonId, initPlayer]);

  // 2. Mock video clock ticker (increments currentTime when playing)
  useEffect(() => {
    if (!isPlaying || isConflict) return;

    const interval = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + 1 * playbackRateRef.current;
        if (next >= duration) {
          setIsPlaying(false);
          return duration;
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, isConflict, duration]);

  // 3. Heartbeat loop (every 15s when session is active)
  const sendHeartbeat = useCallback(async () => {
    const sessionId = sessionIdRef.current;
    if (!sessionId || isConflict) return;

    try {
      const res = await fetch(
        `${siteConfig.apiBaseUrl}/api/v1/lms/student/lessons/${lessonId}/progress`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            session_id: sessionId,
            last_second: Math.floor(currentTimeRef.current),
            is_completed: false,
          }),
        }
      );

      if (res.status === 409) {
        setIsConflict(true);
        setIsPlaying(false);
        onSessionTerminated(t.conflictMsg);
        return;
      }

      if (res.ok) {
        // Increment watch progress credit if playback was ongoing
        if (isPlayingRef.current) {
          setWatchedSeconds((prev) => {
            const added = Math.min(15 * playbackRateRef.current, duration);
            const nextWatched = Math.min(prev + added, duration);
            if (nextWatched >= minRequiredWatched && !hasNotified80Ref.current) {
              hasNotified80Ref.current = true;
              onThresholdReached();
            }
            return nextWatched;
          });
        }
      }
    } catch {
      // Network hiccup; will retry on next tick
    }
  }, [lessonId, isConflict, onSessionTerminated, t.conflictMsg, duration, minRequiredWatched, onThresholdReached]);

  useEffect(() => {
    if (!ticket || isConflict) return;

    // Send initial ping to establish baseline
    sendHeartbeat();

    const interval = setInterval(sendHeartbeat, 15000);
    return () => clearInterval(interval);
  }, [ticket, isConflict, sendHeartbeat]);

  // 4. Ticket refresh loop (every 25m = 1500s)
  useEffect(() => {
    if (!ticket || isConflict) return;

    const refreshTimer = setInterval(() => {
      if (sessionIdRef.current) {
        initPlayer(sessionIdRef.current);
      }
    }, 1500 * 1000);

    return () => clearInterval(refreshTimer);
  }, [ticket, isConflict, initPlayer]);

  // Notify parent if already 80% initially
  useEffect(() => {
    if (initialWatchedSeconds >= minRequiredWatched && !hasNotified80Ref.current) {
      hasNotified80Ref.current = true;
      onThresholdReached();
    }
  }, [initialWatchedSeconds, minRequiredWatched, onThresholdReached]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const watchPercentage = Math.min(100, Math.round((watchedSeconds / duration) * 100));

  if (isLoading) {
    return (
      <div className="w-full aspect-video rounded-3xl bg-gray-900 flex flex-col items-center justify-center text-white gap-3 border border-[#DCE6D8]">
        <Loader2 className="w-8 h-8 animate-spin text-[#68912B]" />
        <p className="text-xs sm:text-sm text-gray-300 font-medium">{t.loadingVideo}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full aspect-video rounded-3xl bg-gray-900 flex flex-col items-center justify-center text-white p-6 text-center border border-red-500/30 gap-4">
        <AlertTriangle className="w-10 h-10 text-red-400" />
        <p className="text-sm text-gray-200 max-w-md">{error}</p>
        <button
          type="button"
          onClick={() => initPlayer()}
          className="px-4 py-2 rounded-xl bg-[#0A5F42] hover:bg-[#074631] text-xs font-semibold text-white transition-colors"
        >
          {t.refreshSession}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 409 Conflict Alert Banner */}
      {isConflict && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1.5 flex-1">
            <h4 className="text-xs font-bold uppercase tracking-wider">{t.conflictTitle}</h4>
            <p className="text-xs sm:text-sm text-amber-800 leading-relaxed">{t.conflictMsg}</p>
            <button
              type="button"
              onClick={() => initPlayer()}
              className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-800 text-white text-xs font-semibold hover:bg-amber-900 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.refreshSession}</span>
            </button>
          </div>
        </div>
      )}

      {/* Video Viewport Container */}
      <div className="relative w-full aspect-video rounded-3xl bg-black overflow-hidden shadow-md border border-[#DCE6D8] select-none group">
        {/* Mock Video Canvas / Poster */}
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-radial from-gray-800 to-black p-6 text-white text-center">
          <div className="w-16 h-16 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20 mb-3 shadow-lg group-hover:scale-105 transition-transform">
            <ShieldCheck className="w-8 h-8 text-emerald-400" />
          </div>
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-semibold tracking-wide text-gray-200">
              Noorul Huda Academy Secure Streaming Player
            </p>
            <p className="text-[10px] sm:text-xs text-gray-400 font-mono">
              Provider: {ticket?.provider} • Session: {ticket?.session_id.slice(0, 10)}...
            </p>
          </div>
        </div>

        {/* Big Center Play/Pause Overlay Click Target */}
        <button
          type="button"
          onClick={() => setIsPlaying(!isPlaying)}
          disabled={isConflict}
          className="absolute inset-0 flex items-center justify-center focus:outline-hidden"
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {!isPlaying && !isConflict && (
            <div className="w-16 h-16 rounded-full bg-[#0A5F42]/90 hover:bg-[#0A5F42] text-white flex items-center justify-center shadow-2xl transition-all transform hover:scale-110">
              <Play className="w-7 h-7 ms-1 fill-white" />
            </div>
          )}
        </button>

        {/* Video Control Bar */}
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/90 via-black/60 to-transparent p-4 flex flex-col gap-2.5">
          {/* Scrub Bar */}
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={duration}
              value={currentTime}
              onChange={(e) => setCurrentTime(Number(e.target.value))}
              disabled={isConflict}
              className="w-full h-1.5 bg-white/30 rounded-lg appearance-none cursor-pointer accent-[#68912B]"
            />
          </div>

          <div className="flex items-center justify-between text-white text-xs">
            {/* Left Controls: Play/Pause, Time */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                disabled={isConflict}
                className="p-1 hover:text-emerald-400 transition-colors"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
              </button>

              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className="p-1 hover:text-emerald-400 transition-colors"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <span className="font-mono text-[11px] text-gray-300">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            {/* Right Controls: Playback Speed Selector (Max 1.5x) */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-gray-400 hidden xs:inline">{t.speed}:</span>
              {[1.0, 1.25, 1.5].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setPlaybackRate(rate)}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-mono transition-colors ${
                    playbackRate === rate
                      ? "bg-[#0A5F42] text-white font-bold"
                      : "bg-white/10 text-gray-300 hover:bg-white/20"
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 80% Watch Requirement Progress Bar */}
      <div className="p-4 rounded-2xl bg-white border border-[#DCE6D8] shadow-xs space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-[#1C2921] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#0A5F42]" />
            {t.watchProgress}
          </span>
          <span className="font-semibold text-[#0A5F42]">
            {formatTime(watchedSeconds)} / {formatTime(duration)} ({watchPercentage}%)
          </span>
        </div>

        {/* Progress Bar Container */}
        <div className="relative w-full h-2.5 bg-[#EAF2E7] rounded-full overflow-hidden">
          {/* 80% Marker Line */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-10"
            style={{ left: "80%" }}
            title="80% Completion Threshold"
          />
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              hasReached80 ? "bg-emerald-600" : "bg-[#0A5F42]"
            }`}
            style={{ width: `${watchPercentage}%` }}
          />
        </div>

        <p className="text-[11px] text-[#4A5E52] flex items-center gap-1.5">
          {hasReached80 || isCompleted ? (
            <span className="text-emerald-700 font-semibold flex items-center gap-1">
              <CheckCircle className="w-3.5 h-3.5" />
              {t.readyToComplete}
            </span>
          ) : (
            <span>{t.watchRequirement}</span>
          )}
        </p>
      </div>
    </div>
  );
}
