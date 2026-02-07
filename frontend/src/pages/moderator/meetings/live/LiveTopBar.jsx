import { useState, useEffect } from "react";
import { FiMicOff, FiClock } from "react-icons/fi";

export default function LiveTopBar({
  title = "Live meeting",
  time, // This is meeting duration (elapsed)
  isTranscribing = true,
  isFullscreen = false,
  isModerator = false,
}) {
  const [clock, setClock] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedClock = clock.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });

  /**
   * FULLSCREEN RULE (Google Meet style)
   */
  if (isFullscreen) return null;

  return (
    <header className="meet-topbar">
      <div className="meet-topbar-left">
        <div className="meet-brand">
        </div>
        <div className="meet-topbar-divider" />
        <div className="live-badge">
          <div className="live-badge-dot" />
          Live
        </div>
        <div className="meet-title">{title}</div>
        <div className="meet-topbar-divider" />
        <div className="meet-timer-wrapper">
          <span className="meet-duration">{time}</span>
        </div>
      </div>

      <div className="meet-status-indicator">
        {isTranscribing ? (
          <>
            <div className="transcribing-wave">
              <div className="wave-bar" />
              <div className="wave-bar" />
              <div className="wave-bar" />
            </div>
            <span className="status-text">Listening & Transcribing</span>
          </>
        ) : (
          <>
            <FiMicOff style={{ color: "var(--live-color-danger)" }} />
            <span
              className="status-text"
              style={{ color: "var(--live-color-danger)" }}
            >
              Transcription Paused
            </span>
          </>
        )}
      </div>

      <div className="meet-topbar-right">
        <div className="real-time-clock">
          <FiClock className="clock-icon" />
          <span>{formattedClock}</span>
        </div>
      </div>
    </header>
  );
}
