/**
 * Browser Speech-to-Text — DISABLED (INTENTIONAL)
 *
 * Reason:
 * - Whisper is the single source of truth
 * - Prevents mic conflicts
 * - Prevents duplicate captions
 * - Keeps API stable for future fallback
 *
 * DO NOT REMOVE.
 * DO NOT AUTO-ENABLE.
 */

export default function useBrowserSTT({
  onText,
  enabled = false,
  lang = "en-US",
} = {}) {
  // Explicitly do nothing
  return {
    start: () => {},
    stop: () => {},
    supported: false,
  };
}
