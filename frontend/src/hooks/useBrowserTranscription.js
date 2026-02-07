import { useState, useEffect, useCallback, useRef } from "react";

/**
 * useBrowserTranscription Hook
 * Uses Web Speech API for ultra-low latency transcription.
 */
export default function useBrowserTranscription({
    enabled,
    language = "en-US",
    onResult, // (text, isFinal)
}) {
    const recognitionRef = useRef(null);
    const [isSupported] = useState(
        !!(window.SpeechRecognition || window.webkitSpeechRecognition)
    );

    useEffect(() => {
        if (!isSupported || !enabled) {
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();

        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = language;

        recognition.onresult = (event) => {
            for (let i = event.resultIndex; i < event.results.length; ++i) {
                const text = event.results[i][0].transcript;
                const isFinal = event.results[i].isFinal;
                if (text.trim()) {
                    onResult(text.trim(), isFinal);
                }
            }
        };

        let restartTimeout = null;

        recognition.onerror = (event) => {
            if (event.error === "no-speech") return;
            console.error("Speech Recognition Error:", event.error);

            // If network error, stop and wait before restarting
            if (event.error === "network") {
                recognition.stop();
            }
        };

        recognition.onend = () => {
            if (enabled && recognitionRef.current) {
                // Wait 1s before restarting to avoid network flooding/loops
                restartTimeout = setTimeout(() => {
                    if (enabled && recognitionRef.current) {
                        try {
                            recognitionRef.current.start();
                        } catch (e) { }
                    }
                }, 1000);
            }
        };

        recognitionRef.current = recognition;
        recognition.start();

        return () => {
            if (restartTimeout) clearTimeout(restartTimeout);
            if (recognitionRef.current) {
                recognitionRef.current.onend = null;
                recognitionRef.current.stop();
                recognitionRef.current = null;
            }
        };
    }, [enabled, isSupported, language, onResult]);

    return { isSupported };
}
