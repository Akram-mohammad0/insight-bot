import { useSearchParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useRef, useCallback } from "react";

import { apiFetch } from "../../../services/api";
import { useAuth } from "../../../hooks/useAuth";
import "./participant-insights.css";

const POLL_INTERVAL = 10_000;

const ParticipantInsights = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const meetingId = params.get("meeting");

  const [data, setData] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | loading | processing | ready | error
  const [error, setError] = useState("");

  const pollRef = useRef(null);
  const cancelledRef = useRef(false);
  const inFlightRef = useRef(false);

  /* =====================
     FETCH INSIGHTS (READ ONLY)
  ===================== */

  const loadInsights = useCallback(async () => {
    if (inFlightRef.current || cancelledRef.current) return;

    inFlightRef.current = true;

    try {
      if (status === "idle") {
        setStatus("loading");
      }

      const rolePath =
        user?.role === "participant" ? "/participant" : "/moderator";

      const res = await apiFetch(
        `${rolePath}/meetings/${meetingId}/insights`
      );

      if (cancelledRef.current) return;

      setError("");

      if (res.status === "processing") {
        setStatus("processing");
        pollRef.current = setTimeout(loadInsights, POLL_INTERVAL);
        return;
      }

      setData(res);
      setStatus("ready");
    } catch (err) {
      if (cancelledRef.current) return;

      if (
        err?.message?.includes("Unauthorized") ||
        err?.message?.includes("Forbidden")
      ) {
        navigate("/login", { replace: true });
        return;
      }

      setError(err?.message || "Insights not available.");
      setStatus("error");
    } finally {
      inFlightRef.current = false;
    }
  }, [meetingId, navigate, status, user?.role]);

  useEffect(() => {
    if (!meetingId) return;

    cancelledRef.current = false;
    loadInsights();

    return () => {
      cancelledRef.current = true;
      clearTimeout(pollRef.current);
    };
  }, [meetingId, loadInsights]);

  /* =====================
     WRAPPER
  ===================== */

  const Page = ({ children }) => (
    <div className="insights-page">
      <div className="insights-box">{children}</div>
    </div>
  );

  /* =====================
     STATES
  ===================== */

  if (!meetingId) {
    return (
      <Page>
        <p className="empty-text">No meeting selected. Please select a record from Meeting History.</p>
      </Page>
    );
  }

  if (status === "loading") {
    return (
      <Page>
        <p className="empty-text">Loading insights…</p>
      </Page>
    );
  }

  if (status === "processing") {
    return (
      <Page>
        <p className="empty-text">
          Insights are being generated. This may take a moment…
        </p>
      </Page>
    );
  }

  if (status === "error") {
    return (
      <Page>
        <p className="empty-text">{error}</p>
      </Page>
    );
  }

  if (!data) {
    return (
      <Page>
        <p className="empty-text">No insights available.</p>
      </Page>
    );
  }

  /* =====================
     RENDER
  ===================== */

  return (
    <Page>
      <header className="insights-header">
        <h1>{data.meetingTitle || "Meeting Insights"}</h1>
        <p className="sub">
          AI-generated clarity from your discussion
        </p>
      </header>

      {data.summary && (
        <section className="insight-section">
          <h2>Executive Summary</h2>
          <p>{data.summary}</p>
        </section>
      )}

      {data.decisions?.length > 0 && (
        <section className="insight-section">
          <h2>Key Decisions</h2>
          <ul>
            {data.decisions.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </section>
      )}

      {data.actionItems?.length > 0 && (
        <section className="insight-section">
          <h2>Action Items</h2>
          <ul>
            {data.actionItems.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
        </section>
      )}

      {data.risks?.length > 0 && (
        <section className="insight-section">
          <h2>Risks & Blockers</h2>
          <ul>
            {data.risks.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
};

export default ParticipantInsights;
