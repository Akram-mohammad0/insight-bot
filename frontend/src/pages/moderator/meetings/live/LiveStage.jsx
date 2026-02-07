import { useMemo, useEffect, useRef } from "react";
import { PresentToAll } from "@mui/icons-material";
import { FiMicOff, FiUsers, FiShield, FiX } from "react-icons/fi";

/* =========================================================================
   GRID TILE COMPONENT
   Renders an individual participant (Self or Remote)
   ========================================================================= */
const AVATAR_COLORS = [
  "#34a853", "#2ecc71", "#27ae60", "#16a085", "#1abc9c", "#2dcc70", "#1db954", "#00897b"
];

const getAvatarColor = (name) => {
  if (!name) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

const ParticipantTile = ({
  participant,
  videoRef,
  camOn,
  camStream,
  isSpeaking,
  isScreenSharing,
  revealIdentities = true
}) => {
  const { isSelf, name, role } = participant;

  // Anonymity Logic
  let displayName = name;
  if (!revealIdentities && !isSelf) {
    displayName = role === "moderator" ? "Moderator" : "Participant";
  }

  const initials = (displayName && displayName.length > 0) ? displayName.charAt(0).toUpperCase() : "?";
  const showVideo = isSelf && camOn;

  // Memoize color to prevent flickering
  const avatarBg = useMemo(() => getAvatarColor(displayName), [displayName]);

  // Dedicated effect to attach stream to local video element
  useEffect(() => {
    if (showVideo && camStream && videoRef && videoRef.current) {
      videoRef.current.srcObject = camStream;
    }
  }, [showVideo, camStream, videoRef]);

  return (
    <div className={`meet-tile ${isSpeaking ? "speaking" : ""} ${!showVideo ? "no-video" : ""}`}>
      {/* MEDIA LAYER */}
      <div className="tile-content-wrapper">
        {showVideo ? (
          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            className="meet-tile-video mirrored"
          />
        ) : (
          <div className="meet-tile-avatar">
            <div className="avatar-circle" style={{ backgroundColor: avatarBg }}>{initials}</div>
          </div>
        )}
      </div>

      {/* OVERLAY LAYER */}
      <div className="tile-overlay">
        <div className="tile-info">
          {(!isSpeaking) && <FiMicOff className="mic-off-icon" />}
          <span className="tile-name">
            {displayName} {isSelf && "(You)"}
          </span>
          {participant.isHandRaised && (
            <div className="hand-raise-badge" title="Hand raised">
              <FiUsers style={{ color: '#fff' }} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   LIVE STAGE MAIN
   Handles layout switching (Grid vs Presentation)
   ========================================================================= */
export default function LiveStage({
  videoRef,
  camOn,
  screenOn,
  isScreenSharing = false,
  isSelf = false,
  isSpeaking = false,
  activeReactions = [],
  displayName = "You",
  user = {},
  camStream = null,
  screenStream = null,
  presenterId = null,
  participants = [],
  captions = [],
  modSettings = { revealIdentities: true },
  pinnedMessage = null,
  onUnpin = () => { }
}) {
  const activeCaption = captions.length > 0 ? captions[captions.length - 1] : null;

  /* --- 1. LAYOUT CALCULATIONS --- */
  const safeParticipants = participants.map(p => ({
    ...p,
    isScreenSharing: p.id === presenterId
  }));

  // Host Priority: In Grid view, if we have limited space, we ensure host is visible.
  // Actually, LiveMeeting already sorts them, so we just slice them.

  const MAX_TILES = 12;
  const showGrid = !isScreenSharing;

  const visibleTiles = safeParticipants.slice(0, MAX_TILES);
  const overflowCount = Math.max(0, safeParticipants.length - MAX_TILES);

  const gridStyle = useMemo(() => {
    const count = visibleTiles.length + (overflowCount > 0 ? 1 : 0);
    // Optimized Google Meet style grid
    if (count === 1) return { gridTemplateColumns: "1fr", gridTemplateRows: "1fr" };
    if (count === 2) return { gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr", maxWidth: "1200px" };
    if (count <= 4) return { gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr", maxWidth: "1000px" };
    if (count <= 6) return { gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: "1fr 1fr" };
    if (count <= 9) return { gridTemplateColumns: "repeat(3, 1fr)", gridTemplateRows: "repeat(3, 1fr)" };
    return { gridTemplateColumns: "repeat(4, 1fr)", gridTemplateRows: "repeat(3, 1fr)" };
  }, [visibleTiles.length, overflowCount]);

  /* --- 2. PIP LOGIC (For Presenter Mode) --- */
  const presenterRef = useRef(null);
  useEffect(() => {
    if (isScreenSharing && screenStream && presenterRef.current) {
      presenterRef.current.srcObject = screenStream;
    }
  }, [isScreenSharing, screenStream]);

  const camRef = useRef(null);
  useEffect(() => {
    if (isScreenSharing && camStream && camRef.current && presenterId === "self") {
      camRef.current.srcObject = camStream;
    }
  }, [isScreenSharing, camStream, presenterId]);


  /* --- 3. REACTION LOGIC --- */
  const reactionsWithPosition = useMemo(() => {
    return activeReactions.map((r) => ({
      ...r,
      left: 50 + (Math.random() * 40 - 20),
      delay: Math.random() * 0.2,
    }));
  }, [activeReactions]);


  /* --- 4. RENDER --- */
  return (
    <div className="meet-stage-container">
      {/* PINNED MESSAGE BANNER */}
      {pinnedMessage && (
        <div className="pinned-message-banner">
          <div className="pin-icon-wrap">
            <FiShield style={{ transform: 'rotate(45deg)', fontSize: '14px' }} />
          </div>
          <div className="pin-content">
            <span className="pin-label">Pinned by {pinnedMessage.sender}:</span>
            <span className="pin-text">{pinnedMessage.message}</span>
          </div>
          {modSettings.revealIdentities && (
            <button className="btn-unpin-banner" onClick={onUnpin} title="Unpin">
              <FiX />
            </button>
          )}
        </div>
      )}

      {/* A. PRESENTATION VIEW (Focus One Item + Sidebar/PiP) */}
      {isScreenSharing ? (
        <div className="meet-presentation-layout">
          {/* PRIMARY: Shared Content */}
          <div className="meet-presenting-view">
            <div className="presenting-overlay-header">
              <div className="presenting-badge">
                <PresentToAll style={{ fontSize: '16px' }} />
                <span>
                  {presenterId === user.id || presenterId === "self"
                    ? "You are presenting"
                    : `${safeParticipants.find(p => p.isScreenSharing)?.name || "Someone"} is presenting`}
                </span>
              </div>
            </div>

            <div className="presenting-content">
              <video
                ref={presenterRef}
                autoPlay
                playsInline
                className="presenting-video"
              />

              {/* PiP Local Camera (If i'm presenting) */}
              {(presenterId === user.id || presenterId === "self") && camOn && camStream && (
                <div className="pip-camera-wrapper">
                  <div className="pip-label">You</div>
                  <video
                    ref={camRef}
                    muted
                    playsInline
                    autoPlay
                    className="pip-video mirrored"
                  />
                </div>
              )}
            </div>
          </div>

          {/* SIDEBAR: Participants */}
          <div className="meet-presentation-sidebar">
            <div className="sidebar-participants-scroll">
              {visibleTiles.map((p, idx) => (
                <ParticipantTile
                  key={p.id || `p-${idx}`}
                  participant={p}
                  videoRef={p.isSelf ? videoRef : null}
                  camOn={p.isSelf ? camOn : false}
                  camStream={p.isSelf ? camStream : null}
                  isSpeaking={p.isSelf ? isSpeaking : p.isSpeaking}
                  revealIdentities={modSettings.revealIdentities}
                />
              ))}
              {overflowCount > 0 && (
                <div className="meet-tile overflow-tile mini">
                  <div className="overflow-count">+{overflowCount}</div>
                  <div className="overflow-label">Others</div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* B. GRID VIEW */
        <div className="meet-grid-layout" style={gridStyle}>
          {visibleTiles.map((p, idx) => (
            <ParticipantTile
              key={p.id || `p-${idx}`}
              participant={p}
              videoRef={p.isSelf ? videoRef : null}
              camOn={p.isSelf ? camOn : false}
              camStream={p.isSelf ? camStream : null}
              isSpeaking={p.isSelf ? isSpeaking : p.isSpeaking}
              revealIdentities={modSettings.revealIdentities}
            />
          ))}

          {/* OVERFLOW TILE */}
          {overflowCount > 0 && (
            <div className="meet-tile overflow-tile">
              <div className="overflow-avatar">
                <div className="avatar-circle overflow">+{overflowCount}</div>
              </div>
              <div className="overflow-label">+{overflowCount} more participants</div>
            </div>
          )}
        </div>
      )}

      {/* GLOBAL OVERLAYS (Reactions) */}
      <div className="reactions-layer">
        {reactionsWithPosition.map((r) => (
          <div
            key={r.id}
            className="reaction-emoji realistic-floating"
            style={{
              left: `${r.left}%`,
              animationDelay: `${r.delay}s`,
            }}
          >
            <img src={r.emoji} alt="reaction" />
          </div>
        ))}
      </div>
    </div >
  );
}
