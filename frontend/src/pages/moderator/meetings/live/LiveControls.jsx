import { useState, useEffect, useRef } from "react";
import {
  Mic,
  MicOff,
  Videocam,
  VideocamOff,
  ScreenShare,
  StopScreenShare,
  ClosedCaption,
  People,
  Chat,
  Fullscreen,
  FullscreenExit,
  CallEnd,
  EmojiEmotions,
  Info,
  PanTool,
  ContentCopy,
  Done,
  Settings,
  Close,
  Security,
} from "@mui/icons-material";

const REACTION_OPTIONS = [
  { id: "like", icon: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44d/512.webp", label: "Like" },
  { id: "clap", icon: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44f/512.webp", label: "Clap" },
  { id: "love", icon: "https://fonts.gstatic.com/s/e/notoemoji/latest/2764_fe0f/512.webp", label: "Love" },
  { id: "laugh", icon: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.webp", label: "Laugh" },
  { id: "wow", icon: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f62e/512.webp", label: "Wow" },
  { id: "sad", icon: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f622/512.webp", label: "Sad" },
  { id: "celebrate", icon: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f389/512.webp", label: "Celebrate" },
];

export default function LiveControls({
  micOn,
  camOn,
  screenOn,
  activePanel,
  isFullscreen,
  controlsVisible,
  meetingTitle,
  meetingId,
  isModerator,
  onToggleMic,
  onToggleCamera,
  onToggleScreen,
  onToggleCaptions,
  onTogglePeople,
  onToggleChat,
  onToggleAnalytics,
  onToggleModControls,
  onToggleFullscreen,
  onReact,
  onRaiseHand,
  onUpdateTitle,
  onEndMeeting,
  meetingTime,
}) {
  const [showReactions, setShowReactions] = useState(false);
  const [showMeetingInfo, setShowMeetingInfo] = useState(false);
  const [showEndMenu, setShowEndMenu] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [copied, setCopied] = useState(false);

  // Title editing state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(meetingTitle);

  const reactionsRef = useRef(null);
  const infoRef = useRef(null);
  const endMenuRef = useRef(null);

  const meetingUrl = `${window.location.origin}/join/${meetingId}`;

  useEffect(() => {
    if (!controlsVisible) {
      setShowReactions(false);
      setShowMeetingInfo(false);
      setIsEditingTitle(false);
      setShowEndMenu(false);
    }
  }, [controlsVisible]);

  useEffect(() => {
    setTempTitle(meetingTitle);
  }, [meetingTitle]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (reactionsRef.current && !reactionsRef.current.contains(e.target)) {
        setShowReactions(false);
      }
      if (infoRef.current && !infoRef.current.contains(e.target)) {
        setShowMeetingInfo(false);
        setIsEditingTitle(false);
      }
      if (endMenuRef.current && !endMenuRef.current.contains(e.target)) {
        setShowEndMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(meetingUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRaiseHand = () => {
    const nextState = !isHandRaised;
    onRaiseHand?.(nextState);
    setIsHandRaised(nextState);
  };

  const handleSaveTitle = () => {
    if (tempTitle.trim() && tempTitle !== meetingTitle) {
      onUpdateTitle(tempTitle);
    }
    setIsEditingTitle(false);
  };

  return (
    <div className={`meet-controls ${!controlsVisible ? "minimized" : ""}`}>
      {/* LEFT: Meeting Info */}
      <div className="controls-section left">
        <div className="controls-group" ref={infoRef}>
          <button
            className={`btn-control-ghost ${showMeetingInfo ? "active" : ""}`}
            onClick={() => setShowMeetingInfo(!showMeetingInfo)}
          >
            <Info />
            <span className="live-session-label">DETAILS</span>
          </button>

          {showMeetingInfo && (
            <div className="meeting-info-popup">
              <div className="popup-header">
                <h4>Meeting Details</h4>
                <button className="btn-close-popup" onClick={() => setShowMeetingInfo(false)}><Close /></button>
              </div>

              <div className="popup-body">
                <section className="popup-section">
                  <header className="section-header">
                    <label>Meeting Title</label>
                    {isModerator && !isEditingTitle && (
                      <button className="btn-edit-action" onClick={() => setIsEditingTitle(true)}>Edit</button>
                    )}
                  </header>

                  {isEditingTitle ? (
                    <div className="title-edit-container">
                      <input
                        type="text"
                        value={tempTitle}
                        onChange={(e) => setTempTitle(e.target.value)}
                        className="edit-input"
                        autoFocus
                      />
                      <div className="edit-buttons">
                        <button onClick={handleSaveTitle} className="btn-pill-sm primary">Save</button>
                        <button onClick={() => setIsEditingTitle(false)} className="btn-pill-sm ghost">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <p className="description-text">{meetingTitle}</p>
                  )}
                </section>

                <section className="popup-section">
                  <label>Joining Info</label>
                  <p className="sub-text">Share this link to invite others</p>
                  <div className="copy-field-group">
                    <input type="text" readOnly value={meetingUrl} className="copy-input" />
                    <button onClick={copyToClipboard} className={`btn-copy-action ${copied ? 'copied' : ''}`}>
                      {copied ? <Done /> : <ContentCopy />}
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CENTER: Primary Actions */}
      <div className="controls-section center">
        <div className="controls-group">
          <button
            className={`btn-control-mini ${!micOn ? "danger" : ""}`}
            onClick={onToggleMic}
            data-tooltip={micOn ? "Mute Mic" : "Unmute Mic"}
          >
            {micOn ? <Mic /> : <MicOff />}
          </button>

          <button
            className={`btn-control-mini ${!camOn ? "danger" : ""}`}
            onClick={onToggleCamera}
            data-tooltip={camOn ? "Stop Video" : "Start Video"}
          >
            {camOn ? <Videocam /> : <VideocamOff />}
          </button>

          <button
            className={`btn-control-mini ${screenOn ? "active" : ""}`}
            onClick={onToggleScreen}
            data-tooltip={screenOn ? "Stop Sharing" : "Share Screen"}
          >
            {screenOn ? <StopScreenShare /> : <ScreenShare />}
          </button>

          <button
            className={`btn-control-mini ${isHandRaised ? "active" : ""}`}
            onClick={handleRaiseHand}
            data-tooltip={isHandRaised ? "Lower Hand" : "Raise Hand"}
          >
            <PanTool />
          </button>

          <div style={{ position: "relative" }} ref={reactionsRef}>
            <button
              className={`btn-control-mini ${showReactions ? "active" : ""}`}
              onClick={() => setShowReactions((v) => !v)}
              data-tooltip="Reactions"
            >
              <EmojiEmotions />
            </button>

            {showReactions && (
              <div className="reactions-picker">
                {REACTION_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    className="btn-emoji-premium"
                    onClick={() => {
                      onReact(opt.id);
                      setShowReactions(false);
                    }}
                    title={opt.label}
                  >
                    <img src={opt.icon} alt={opt.label} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ position: "relative" }} ref={endMenuRef}>
            <button
              className="btn-control-mini danger-hangup"
              onClick={() => {
                if (isModerator) setShowEndMenu(!showEndMenu);
                else onEndMeeting?.(false);
              }}
              data-tooltip={isModerator ? "Leave/End Meeting" : "Leave Meeting"}
            >
              <CallEnd />
            </button>

            {showEndMenu && (
              <div className="leave-options-menu">
                <header className="menu-header">
                  <h5>Leave Meeting?</h5>
                </header>
                <div className="menu-options">
                  <button className="menu-option leave" onClick={() => onEndMeeting(false)}>
                    <div className="option-icon"><CallEnd /></div>
                    <div className="option-label">
                      <span>Just leave</span>
                      <small>The meeting will continue</small>
                    </div>
                  </button>

                  {isModerator && (
                    <button className="menu-option end-all" onClick={() => onEndMeeting(true)}>
                      <div className="option-icon" style={{ backgroundColor: 'rgba(234, 67, 53, 0.1)', color: '#ea4335' }}>
                        <Security />
                      </div>
                      <div className="option-label">
                        <span>End for all</span>
                        <small>Stop the session for everyone</small>
                      </div>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Utilities */}
      <div className="controls-section right">
        <div className="controls-group">
          <button
            className={`btn-control-mini ${activePanel === "captions" ? "active" : ""}`}
            onClick={onToggleCaptions}
            data-tooltip="Live Captions"
          >
            <ClosedCaption />
          </button>

          <button
            className={`btn-control-mini ${activePanel === "people" ? "active" : ""}`}
            onClick={onTogglePeople}
            data-tooltip="Participants"
          >
            <People />
          </button>

          {isModerator && (
            <button
              className={`btn-control-mini ${activePanel === "mod_controls" ? "active" : ""}`}
              onClick={onToggleModControls}
              data-tooltip="Moderator Controls"
            >
              <Settings />
            </button>
          )}

          <button
            className={`btn-control-mini ${activePanel === "chat" ? "active" : ""}`}
            onClick={onToggleChat}
            data-tooltip="Chat log"
          >
            <Chat />
          </button>

          <button
            className="btn-control-mini"
            onClick={onToggleFullscreen}
            data-tooltip={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <FullscreenExit /> : <Fullscreen />}
          </button>
        </div>
      </div>
    </div>
  );
}
