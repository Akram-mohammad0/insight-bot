import { useEffect, useRef } from "react";

/**
 * Audio Streamer — Whisper Real-Time
 * - Mic → PCM16
 * - 16kHz mono
 * - 20ms chunks
 * - Auto start / stop
 */
export default function useAudioStreamer({
  enabled = false,
  audioStream,
  onAudioChunk,
}) {
  const audioCtxRef = useRef(null);
  const sourceRef = useRef(null);
  const workletNodeRef = useRef(null);
  const bufferRef = useRef([]);
  const BUFFER_SIZE = 1600; // 100ms at 16kHz

  useEffect(() => {
    if (!enabled || !audioStream || !onAudioChunk) {
      if (!enabled) {
        bufferRef.current = [];
      }
      return;
    }

    let cancelled = false;

    const initAudio = async () => {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioContext({ sampleRate: 16000 });
        audioCtxRef.current = ctx;

        // Load the worklet
        await ctx.audioWorklet.addModule("/audio-processor.js");
        if (cancelled) return;

        const source = ctx.createMediaStreamSource(audioStream);
        sourceRef.current = source;

        const workletNode = new AudioWorkletNode(ctx, "audio-processor");
        workletNodeRef.current = workletNode;

        // 🔥 Resume context (required by many browsers)
        if (ctx.state === "suspended") {
          await ctx.resume();
        }

        workletNode.port.onmessage = (event) => {
          if (cancelled) return;
          const input = event.data;

          // Collect audio samples
          for (let i = 0; i < input.length; i++) {
            bufferRef.current.push(input[i]);
          }

          // When we have enough (500ms), convert and send
          if (bufferRef.current.length >= BUFFER_SIZE) {
            const samples = bufferRef.current;
            bufferRef.current = [];

            // Float32 → PCM16
            const pcm16 = new Int16Array(samples.length);
            for (let i = 0; i < samples.length; i++) {
              pcm16[i] = Math.max(-1, Math.min(1, samples[i])) * 0x7fff;
            }

            onAudioChunk(pcm16.buffer);
          }
        };

        source.connect(workletNode);
        workletNode.connect(ctx.destination);
      } catch (err) {
        console.error("AudioWorklet initialization failed:", err);
      }
    };

    initAudio();

    return () => {
      cancelled = true;
      workletNodeRef.current?.disconnect();
      sourceRef.current?.disconnect();
      audioCtxRef.current?.close().catch(() => { });

      audioCtxRef.current = null;
      sourceRef.current = null;
      workletNodeRef.current = null;
      bufferRef.current = [];
    };
  }, [enabled, audioStream, onAudioChunk]);
}
