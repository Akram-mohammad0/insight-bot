import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    FiPlay,
    FiLogIn,
    FiClock,
    FiActivity,
    FiZap,
    FiCheckCircle,
    FiCpu,
    FiArrowRight,
    FiUsers,
    FiLayers,
    FiAward,
    FiCalendar,
    FiFileText
} from "react-icons/fi";

import { useAuth } from "../../../hooks/useAuth";
import { apiFetch } from "../../../services/api";

import "../../moderator/dashboard/dashboard.css";
import "./participant-dashboard.css";

const ParticipantDashboard = () => {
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
                    apiFetch("/participant/meetings?status=live"),
                    apiFetch("/participant/meetings?status=upcoming"),
                    apiFetch("/participant/meetings?status=ended"),
                    apiFetch("/participant/stats"),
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
                        const insights = await apiFetch(`/participant/meetings/${past[0].id}/insights`);
                        if (!cancelled && insights.status === "ready") {
                            setLatestInsights({
                                ...insights,
                                meetingTitle: past[0].title,
                                meetingId: past[0].id
                            });
                        }
                    } catch {
                        // silent
                    }
                }

            } catch (err) {
                console.error("Dashboard load failed:", err);
                if (err?.message?.includes("Unauthorized")) {
                    logout();
                    navigate("/login", { replace: true });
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
                <p>Initializing Your Workspace...</p>
            </div>
        );
    }

    return (
        <div className="mod-dashboard participant-dashboard">
            <div className="mod-dashboard-inner">

                <header className="mod-dashboard-header">
                    <div className="header-text">
                        <h1>Participant Workspace</h1>
                        <p>Access your live sessions and personal AI-driven meeting summaries.</p>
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
                            <span className="stat-label">Conferences Joined</span>
                        </div>
                    </div>
                    <div className="mod-stat-card-small">
                        <FiUsers className="stat-icon" />
                        <div className="stat-data">
                            <span className="stat-value">{upcomingMeetings.length}</span>
                            <span className="stat-label">Upcoming Invites</span>
                        </div>
                    </div>
                    <div className="mod-stat-card-small">
                        <FiAward className="stat-icon" />
                        <div className="stat-data">
                            <span className="stat-value">{stats?.insights || 0}</span>
                            <span className="stat-label">Contributions</span>
                        </div>
                    </div>
                    <div className="mod-stat-card-small clickable" onClick={() => navigate("/participant/history")}>
                        <div className="stat-icon-wrapper">
                            <FiCalendar className="stat-icon" />
                        </div>
                        <div className="stat-data">
                            <span className="stat-value">{pastMeetings.length}</span>
                            <span className="stat-label">History Archive</span>
                        </div>
                    </div>
                </section>

                <div className="mod-dashboard-grid">
                    {/* MAIN COLUMN */}
                    <div className="mod-main-col">

                        {/* JOIN / HERO SECTION */}
                        <section className="mod-hero-section">
                            <div className="mod-card mod-card-welcome">
                                <div className="card-body">
                                    <h2>Ready to collaborate?</h2>
                                    <p>Join an ongoing meeting by entering the room ID or meeting link.</p>
                                    <div className="card-actions">
                                        <button
                                            className="mod-btn mod-btn-primary"
                                            onClick={() => navigate("/participant/join-meeting")}
                                        >
                                            <FiLogIn /> Join Meeting Now
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* LATEST INSIGHTS */}
                        {latestInsights && (
                            <section className="mod-section">
                                <div className="section-header">
                                    <FiZap />
                                    <h2>Your Last Session Recap</h2>
                                </div>
                                <div className="mod-card mod-insights-preview">
                                    <div className="insights-preview-header">
                                        <div className="insight-title-group">
                                            <h3>{latestInsights.meetingTitle}</h3>
                                            <small>Key takeaways from your most recent attendance</small>
                                        </div>
                                        <button
                                            className="mod-link-btn"
                                            onClick={() => navigate(`/participant/insights?meeting=${pastMeetings[0]?.id}`)}
                                        >
                                            Full Analysis <FiArrowRight />
                                        </button>
                                    </div>
                                    <div className="insights-preview-content">
                                        <div className="insight-block">
                                            <h4><FiFileText /> Executive Summary</h4>
                                            <p>{latestInsights.summary || "No summary available."}</p>
                                        </div>
                                    </div>
                                </div>
                            </section>
                        )}
                    </div>

                    {/* SIDEBAR COLUMN */}
                    <div className="mod-side-col">
                        {/* UPCOMING */}
                        <section className="mod-section">
                            <div className="section-header">
                                <FiClock />
                                <h2>Upcoming Meetings</h2>
                            </div>
                            <div className="mod-list">
                                {upcomingMeetings.length === 0 ? (
                                    <div className="mod-card-empty">
                                        <p>No invitations found</p>
                                    </div>
                                ) : (
                                    upcomingMeetings.slice(0, 3).map(m => (
                                        <div key={m.id} className="mod-list-item-compact">
                                            <div className="item-info">
                                                <strong>{m.title}</strong>
                                                <span>{m.scheduled_at ? new Date(m.scheduled_at).toLocaleDateString() : 'Pending'}</span>
                                            </div>
                                            <button
                                                className="mod-icon-btn"
                                                onClick={() => navigate(`/participant/live/${m.id}`)}
                                            >
                                                <FiLogIn />
                                            </button>
                                        </div>
                                    ))
                                )}
                                <button className="mod-view-all" onClick={() => navigate("/participant/join-meeting")}>
                                    + Join with ID
                                </button>
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ParticipantDashboard;
