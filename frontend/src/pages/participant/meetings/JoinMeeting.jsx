import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  FiLogIn,
  FiLink,
  FiArrowRight,
  FiUserPlus,
  FiShield,
  FiClock,
  FiCheckCircle,
} from "react-icons/fi";
import { apiFetch } from "../../../services/api";
import "../../moderator/dashboard/dashboard.css";
import "../../moderator/meetings/meetings.css";

/**
 * Extract meetingId from:
 * - full link: https://app.com/meet/<id>
 * - raw UUID
 */
const extractMeetingId = (input) => {
  try {
    const value = input.trim();
    if (value.startsWith("http")) {
      const url = new URL(value);
      return url.pathname.split("/").pop();
    }
    return value;
  } catch {
    return null;
  }
};

const JoinMeeting = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [meetingInput, setMeetingInput] = useState("");
  const [meetingId, setMeetingId] = useState(null);
  const [verifiedMeeting, setVerifiedMeeting] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showAskPhase, setShowAskPhase] = useState(false);

  useEffect(() => {
    if (location.state?.error) {
      setError(location.state.error);
    }
  }, [location.state]);

  /**
   * STEP 1: Verify meeting + register attendee (REST)
   */
  const handleVerify = async (e) => {
    e.preventDefault();
    setError("");

    const extractedId = extractMeetingId(meetingInput);
    if (!extractedId) {
      setError("Invalid meeting link.");
      return;
    }

    setLoading(true);
    try {
      // 🔥 REST JOIN (SOURCE OF TRUTH)
      const res = await apiFetch("/participant/meetings/join-by-id", {
        method: "POST",
        body: { meetingId: extractedId },
      });

      // Optional: fetch meeting details for preview
      const meeting = await apiFetch(
        `/participant/meetings/${extractedId}`
      );

      setMeetingId(extractedId);
      setVerifiedMeeting(meeting);
      setShowAskPhase(true);
    } catch (err) {
      setError(err?.message || "Unable to join meeting.");
    } finally {
      setLoading(false);
    }
  };

  /**
   * STEP 2: Enter live meeting (socket handles waiting room)
   */
  const handleAskToJoin = () => {
    navigate(`/participant/live/${meetingId}`);
  };

  return (
    <main className="create-meeting-page">
      <section className="create-meeting-shell">
        {!showAskPhase ? (
          <>
            <header className="create-header">
              <div className="header-icon">
                <FiLogIn />
              </div>
              <h1>Join Live Meeting</h1>
              <p>Paste the meeting link shared by the moderator.</p>
            </header>

            <form className="form-section" onSubmit={handleVerify}>
              <div className="config-card">
                <label>
                  Meeting Link
                  <div style={{ position: "relative" }}>
                    <input
                      value={meetingInput}
                      onChange={(e) => setMeetingInput(e.target.value)}
                      placeholder="https://meet-insight/meet/xxxxxxxx"
                      disabled={loading}
                      style={{ paddingLeft: "3rem" }}
                    />
                    <FiLink
                      style={{
                        position: "absolute",
                        left: "1.2rem",
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "var(--accent-primary)",
                        opacity: 0.6,
                      }}
                    />
                  </div>
                </label>
              </div>

              {error && (
                <div className="form-error" style={{ marginTop: "1.5rem" }}>
                  <span>{error}</span>
                </div>
              )}

              <button
                className="primary-action"
                type="submit"
                disabled={loading || !meetingInput.trim()}
              >
                {loading ? "Verifying..." : "Continue"}
                <FiArrowRight />
              </button>
            </form>

            <div
              className="insight-visibility-note"
              style={{ justifyContent: "center", marginTop: "2rem" }}
            >
              <FiShield />
              <span>Your session is secure and private.</span>
            </div>
          </>
        ) : (
          <div
            className="ask-to-join-ui"
            style={{ textAlign: "center", animation: "slideUp 0.5s ease" }}
          >
            <header className="create-header">
              <div
                className="header-icon"
                style={{
                  background: "rgba(59,130,246,0.1)",
                  color: "#3b82f6",
                  borderColor: "rgba(59,130,246,0.2)",
                }}
              >
                <FiUserPlus />
              </div>
              <h1>Ready to join?</h1>

              <div
                className="meeting-preview-info"
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid var(--border-soft)",
                  borderRadius: "16px",
                  padding: "1.5rem",
                  margin: "2rem 0",
                  textAlign: "left",
                }}
              >
                <h3 style={{ marginBottom: "0.5rem", color: "#fff" }}>
                  {verifiedMeeting?.title}
                </h3>
                <div
                  style={{
                    display: "flex",
                    gap: "1rem",
                    color: "var(--text-muted)",
                    fontSize: "0.85rem",
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <FiClock /> Live Session
                  </span>
                  <span style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <FiCheckCircle /> Verified
                  </span>
                </div>
              </div>

              <p>
                You’ll join immediately or wait for moderator approval if the
                waiting room is enabled.
              </p>
            </header>

            <button
              className="primary-action"
              onClick={handleAskToJoin}
              style={{ background: "#3b82f6", color: "#fff" }}
            >
              Ask to Join
              <FiArrowRight />
            </button>

            <button
              style={{
                background: "transparent",
                border: "none",
                color: "var(--text-faint)",
                marginTop: "1.5rem",
                cursor: "pointer",
                fontSize: "0.9rem",
              }}
              onClick={() => setShowAskPhase(false)}
            >
              Back to link entry
            </button>
          </div>
        )}
      </section>
    </main>
  );
};

export default JoinMeeting;
