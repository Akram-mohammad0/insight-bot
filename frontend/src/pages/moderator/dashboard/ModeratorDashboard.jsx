import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiPlay,
  FiPlus,
  FiClock,
  FiUsers,
  FiLayers,
  FiAward,
  FiCalendar,
  FiActivity,
  FiZap,
  FiFileText,
  FiCheckCircle
} from "react-icons/fi";

import { useAuth } from "../../../hooks/useAuth";
import { apiFetch } from "../../../services/api";

import "./dashboard.css";

const ModeratorDashboard = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading, logout } = useAuth();

  const [activeMeeting, setActiveMeeting] = useState(null);
  const [upcomingMeetings, setUpcomingMeetings] = useState([]);
  const [pastMeetings, setPastMeetings] = useState([]);
  const [latestInsights, setLatestInsights] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  /* =====================
     LOAD DASHBOARD
  ===================== */

  useEffect(() => {
    if (authLoading) return;

    // ✅ FIX #1: wait until JWT exists
    const token = localStorage.getItem("access_token");
    if (!token) return;

    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    let cancelled = false;

    const loadDashboard = async () => {
      try {
        const [
          liveMeetings,
          upcoming,
          ended,
          statsData,
        ] = await Promise.all([
          apiFetch("/moderator/meetings?status=live"),
          apiFetch("/moderator/meetings?status=upcoming"),
          apiFetch("/moderator/meetings?status=ended"),
          apiFetch("/moderator/stats"),
        ]);

        if (cancelled) return;

        setActiveMeeting(liveMeetings?.[0] || null);
        setUpcomingMeetings(upcoming || []);
        const past = ended || [];
        setPastMeetings(past);
        setStats(statsData);

        // Fetch insights for the most recent past meeting
        if (past.length > 0) {
          try {
            const insights = await apiFetch(
              `/moderator/meetings/${past[0].id}/insights`
            );
            if (!cancelled && insights.status === "ready") {
              setLatestInsights({
                ...insights,
                meetingTitle: past[0].title,
                meetingId: past[0].id
              });
            }
          } catch {
            // silent fail (non-blocking)
          }
        }

      } catch (err) {
        console.error("Dashboard load failed:", err);

        // ✅ FIX #2: hard logout on auth failure
        if (
          err?.message?.includes("Unauthorized") ||
          err?.message?.includes("Forbidden")
        ) {
          logout();
          navigate("/login", { replace: true });
          return;
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadDashboard();
    return () => { cancelled = true; };
  }, [user, authLoading, logout, navigate]);

  if (authLoading || loading) {
    return (
      <div className="mod-loading-screen">
        <div className="mod-spinner"></div>
        <p>Initializing Dashboard...</p>
      </div>
    );
  }

  const startMeeting = async (meetingId) => {
    try {
      await apiFetch(
        `/moderator/meetings/${meetingId}/start`,
        { method: "PATCH" }
      );
      navigate(`/moderator/live/${meetingId}`);
    } catch {
      alert("Failed to start meeting.");
    }
  };

  return (
    <div className="mod-dashboard">
      <div className="mod-dashboard-inner">

        <header className="mod-dashboard-header">
          <div className="header-text">
            <h1>Moderator Dashboard</h1>
            <p>Your command center for AI-powered meeting transcription and insights.</p>
          </div>
          <div className="header-meta">
            <span className="mod-user-badge">
              {user.name || user.email}
            </span>
          </div>
        </header>

        {/* STATS OVERVIEW ROW */}
        <section className="mod-stats-row">
          <div className="mod-stat-card-small">
            <FiLayers className="stat-icon" />
            <div className="stat-data">
              <span className="stat-value">{stats?.meetings || 0}</span>
              <span className="stat-label">Total Sessions</span>
            </div>
          </div>
          <div className="mod-stat-card-small">
            <FiUsers className="stat-icon" />
            <div className="stat-data">
              <span className="stat-value">{stats?.insights || 0}</span>
              <span className="stat-label">Active Users</span>
            </div>
          </div>
          <div className="mod-stat-card-small">
            <FiAward className="stat-icon" />
            <div className="stat-data">
              <span className="stat-value">{stats?.actions || 0}</span>
              <span className="stat-label">Action Items</span>
            </div>
          </div>
          <div className="mod-stat-card-small clickable" onClick={() => navigate("/moderator/history")}>
            <FiCalendar className="stat-icon" />
            <div className="stat-data">
              <span className="stat-value">{pastMeetings.length}</span>
              <span className="stat-label">Past Sessions</span>
            </div>
          </div>
        </section>

        <div className="mod-dashboard-grid">
          {/* MAIN COLUMN */}
          <div className="mod-main-col">

            {/* HERO SECTION */}
            <section className="mod-hero-section">
              {activeMeeting ? (
                <div className="mod-card mod-card-active-meeting">
                  <div className="card-header">
                    <div className="badge-live">LIVE NOW</div>
                    <FiActivity className="icon-pulse" />
                  </div>
                  <div className="card-body">
                    <h2>{activeMeeting.title}</h2>
                    <p>Transcription and insights are being generated in real-time.</p>
                    <div className="card-actions">
                      <button
                        className="mod-btn mod-btn-primary"
                        onClick={() =>
                          navigate(`/moderator/live/${activeMeeting.id}`)
                        }
                      >
                        <FiPlay /> Resume Meeting Room
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mod-card mod-card-welcome">
                  <div className="card-body">
                    <h2>Ready for your next meeting?</h2>
                    <p>Start an instant meeting with full AI transcription and summary capabilities.</p>
                    <div className="card-actions">
                      <button
                        className="mod-btn mod-btn-primary"
                        onClick={() =>
                          navigate("/moderator/create-meeting")
                        }
                      >
                        <FiPlus /> New Instant Meeting
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* LATEST INSIGHTS */}
            {latestInsights && (
              <section className="mod-section">
                <div className="section-header">
                  <FiZap />
                  <h2>Latest Meeting Analysis</h2>
                </div>
                <div className="mod-card mod-insights-preview">
                  <div className="insights-preview-header">
                    <div className="insight-title-group">
                      <h3>{latestInsights.meetingTitle}</h3>
                      <small>Generated from your last completed session</small>
                    </div>
                    <button
                      className="mod-link-btn"
                      onClick={() => navigate(`/moderator/insights?meeting=${pastMeetings[0]?.id}`)}
                    >
                      View Full Report →
                    </button>
                  </div>
                  <div className="insights-preview-content">
                    <div className="insight-block">
                      <h4><FiFileText /> Executive Summary</h4>
                      <p>{latestInsights.summary || "No summary available for this meeting."}</p>
                    </div>
                    {latestInsights.actionItems && latestInsights.actionItems.length > 0 && (
                      <div className="insight-grid-small">
                        <div className="insight-block">
                          <h4><FiCheckCircle /> Key Action Items</h4>
                          <ul>
                            {latestInsights.actionItems.slice(0, 3).map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}
          </div>

          {/* SIDEBAR COLUMN */}
          <div className="mod-side-col">

            {/* UPCOMING MEETINGS */}
            <section className="mod-section">
              <div className="section-header">
                <FiClock />
                <h2>Upcoming</h2>
              </div>
              <div className="mod-list">
                {upcomingMeetings.length === 0 ? (
                  <div className="mod-card-empty">
                    <p>None scheduled</p>
                  </div>
                ) : (
                  upcomingMeetings.slice(0, 3).map(m => (
                    <div key={m.id} className="mod-list-item-compact">
                      <div className="item-info">
                        <strong>{m.title}</strong>
                        <span>{m.scheduled_at ? new Date(m.scheduled_at).toLocaleDateString() : 'Instant'}</span>
                      </div>
                      <button
                        className="mod-icon-btn"
                        onClick={() => startMeeting(m.id)}
                        title="Start Meeting"
                      >
                        <FiPlay />
                      </button>
                    </div>
                  ))
                )}
                <button className="mod-view-all" onClick={() => navigate("/moderator/create-meeting")}>
                  + Schedule New
                </button>
              </div>
            </section>

          </div>
        </div>
      </div>
    </div>
  );
};

export default ModeratorDashboard;
