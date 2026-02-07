import { useRef, useState, useCallback, useEffect } from "react";

/**
 * Meeting timer (JS SAFE)
 * - Server timestamp based
 * - RAF driven
 * - No TypeScript
 */
export default function useMeetingTimer() {
  const startTimeRef = useRef(null);
  const rafRef = useRef(null);
  const pausedAtRef = useRef(null);

  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  /* ================= INTERNAL LOOP ================= */

  const loop = useCallback(() => {
    if (!startTimeRef.current) return;

    const elapsedMs = Date.now() - startTimeRef.current;
    const nextSeconds = Math.floor(elapsedMs / 1000);

    setSeconds((prev) => (prev !== nextSeconds ? nextSeconds : prev));

    rafRef.current = requestAnimationFrame(loop);
  }, []);

  /* ================= START RAF ================= */

  const startRAF = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(loop);
  }, [loop]);

  /* ================= START ================= */

  const start = useCallback(() => {
    if (running) return;

    if (pausedAtRef.current) {
      const pauseDuration = Date.now() - pausedAtRef.current;
      startTimeRef.current += pauseDuration;
      pausedAtRef.current = null;
    } else if (!startTimeRef.current) {
      startTimeRef.current = Date.now();
    }

    startRAF();
    setRunning(true);
  }, [running, startRAF]);

  /* ================= START FROM SERVER ================= */

  const startFrom = useCallback(
    (startedAt) => {
      if (!startedAt) return;

      const ts =
        typeof startedAt === "string"
          ? new Date(startedAt).getTime()
          : startedAt;

      startTimeRef.current = ts;
      pausedAtRef.current = null;

      const elapsed = Math.floor((Date.now() - ts) / 1000);
      setSeconds(elapsed > 0 ? elapsed : 0);

      startRAF();
      setRunning(true);
    },
    [startRAF]
  );

  /* ================= STOP ================= */

  const stop = useCallback(() => {
    if (!running) return;

    pausedAtRef.current = Date.now();

    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    setRunning(false);
  }, [running]);

  /* ================= RESET ================= */

  const reset = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    startTimeRef.current = null;
    pausedAtRef.current = null;
    setSeconds(0);
    setRunning(false);
  }, []);

  /* ================= CLEANUP ================= */

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  /* ================= FORMAT ================= */

  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  const formatted = [hrs, mins, secs]
    .map((v) => v.toString().padStart(2, "0"))
    .join(":");

  /* ================= API ================= */

  return {
    seconds,
    time: formatted, // 👈 IMPORTANT: LiveMeeting uses `timer.time`
    running,
    start,
    startFrom,
    stop,
    reset,
  };
}
