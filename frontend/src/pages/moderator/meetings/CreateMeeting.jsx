import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiZap,
  FiCalendar,
  FiAlertCircle,
  FiCopy,
  FiCheck,
  FiArrowRight,
  FiEdit3,
} from "react-icons/fi";

import { useAuth } from "../../../hooks/useAuth";
import { apiFetch } from "../../../services/api";
import "./meetings.css";

const CreateMeeting = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  /* ================= STATE ================= */
  const [meetingType, setMeetingType] = useState("instant");
  const [title, setTitle] = useState("");
  const [agenda, setAgenda] = useState("");
  const [dateTime, setDateTime] = useState("");
  const [platform, setPlatform] = useState("Internal");
  const [settings, setSettings] = useState({
    anonymity: true,
    autoTranscribe: true,
  });

  const [accessCode, setAccessCode] = useState("");

  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [meetingLink, setMeetingLink] = useState("");
  const [copied, setCopied] = useState(false);

  const [liveMeeting, setLiveMeeting] = useState(null);
  const [checkingLive, setCheckingLive] = useState(true);
  const submittingRef = useRef(false);

  /* ================= ROLE GUARD & LIVE CHECK ================= */
  useEffect(() => {
    if (!user) return;
    if (user.role !== "moderator") {
      navigate("/participant", { replace: true });
      return;
    }

    // Check for existing live meeting
    apiFetch("/moderator/meetings?status=live")
      .then((meetings) => {
        if (meetings && meetings.length > 0) {
          setLiveMeeting(meetings[0]);
        }
      })
      .finally(() => {
        setCheckingLive(false);
      });
  }, [user, navigate]);

  /* ================= RESET ON TYPE CHANGE ================= */
  useEffect(() => {
    setMeetingLink("");
    setCopied(false);
    setError("");
  }, [meetingType]);

  /* ================= VALIDATION ================= */
  const validate = useCallback(() => {
    if (!user) return "Authentication required.";
    if (!title.trim()) return "Meeting title is required.";

    if (meetingType === "scheduled") {
      if (!dateTime) return "Please select date and time.";
      if (new Date(dateTime).getTime() <= Date.now()) {
        return "Scheduled time must be in the future.";
      }
    }

    return null;
  }, [user, title, meetingType, dateTime]);

  /* ================= CREATE MEETING ================= */
  const handleCreateMeeting = useCallback(async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;

    if (!user) {
      navigate("/login", { replace: true });
      submittingRef.current = false;
      return;
    }

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      submittingRef.current = false;
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const meeting = await apiFetch("/moderator/meetings", {
        method: "POST",
        body: {
          title: title.trim(),
          agenda: agenda ? agenda.trim() : null,
          scheduled_at: meetingType === "scheduled" ? dateTime : null,
          platform: platform,
          settings: settings
        },
      });

      if (meeting?.accessCode) {
        setAccessCode(meeting.accessCode);
      }

      if (!meeting?.id) {
        throw new Error("Meeting creation failed.");
      }

      /**
       * IMPORTANT FIX:
       * Instant meetings should NOT auto-start transcription.
       * Moderator must explicitly start the meeting from lobby.
       */
      if (meetingType === "instant") {
        navigate(`/moderator/live/${meeting.id}`, { replace: true });
        return;
      }

      // Scheduled meeting → show universal access link
      setMeetingLink(
        `${window.location.origin}/join/${meeting.id}`
      );
    } catch (err) {
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    user,
    title,
    agenda,
    dateTime,
    meetingType,
    navigate,
    validate,
  ]);

  /* ================= COPY LINK ================= */
  const handleCopyLink = async () => {
    if (!meetingLink || !navigator.clipboard) {
      setError("Clipboard not supported.");
      return;
    }

    try {
      await navigator.clipboard.writeText(meetingLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      setError("Failed to copy link.");
    }
  };

  /* ================= RENDER ================= */
  if (checkingLive) {
    return (
      <main className="create-meeting-page">
        <div className="loading-state">
          <div className="spinner-border" />
          <p>Verifying session status...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="create-meeting-page">
      <section className="create-meeting-shell">
        <header className="create-header">
          <div className="header-icon">
            <FiEdit3 />
          </div>
          <h1>Create meeting</h1>
          <p>Configure how AI listens, transcribes, and extracts insights.</p>
        </header>

        {liveMeeting ? (
          <div className="live-meeting-warning">
            <div className="warning-icon">
              <div className="pulse-dot" />
            </div>
            <div className="warning-text">
              <h3>Live session in progress</h3>
              <p>You are currently hosting "<strong>{liveMeeting.title}</strong>". Please end that session before creating a new one.</p>
            </div>
            <button
              className="primary-action"
              onClick={() => navigate(`/moderator/live/${liveMeeting.id}`)}
              style={{ marginTop: '1.5rem', width: 'auto', padding: '12px 24px' }}
            >
              Rejoin meeting
              <FiArrowRight />
            </button>
          </div>
        ) : (
          <>
            {/* MEETING TYPE */}
            <section className="form-section">
              <h3 className="section-title">Meeting type</h3>

              <div className="meeting-type-grid">
                <button
                  type="button"
                  className={`type-card ${meetingType === "instant" ? "active" : ""}`}
                  onClick={() => setMeetingType("instant")}
                  disabled={isSubmitting}
                >
                  <FiZap />
                  <div className="type-text">
                    <span className="type-title">Instant meeting</span>
                    <span className="type-subtitle">Start immediately</span>
                  </div>
                </button>

                <button
                  type="button"
                  className={`type-card ${meetingType === "scheduled" ? "active" : ""}`}
                  onClick={() => setMeetingType("scheduled")}
                  disabled={isSubmitting}
                >
                  <FiCalendar />
                  <div className="type-text">
                    <span className="type-title">Scheduled meeting</span>
                    <span className="type-subtitle">Create for later</span>
                  </div>
                </button>
              </div>
            </section>

            {/* MEETING CONTEXT */}
            <section className="form-section">
              <h3 className="section-title">Meeting context</h3>

              <div className="config-card">
                <label>
                  Title
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={isSubmitting}
                  />
                </label>

                <label>
                  Agenda (optional)
                  <textarea
                    value={agenda}
                    onChange={(e) => setAgenda(e.target.value)}
                    disabled={isSubmitting}
                  />
                </label>

                {meetingType === "scheduled" && (
                  <label>
                    Date & time
                    <input
                      type="datetime-local"
                      value={dateTime}
                      onChange={(e) => setDateTime(e.target.value)}
                      disabled={isSubmitting}
                    />
                  </label>
                )}
              </div>
            </section>


            {error && (
              <div className="form-error">
                <FiAlertCircle />
                <span>{error}</span>
              </div>
            )}

            <button
              className="primary-action"
              onClick={handleCreateMeeting}
              disabled={isSubmitting}
            >
              {meetingType === "instant" ? "Create meeting" : "Schedule meeting"}
              <FiArrowRight />
            </button>

            {meetingLink && (
              <div className="meeting-success-box">
                <div className="meeting-link-box">
                  <div className="box-label">
                    <strong>Meeting link</strong>
                    <span>Share this with your participants</span>
                  </div>
                  <div className="link-row">
                    <input value={meetingLink} readOnly />
                    <button onClick={handleCopyLink}>
                      {copied ? <FiCheck /> : <FiCopy />}
                    </button>
                  </div>
                </div>

                <div className="meeting-code-box">
                  <div className="box-label">
                    <strong>Access code</strong>
                    <span>Participants can also join using this code</span>
                  </div>
                  <div className="code-display">
                    {accessCode || "------"}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
};

export default CreateMeeting;
