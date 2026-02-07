import { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Calendar,
  Trash2,
  AlertTriangle,
  ChevronRight,
  Clock,
  Layout,
  Filter,
  MoreVertical,
  BarChart3,
} from "lucide-react";

import { useAuth } from "../../../hooks/useAuth";
import { apiFetch } from "../../../services/api";
import { getSocket } from "../../../services/socket";
import "./meetings.css";

const REFRESH_INTERVAL = 30_000;

export default function MeetingHistory() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [meetings, setMeetings] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const mountedRef = useRef(false);
  const intervalRef = useRef(null);
  const fetchingRef = useRef(false);

  /* =====================
     LOAD ENDED MEETINGS
  ===================== */

  const loadMeetings = async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;

    try {
      const rolePath = user?.role === "participant" ? "/participant" : "/moderator";
      const data = await apiFetch(`${rolePath}/meetings?status=ended`);
      if (!mountedRef.current) return;
      setMeetings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load meeting history", err);
    } finally {
      fetchingRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    loadMeetings();

    // 🔥 SOCKET INTEGRATION (REAL-TIME UPDATES)
    let socket = null;
    try {
      socket = getSocket();

      const token = localStorage.getItem("token") || localStorage.getItem("access_token");
      if (token && !socket.connected) {
        socket.auth = { token };
        socket.connect();
      }

      socket.on("insights_ready", (data) => {
        console.log("🚀 Real-time: Insights ready for meeting:", data.meetingId);
        loadMeetings();
      });

      socket.on("connect", () => console.log("✅ MeetingHistory Socket Connected"));
      socket.on("connect_error", (err) => console.warn("❌ MeetingHistory Socket Error:", err));
    } catch (err) {
      console.error("Socket failed in MeetingHistory", err);
    }

    intervalRef.current = setInterval(loadMeetings, REFRESH_INTERVAL);

    const handleVisibility = () => {
      if (document.hidden) {
        clearInterval(intervalRef.current);
      } else {
        intervalRef.current = setInterval(loadMeetings, REFRESH_INTERVAL);
        loadMeetings(); // Refresh on wake
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      mountedRef.current = false;
      if (intervalRef.current) clearInterval(intervalRef.current);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (socket) {
        socket.off("insights_ready");
      }
    };
  }, []);

  /* =====================
     SEARCH
  ===================== */

  const filteredMeetings = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return meetings;
    return meetings.filter((m) =>
      m.title?.toLowerCase().includes(q)
    );
  }, [meetings, query]);

  /* =====================
     DELETE (FIXED)
  ===================== */

  const deleteMeeting = async (meetingId, e) => {
    if (e) e.stopPropagation();
    console.log(`🚀 Attempting to delete meeting: ${meetingId}`);

    if (deletingId) return;
    setDeletingId(meetingId);
    setConfirmId(null); // Clear overlay immediately to show responsiveness

    try {
      // Optimistic Update
      setMeetings(prev => prev.filter(m => m.id !== meetingId));

      const result = await apiFetch(`/moderator/meetings/${meetingId}`, {
        method: "DELETE"
      });

      console.log("✅ Delete successful:", result);
    } catch (err) {
      console.error("❌ Delete failed:", err);
      // Rollback on failure
      loadMeetings();
      alert(`Delete failed: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  /* =====================
     LOADING STATE
  ===================== */

  if (loading) {
    return (
      <div className="history-page-root">
        <div className="history-skeleton">
          <div className="skeleton-header" />
          {[1, 2, 3].map(i => (
            <div key={i} className="skeleton-card" />
          ))}
        </div>
      </div>
    );
  }

  /* =====================
     RENDER
  ===================== */

  return (
    <div className="history-page-root">
      <div className="history-container">
        {/* TOP HEADER */}
        <header className="history-top-bar">
          <div className="header-info">
            <h1 className="header-title">Meeting Session Records</h1>
            <p className="header-subtitle">Analyze transcripts and AI-generated insights from past sessions.</p>
          </div>

          <div className="header-controls">
            <div className="search-wrapper">
              <Search size={18} className="search-icon" />
              <input
                type="text"
                placeholder="Search by title..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <button className="filter-toggle">
              <Filter size={18} />
              <span>Filters</span>
            </button>
          </div>
        </header>

        {/* STATS OVERVIEW */}
        <div className="history-stats">
          <div className="stat-card">
            <span className="stat-label">Total Sessions</span>
            <span className="stat-value">{meetings.length}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Last Activity</span>
            <span className="stat-value">
              {meetings[0] ? new Date(meetings[0].createdAt || meetings[0].created_at).toLocaleDateString() : 'None'}
            </span>
          </div>
        </div>

        {/* LIST AREA */}
        <section className="history-list-area">
          {filteredMeetings.length === 0 ? (
            <div className="empty-state-v2">
              <div className="empty-icon-circle">
                <Layout size={32} />
              </div>
              <h3>No Record Found</h3>
              <p>Try refining your search or create a new session to get started.</p>
            </div>
          ) : (
            <div className="session-grid">
              {filteredMeetings.map((meeting) => {
                const date = new Date(meeting.createdAt || meeting.created_at);
                const isConfirming = confirmId === meeting.id;

                return (
                  <div key={meeting.id} className={`session-card ${isConfirming ? 'confirming' : ''}`}>
                    <div className="card-top">
                      <div className="session-icon">
                        <Clock size={20} />
                      </div>
                      <div className="session-main">
                        <h3 className="session-title">{meeting.title}</h3>
                        <div className="session-meta">
                          <Calendar size={13} />
                          <span>{date.toLocaleDateString()}</span>
                          <span className="dot">•</span>
                          <span>{date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                      <div className="session-status">
                        {meeting.insightsStatus === "ready" || meeting.hasInsights ? (
                          <span className="status-badge ended">Insights Ready</span>
                        ) : meeting.insightsStatus === "failed" ? (
                          <span className="status-badge error">Generation Failed</span>
                        ) : (
                          <span className="status-badge processing">AI Processing...</span>
                        )}
                      </div>
                    </div>

                    <div className="card-bottom">
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button
                          className="action-btn primary"
                          onClick={() => navigate(`/${user?.role || 'moderator'}/insights?meeting=${meeting.id}`)}
                        >
                          Insights <ChevronRight size={16} />
                        </button>

                      </div>

                      {user?.role === "moderator" && (
                        <button
                          className="action-btn danger-icon"
                          disabled={deletingId === meeting.id}
                          onClick={() => setConfirmId(isConfirming ? null : meeting.id)}
                        >
                          <Trash2 size={18} />
                        </button>
                      )}
                    </div>

                    {/* CONFIRM OVERLAY */}
                    {isConfirming && (
                      <div className="delete-overlay">
                        <div className="overlay-content">
                          <AlertTriangle size={24} className="warning-icon" />
                          <h4>Remove Session?</h4>
                          <p>This will permanently delete the transcript and all AI insights.</p>
                          <div className="overlay-actions">
                            <button
                              className="btn-cancel"
                              onClick={() => setConfirmId(null)}
                            >
                              Keep
                            </button>
                            <button
                              className="btn-delete"
                              onClick={(e) => deleteMeeting(meeting.id, e)}
                            >
                              Confirm Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
