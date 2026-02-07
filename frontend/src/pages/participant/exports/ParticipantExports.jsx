import { useEffect, useState, useRef, useCallback } from "react";
import {
  FileText,
  FileSpreadsheet,
  Presentation,
  Download,
  AlertTriangle,
} from "lucide-react";

import { apiFetch, apiDownload } from "../../../services/api";
import { getSocket } from "../../../services/socket";
import { useAuth } from "../../../hooks/useAuth";
import "./participant-exports.css";

const ParticipantExports = () => {
  const mountedRef = useRef(true);
  const exportingRef = useRef(false);
  const { user } = useAuth();

  const [meetings, setMeetings] = useState([]);
  const [selectedMeeting, setSelectedMeeting] = useState(null);
  const [exporting, setExporting] = useState(null); // pdf | word | ppt
  const [loading, setLoading] = useState(true);

  /* =====================
     LOAD EXPORTABLE MEETINGS
  ===================== */

  const loadMeetings = async () => {
    try {
      const rolePath =
        user?.role === "participant" ? "/participant" : "/moderator";

      const data = await apiFetch(
        `${rolePath}/meetings?status=ended&insights=ready`
      );

      if (!mountedRef.current) return;

      setMeetings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to load exportable meetings", err);

      if (
        err?.message?.includes("Unauthorized") ||
        err?.message?.includes("Forbidden")
      ) {
        window.location.replace("/login");
      }
    } finally {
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
        console.log("🚀 Real-time: Insights ready for Participant Export Center:", data.meetingId);
        loadMeetings();
      });

      socket.on("connect", () => console.log("✅ ParticipantExports Socket Connected"));
      socket.on("connect_error", (err) => console.warn("❌ ParticipantExports Socket Error:", err));
    } catch (err) {
      console.error("Socket failed in ParticipantExports", err);
    }

    return () => {
      mountedRef.current = false;
      if (socket) {
        socket.off("insights_ready");
      }
    };
  }, [user]);

  /* =====================
     EXPORT (DEFENSIVE)
  ===================== */

  const handleExport = useCallback(
    async (type) => {
      if (!selectedMeeting) return;
      if (exportingRef.current) return;

      // 🔒 Defensive guard (pipeline safety)
      if (!selectedMeeting.insightsReady && !selectedMeeting.insights_status) {
        alert("Insights are not ready for export yet.");
        return;
      }

      exportingRef.current = true;

      try {
        setExporting(type);

        const rolePath =
          user?.role === "participant" ? "/participant" : "/moderator";

        await apiDownload(
          `${rolePath}/meetings/${selectedMeeting.id}/export/${type}`
        );
      } catch (err) {
        console.error(err);
        alert("Export failed. Please try again.");
      } finally {
        exportingRef.current = false;
        if (mountedRef.current) setExporting(null);
      }
    },
    [selectedMeeting, user?.role]
  );

  /* =====================
     RENDER
  ===================== */

  return (
    <div className="export-center">
      <header className="export-header">
        <h1>Export Insights</h1>
        <p>Download AI-generated insights from completed meetings.</p>
      </header>

      {/* =====================
         MEETING SELECT
      ===================== */}

      <div className="export-meetings">
        <h3>Select Meeting</h3>

        {loading ? (
          <p className="export-loading">Loading meetings…</p>
        ) : meetings.length === 0 ? (
          <div className="export-empty">
            <AlertTriangle size={18} />
            <p>No meetings with ready insights are available for export.</p>
            <p className="hint">
              Wait for the meeting insights to be generated.
            </p>
          </div>
        ) : (
          <div className="meeting-select-list">
            {meetings.map((meeting) => {
              const active = selectedMeeting?.id === meeting.id;

              return (
                <button
                  key={meeting.id}
                  className={`meeting-select ${active ? "active" : ""}`}
                  aria-pressed={active}
                  disabled={!!exporting}
                  onClick={() =>
                    !exporting && setSelectedMeeting(meeting)
                  }
                >
                  <strong>{meeting.title}</strong>
                  <span>
                    Ended •{" "}
                    {meeting.endedAt
                      ? new Date(meeting.endedAt).toLocaleDateString()
                      : "—"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* =====================
         EXPORT OPTIONS
      ===================== */}

      <div className="export-options">
        <h3>Export Format</h3>

        <div className="export-cards">
          <button
            disabled={!selectedMeeting || !!exporting}
            onClick={() => handleExport("pdf")}
          >
            <FileText size={18} />
            PDF
            <span>Executive summary</span>
          </button>

          <button
            disabled={!selectedMeeting || !!exporting}
            onClick={() => handleExport("word")}
          >
            <FileSpreadsheet size={18} />
            Word
            <span>Detailed notes</span>
          </button>

          <button
            disabled={!selectedMeeting || !!exporting}
            onClick={() => handleExport("ppt")}
          >
            <Presentation size={18} />
            PPT
            <span>Meeting highlights</span>
          </button>
        </div>

        {exporting && (
          <div className="export-status" aria-live="polite">
            <Download size={14} />
            Preparing {exporting.toUpperCase()} export…
          </div>
        )}
      </div>
    </div>
  );
};

export default ParticipantExports;
