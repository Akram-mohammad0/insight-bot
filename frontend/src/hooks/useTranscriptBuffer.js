import { useRef, useCallback, useEffect } from "react";

/**
 * Real-time transcript buffer — PRODUCTION FINAL
 * - No duplicate sends
 * - No lost short phrases
 * - Flush-safe
 * - Long-meeting safe
 */
export default function useTranscriptBuffer({
  sendFn,
  delay = 500,
  maxChars = 300,
}) {
  const bufferRef = useRef("");
  const timeoutRef = useRef(null);
  const sendRef = useRef(sendFn);
  const destroyedRef = useRef(false);

  /* ======================
     KEEP SEND FN FRESH
  ====================== */

  useEffect(() => {
    sendRef.current = sendFn;
  }, [sendFn]);

  /* ======================
     TIMER CONTROL
  ====================== */

  const clearTimer = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  /* ======================
     FLUSH
  ====================== */

  const flushInternal = useCallback(() => {
    if (destroyedRef.current) return;

    clearTimer();

    const text = bufferRef.current.trim();
    bufferRef.current = "";

    if (text) {
      sendRef.current?.(text);
    }
  }, []);

  /* ======================
     PUSH CHUNK
  ====================== */

  const push = useCallback(
    (text) => {
      if (destroyedRef.current) return;
      if (!text || !text.trim()) return;

      bufferRef.current +=
        (bufferRef.current ? " " : "") + text.trim();

      // Hard cap → immediate flush
      if (bufferRef.current.length >= maxChars) {
        flushInternal();
        return;
      }

      clearTimer();
      timeoutRef.current = setTimeout(flushInternal, delay);
    },
    [delay, maxChars, flushInternal]
  );

  /* ======================
     MANUAL FLUSH
  ====================== */

  const flush = useCallback(() => {
    flushInternal();
  }, [flushInternal]);

  /* ======================
     CLEANUP
  ====================== */

  useEffect(() => {
    return () => {
      destroyedRef.current = true;
      clearTimer();
      bufferRef.current = "";
    };
  }, []);

  return {
    push,
    flush,
  };
}
