import { useState, useCallback } from "react";

export default function useLiveCaptions(limit = 5, mergeWindow = 1200) {
  const [captions, setCaptions] = useState([]);

  const addCaption = useCallback((payload) => {
    if (!payload?.text) return;

    setCaptions((prev) => {
      const now = Date.now();
      const last = prev[prev.length - 1];

      // 🔁 Merge if same speaker + close in time
      if (
        last &&
        last.speaker === payload.speaker &&
        now - last.ts < mergeWindow
      ) {
        return [
          ...prev.slice(0, -1),
          {
            ...last,
            text: payload.text,
            ts: now,
          },
        ];
      }

      // ➕ Otherwise append
      return [
        ...prev,
        {
          speaker: payload.speaker,
          text: payload.text,
          ts: now,
        },
      ].slice(-limit);
    });
  }, [limit, mergeWindow]);

  return {
    captions,
    addCaption,
  };
}
