import { useEffect, useRef, useState } from "react";
import {
  FiUsers,
  FiMessageSquare,
  FiX,
  FiSend,
  FiShield,
  FiTrendingUp,
  FiPieChart,
  FiSettings,
  FiLock,
  FiEye,
  FiUserPlus,
  FiCheck,
} from "react-icons/fi";

const AVATAR_COLORS = [
  "#34a853", "#2ecc71", "#27ae60", "#16a085", "#1abc9c", "#2dcc70", "#1db954", "#00897b"
];

const getAvatarColor = (name) => {
  if (!name) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

export default function LiveSidebar({
  activePanel,
  onClose,
  participants = [],
  captions = [],
  chatMessages = [],
  onSendChat,
  liveMetrics = {},
  isModerator = false,
  modSettings = { waitingRoom: true, lockMeeting: false, revealIdentities: false },
  onUpdateModSetting,
  pendingRequests = [],
  onAdmit,
  onReject,
  pinnedMessage = null,
  onPin = () => { },
  onUnpin = () => { },
  className = "",
}) {
  // ✅ PURE JS REFS (NO TS)
  const captionsEndRef = useRef(null);
  const chatEndRef = useRef(null);
  const chatContainerRef = useRef(null);
  const inputRef = useRef(null);

  const [autoScrollChat, setAutoScrollChat] = useState(true);
  const [participantSearch, setParticipantSearch] = useState("");

  /* ================= CAPTIONS AUTOSCROLL ================= */

  useEffect(() => {
    if (activePanel === "captions") {
      // Use requestAnimationFrame for smoother scroll after render
      const timer = setTimeout(() => {
        captionsEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [captions, activePanel]);

  /* ================= CHAT AUTOSCROLL ================= */

  useEffect(() => {
    if (activePanel === "chat" && autoScrollChat) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, activePanel, autoScrollChat]);

  useEffect(() => {
    if (activePanel !== "chat") return;

    const el = chatContainerRef.current;
    if (!el) return;

    const handleScroll = () => {
      const nearBottom =
        el.scrollHeight - el.scrollTop - el.clientHeight < 40;
      setAutoScrollChat(nearBottom);
    };

    el.addEventListener("scroll", handleScroll);
    return () => el.removeEventListener("scroll", handleScroll);
  }, [activePanel]);

  /* ================= RESET ON PANEL CHANGE ================= */

  useEffect(() => {
    setAutoScrollChat(true);
  }, [activePanel]);

  /* ================= GUARD ================= */

  if (!activePanel) return null;

  /* ================= RENDER ================= */

  return (
    <aside className={`meet-sidebar ${className}`} role="complementary">
      {/* HEADER */}
      <header className="sidebar-header">
        <h2 className="sidebar-title">
          {activePanel === "people" && "Participants"}
          {activePanel === "captions" && "Live Captions"}
          {activePanel === "chat" && "Chat"}
          {activePanel === "analytics" && "Live Analytics"}
          {activePanel === "mod_controls" && "Mod Controls"}
        </h2>

        <button className="btn-close-sidebar" onClick={onClose}>
          <FiX />
        </button>
      </header>

      {/* CONTENT */}
      <div className="sidebar-content">
        {/* ================= PEOPLE ================= */}
        {activePanel === "people" && (
          <div className="people-list">
            <div className="sidebar-search-wrapper">
              <input
                type="text"
                placeholder="Search participants..."
                value={participantSearch}
                onChange={(e) => setParticipantSearch(e.target.value)}
                className="sidebar-search-input"
              />
            </div>

            <div className="people-list-header">
              In call · {participants.length}
            </div>

            <div className="people-scroll-area">
              {participants
                .filter(p => !participantSearch || p.name?.toLowerCase().includes(participantSearch.toLowerCase()))
                .map((p) => {
                  const isSelf = p.isSelf;
                  const role = p.role;
                  let displayName = p.name || "Anonymous";

                  if (!modSettings.revealIdentities && !isSelf) {
                    displayName = role === "moderator" ? "Moderator" : "Participant";
                  }

                  const avatarBg = getAvatarColor(displayName);
                  return (
                    <div key={p.id} className={`participant-item ${p.isSpeaking ? "speaking" : ""}`}>
                      <div
                        className={`participant-avatar ${p.isModerator ? "moderator" : ""
                          } ${p.isSpeaking ? "pulse-speaking" : ""}`}
                        style={{ backgroundColor: avatarBg }}
                      >
                        {displayName.charAt(0).toUpperCase()}
                        {p.isSpeaking && <div className="speaking-dot-mini" />}
                      </div>

                      <div className="participant-info">
                        <div className="participant-name">
                          {displayName}
                          {isSelf && <span className="participant-you">(You)</span>}
                        </div>
                        <div className="participant-status">
                          {p.isModerator ? (
                            <span className="host-tag"><FiShield /> Meeting Host</span>
                          ) : (
                            "Participant"
                          )}
                          {p.isHandRaised && (
                            <span className="hand-raised-tag" title="Hand raised">
                              <FiUsers style={{ marginLeft: '8px', color: 'var(--live-accent-primary)' }} />
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* ================= CAPTIONS ================= */}
        {activePanel === "captions" && (
          <div className="transcription-log">
            {captions.length === 0 && (
              <p className="chat-empty-state">
                Transcription will appear here in real-time…
              </p>
            )}

            {captions.map((c, i) => (
              <div key={`${c.ts}-${i}`} className="log-card">
                <div className="log-header">
                  <span
                    className="log-speaker"
                    style={{
                      color: c.self
                        ? "var(--live-accent-primary)"
                        : "var(--live-success)",
                    }}
                  >
                    {(!modSettings.revealIdentities && !c.self) ? "Participant" : c.speaker}
                  </span>

                  <span className="log-time">
                    {new Date(c.ts).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </span>

                  {c.sentiment && (
                    <span className={`sentiment-badge ${c.sentiment}`}>
                      {c.sentiment === 'positive' ? '😊 Positive' : c.sentiment === 'negative' ? '😟 Concern' : '😐 Neutral'}
                    </span>
                  )}
                </div>

                <div className="log-body">{c.text}</div>
              </div>
            ))}

            <div ref={captionsEndRef} />
          </div>
        )}


        {/* ================= ANALYTICS ================= */}
        {activePanel === "analytics" && (
          <div className="analytics-sidebar">
            <div className="sidebar-mod-group">
              <h4 className="group-title"><FiTrendingUp /> Real-time Sentiment</h4>
              <div className="sentiment-meter">
                <div className="sentiment-value">
                  {liveMetrics.sentiment === 'positive' ? '😊 Positive' :
                    liveMetrics.sentiment === 'negative' ? '😟 Negative' : '😐 Neutral'}
                </div>
                <div className="sentiment-bar-bg">
                  <div
                    className={`sentiment-bar-fill ${liveMetrics.sentiment}`}
                    style={{
                      width: liveMetrics.sentiment === 'neutral' ? '50%' :
                        liveMetrics.sentiment === 'positive' ? '100%' : '20%'
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="sidebar-mod-group">
              <h4 className="group-title"><FiPieChart /> Participation</h4>
              <div className="dominance-stat">
                <span className="label">Meeting Driver:</span>
                <span className="value">{liveMetrics.dominance}</span>
              </div>
              <div className="participation-list">
                {Object.entries(liveMetrics.participation || {}).map(([name, pct]) => (
                  <div key={name} className="participation-row">
                    <span className="p-name">{name}</span>
                    <div className="p-bar-track">
                      <div className="p-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="p-pct">{pct}%</span>
                  </div>
                ))}
              </div>
            </div>

            {liveMetrics.keywords?.length > 0 && (
              <div className="sidebar-mod-group">
                <h4 className="group-title">Live Keywords</h4>
                <div className="keyword-cloud-mini">
                  {liveMetrics.keywords.map((kw, i) => (
                    <span key={kw + i} className="kw-tag">{kw}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= MODERATOR CONTROLS ================= */}
        {activePanel === "mod_controls" && isModerator && (
          <div className="mod-controls-sidebar">
            <div className="sidebar-mod-group">
              <h4 className="group-title"><FiLock /> Access Control</h4>
              <label className="mod-toggle-item">
                <div className="label-meta">
                  <span>Ask to Join</span>
                  <small>Moderator must admit each participant</small>
                </div>
                <div className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={modSettings.waitingRoom}
                    onChange={(e) => onUpdateModSetting('waitingRoom', e.target.checked)}
                  />
                  <span className="slider" />
                </div>
              </label>

              <label className="mod-toggle-item">
                <div className="label-meta">
                  <span>Lock Meeting</span>
                  <small>No new participants can join</small>
                </div>
                <div className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={modSettings.lockMeeting}
                    onChange={(e) => onUpdateModSetting('lockMeeting', e.target.checked)}
                  />
                  <span className="slider" />
                </div>
              </label>
            </div>

            {pendingRequests.length > 0 && (
              <div className="sidebar-mod-group">
                <h4 className="group-title"><FiUserPlus /> Pending Admissions</h4>
                <div className="pending-list-sidebar">
                  {pendingRequests.map(req => (
                    <div key={req.userId} className="pending-req-item">
                      <div className="req-user-info">
                        <span className="req-name">{req.name}</span>
                        <small>Waiting to join...</small>
                      </div>
                      <div className="req-actions">
                        <button
                          className="btn-req-reject"
                          onClick={() => onReject(req.userId)}
                          title="Reject"
                        >
                          <FiX />
                        </button>
                        <button
                          className="btn-req-admit"
                          onClick={() => onAdmit(req.userId)}
                          title="Admit"
                        >
                          <FiCheck />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="sidebar-mod-group">
              <h4 className="group-title"><FiEye /> Privacy</h4>
              <label className="mod-toggle-item">
                <div className="label-meta">
                  <span>Reveal Identities</span>
                  <small>Remove speaker anonymity</small>
                </div>
                <div className="toggle-switch">
                  <input
                    type="checkbox"
                    checked={modSettings.revealIdentities}
                    onChange={(e) => onUpdateModSetting('revealIdentities', e.target.checked)}
                  />
                  <span className="slider" />
                </div>
              </label>
            </div>
          </div>
        )}

        {/* ================= CHAT ================= */}
        {activePanel === "chat" && (
          <div className="chat-container">
            <div
              className="chat-messages-area"
              ref={chatContainerRef}
            >
              {chatMessages.length === 0 && (
                <div className="chat-empty-state">
                  <FiMessageSquare size={28} />
                  <p>Send a message to everyone</p>
                </div>
              )}

              {pinnedMessage && (
                <div className="chat-pinned-header">
                  <FiShield className="pin-hint-icon" />
                  <div className="pin-hint-content">
                    <span className="pin-hint-label">Pinned: {pinnedMessage.sender}</span>
                    <span className="pin-hint-text">{pinnedMessage.message}</span>
                  </div>
                  {isModerator && (
                    <button className="btn-unpin-chat" onClick={onUnpin}>
                      <FiX />
                    </button>
                  )}
                </div>
              )}

              {chatMessages.map((m, i) => (
                <div
                  key={`${m.ts}-${i}`}
                  className={`chat-message-bubble ${m.self ? "self" : "other"
                    }`}
                >
                  <div className="chat-meta">
                    <div className="meta-left">
                      {m.self ? "You" : (!modSettings.revealIdentities ? "Participant" : m.sender)} ·{" "}
                      {new Date(m.ts).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                    {isModerator && (
                      <button
                        className="btn-pin-msg"
                        onClick={() => onPin(m)}
                        title="Pin message"
                      >
                        <FiShield style={{ fontSize: '12px' }} />
                      </button>
                    )}
                  </div>
                  <div className="chat-text">{m.message}</div>
                </div>
              ))}

              <div ref={chatEndRef} />
            </div>

            <form
              className="chat-input-wrapper"
              onSubmit={(e) => {
                e.preventDefault();
                const val = inputRef.current?.value?.trim();
                if (!val) return;
                onSendChat(val);
                inputRef.current.value = "";
              }}
            >
              <input
                ref={inputRef}
                className="chat-input"
                placeholder="Message everyone…"
                autoComplete="off"
              />
              <button type="submit" className="btn-send">
                <FiSend />
              </button>
            </form>
          </div>
        )}
      </div>
    </aside>
  );
}
