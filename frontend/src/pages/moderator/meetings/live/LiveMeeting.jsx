import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";

import { useAuth } from "../../../../hooks/useAuth";
import { apiFetch } from "../../../../services/api";

import LiveTopBar from "./LiveTopBar";
import LiveStage from "./LiveStage";
import LiveControls from "./LiveControls";
import LiveSidebar from "./LiveSidebar";

import useLiveMedia from "./useLiveMedia";
import useMeetingTimer from "./useMeetingTimer";
import useLiveSocket from "../../../../hooks/useLiveSocket";
import useTranscriptBuffer from "../../../../hooks/useTranscriptBuffer";
import useAudioStreamer from "../../../../hooks/useAudioStreamer";
import useBrowserTranscription from "../../../../hooks/useBrowserTranscription";
import Peer from "simple-peer";
import { FiUserPlus, FiLogOut, FiCheckCircle, FiMessageCircle, FiUsers } from "react-icons/fi";

import "./live-meeting.css";
import "./captions.css";
import "./waiting_room.css";

/* ================= CONSTANTS ================= */

const REACTION_MAP = {
  like: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44d/512.webp",
  clap: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f44f/512.webp",
  love: "https://fonts.gstatic.com/s/e/notoemoji/latest/2764_fe0f/512.webp",
  laugh: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f602/512.webp",
  wow: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f62e/512.webp",
  sad: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f622/512.webp",
  celebrate: "https://fonts.gstatic.com/s/e/notoemoji/latest/1f389/512.webp",
};

/* ================= COMPONENT ================= */

export default function LiveMeeting() {
  const { meetingId } = useParams();
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  /* ================= REFS ================= */

  const meetingRef = useRef(null);
  const videoRef = useRef(null);
  const controlsTimeoutRef = useRef(null);
  const endingRef = useRef(false); // 🔒 END LOCK

  /* ================= STATE ================= */

  const [validated, setValidated] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState("Live Meeting");
  const [startedAt, setStartedAt] = useState(null);
  const [meetingActive, setMeetingActive] = useState(true);

  const [activePanel, setActivePanel] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const [captions, setCaptions] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [activeReactions, setActiveReactions] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [pinnedMessage, setPinnedMessage] = useState(null);
  const [liveMetrics, setLiveMetrics] = useState({
    participation: {},
    sentimentBreakdown: {},
    keywords: [],
    dominance: "—",
    sentiment: "neutral"
  });

  const [moderatorSettings, setModeratorSettings] = useState({
    waitingRoom: true,
    lockMeeting: false,
    revealIdentities: false,
  });

  const [isWaiting, setIsWaiting] = useState(false);

  /* --- WebRTC Screen Share States --- */
  const [remoteScreenStream, setRemoteScreenStream] = useState(null);
  const [presenterId, setPresenterId] = useState(null);
  const peersRef = useRef({}); // userId -> Peer

  /* ================= HOOKS ================= */

  const media = useLiveMedia(videoRef);
  const timer = useMeetingTimer();

  /* ================= VALIDATION ================= */

  useEffect(() => {
    if (!meetingId || loading) return;

    if (!user) {
      navigate("/login");
      return;
    }

    let cancelled = false;

    const endpoint =
      user.role === "moderator"
        ? `/moderator/meetings/${meetingId}`
        : `/participant/meetings/${meetingId}`;

    apiFetch(endpoint)
      .then((meeting) => {
        if (cancelled) return;

        if (meeting.status !== "live" && user.role !== "moderator") {
          throw new Error("Not live");
        }

        setMeetingTitle(meeting.title || "Live Meeting");

        // Sync settings from DB
        if (meeting.settings) {
          setModeratorSettings(prev => ({ ...prev, ...meeting.settings }));
        } else if (user.role === "moderator") {
          // Default: Enable Waiting Room if not set
          const defaultSettings = { waitingRoom: true, lockMeeting: false, revealIdentities: false };
          setModeratorSettings(defaultSettings);
          // Sync to DB
          apiFetch(`/moderator/meetings/${meetingId}`, {
            method: "PATCH",
            body: { settings: defaultSettings },
          }).catch(() => { });
        }

        // Timer Fix: Start from 0 exactly when moderator joins
        if (!meeting.started_at && user.role === "moderator") {
          apiFetch(`/moderator/meetings/${meetingId}/start`, { method: "PATCH" })
            .catch(console.error);
          setStartedAt(Date.now());
        } else {
          setStartedAt(meeting.started_at || Date.now());
        }

        setValidated(true);

        setParticipants([
          {
            id: user.id,
            name: user.name || "Anonymous",
            isSelf: true,
            isModerator: user.role === "moderator",
            joinedAt: Date.now(),
          },
        ]);
      })
      .catch((err) => {
        if (user.role === "participant") {
          navigate("/participant/join-meeting", { state: { error: err?.message || "No meeting found" } });
        } else {
          navigate("/moderator");
        }
      });

    return () => {
      cancelled = true;
      media.cleanup();
      timer.stop();
    };
  }, [meetingId, user, loading, navigate]);

  /* ================= NOTIFICATIONS ================= */

  const addNotification = useCallback((message, type = "info") => {
    const id = Date.now();
    setNotifications((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 4000);
  }, []);

  const handleReaction = useCallback((reactionId) => {
    const emoji = REACTION_MAP[reactionId];
    if (!emoji) return;

    const id = Date.now() + Math.random();
    setActiveReactions((prev) => [...prev, { id, emoji }]);

    setTimeout(() => {
      setActiveReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2500);
  }, []);

  /* ================= TIMER ================= */

  useEffect(() => {
    if (validated && startedAt && !timer.running) {
      timer.startFrom(startedAt);
    }
  }, [validated, startedAt]); // removed timer from deps for stability

  /* ================= UI ACTIVITY ================= */

  const handleActivity = useCallback(() => {
    setControlsVisible(true);

    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }

    controlsTimeoutRef.current = setTimeout(() => {
      if (!activePanel) setControlsVisible(false);
    }, 5000);
  }, [activePanel]);

  useEffect(() => {
    window.addEventListener("mousemove", handleActivity);
    return () => {
      window.removeEventListener("mousemove", handleActivity);
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
    };
  }, [handleActivity]);

  /* ================= REFS FOR CIRCULAR DEPS ================= */

  const socketSendRef = useRef(null);

  /* ================= TRANSCRIPT BUFFER ================= */

  const transcriptBuffer = useTranscriptBuffer({
    sendFn: (text) => {
      if (socketSendRef.current) {
        socketSendRef.current(text);
      }
    },
  });

  const { isSupported: browserTranscriptionSupported } = useBrowserTranscription({
    enabled: validated && media.micOn && meetingActive,
    onResult: (text, isFinal) => {
      // 1. Instant local feedback
      setCaptions((prev) => {
        const last = prev[prev.length - 1];
        // If last caption is by me and was interim, update it
        if (last && last.speaker === (user?.name || "You") && last.isInterim) {
          return [...prev.slice(0, -1), { ...last, text, ts: Date.now(), isInterim: !isFinal }];
        }
        // Otherwise append new
        return [...prev, { speaker: user?.name || "You", text, ts: Date.now(), self: true, isInterim: !isFinal }].slice(-100);
      });

      // 2. Broadcast to others
      socket.sendTranscriptText(text, isFinal);
    }
  });

  /* ================= SOCKET ================= */

  const socket = useLiveSocket({
    enabled: validated,
    meetingId,
    user,

    onCaption: (payload) => {
      const { speaker, text, sentiment, source, is_final, ts } = payload;
      if (!text) return;
      const isSelf = speaker === (user?.name || "You");

      // 🛑 Avoid duplicate captions if we're using browser transcription for ourselves
      // If it's from the browser socket echo and we are the sender, ignore.
      // We already updated the UI locally.
      if (isSelf && source === "browser") return;

      setCaptions((prev) => {
        // If it's from the same speaker and the previous one was interim, replace it
        const last = prev[prev.length - 1];
        if (last && last.speaker === speaker && last.isInterim) {
          return [...prev.slice(0, -1), { speaker, text, ts: ts || Date.now(), self: isSelf, sentiment, isInterim: !is_final }];
        }
        return [...prev, { speaker, text, ts: ts || Date.now(), self: isSelf, sentiment, isInterim: !is_final }].slice(-100);
      });

      // Highlight speaker
      setParticipants((prev) =>
        prev.map((p) => {
          if (p.name === speaker) {
            return { ...p, isSpeaking: true, lastSpoke: Date.now() };
          }
          return p;
        })
      );

      setTimeout(() => {
        setParticipants((prev) =>
          prev.map((p) => {
            if (p.name === speaker && Date.now() - (p.lastSpoke || 0) >= 3000) {
              return { ...p, isSpeaking: false };
            }
            return p;
          })
        );
      }, 3000);
    },

    onInsights: (payload) => {
      console.log("📈 Real-time Insights Received:", payload);
      setLiveMetrics((prev) => ({
        ...prev,
        ...payload
      }));
    },

    onChat: ({ sender, message }) => {
      if (!message) return;
      setChatMessages((prev) => [
        ...prev,
        { sender, message, ts: Date.now(), self: false },
      ]);
      if (activePanel !== "chat") {
        addNotification(`${sender}: ${message.substring(0, 40)}`, "chat");
      }
    },

    onInsights: (data) => setLiveMetrics(data),
    onReaction: ({ reaction }) => handleReaction(reaction),

    onPinnedMessage: (msg) => {
      setPinnedMessage(msg);
      if (msg) addNotification(`New pinned message: ${msg.message.substring(0, 30)}...`, "info");
    },

    onMeetingState: ({ title, settings }) => {
      if (title) setMeetingTitle(title);
      if (settings) {
        setModeratorSettings(prev => ({ ...prev, ...settings }));
      }
    },

    onHandRaise: ({ userId, name, isRaised }) => {
      setParticipants((prev) =>
        prev.map((p) => (p.id === userId ? { ...p, isHandRaised: isRaised } : p))
      );
      if (isRaised) {
        addNotification(`${name} raised their hand!`, "hand");
      }
    },

    onScreenShareSignal: ({ from, signal }) => {
      if (from === user?.id) return; // Ignore self

      let peer = peersRef.current[from];
      if (!peer) {
        // Create a receiving peer
        peer = new Peer({ initiator: false, trickle: false });
        peer.on("signal", (data) => {
          socket.sendScreenShareSignal({ to: from, signal: data });
        });
        peer.on("stream", (stream) => {
          setRemoteScreenStream(stream);
          setPresenterId(from);
        });
        peer.on("close", () => {
          if (presenterId === from) {
            setRemoteScreenStream(null);
            setPresenterId(null);
          }
        });
        peersRef.current[from] = peer;
      }

      try {
        peer.signal(signal);
      } catch (e) {
        console.error("Peer signal error:", e);
      }
    },

    onParticipantJoined: ({ userId, name, role }) => {
      addNotification(`${name} joined the meeting.`, "success");

      // 🔥 If I am presenting, start sharing with this new user
      if (media.screenOn && media.screenStream && userId !== user.id) {
        const peer = new Peer({
          initiator: true,
          trickle: false,
          stream: media.screenStream
        });
        peer.on("signal", (data) => {
          socket.sendScreenShareSignal({ to: userId, signal: data });
        });
        peersRef.current[userId] = peer;
      }

      setParticipants((prev) => {
        if (prev.some((p) => p.id === userId)) return prev;
        return [
          ...prev,
          {
            id: userId,
            name: name || "Anonymous",
            role: role || "participant",
            isModerator: role === "moderator",
            joinedAt: Date.now()
          },
        ];
      });
      setPendingRequests((prev) => prev.filter((r) => r.userId !== userId));
    },

    onParticipantLeft: ({ userId }) => {
      setParticipants((prev) => {
        const target = prev.find(p => p.id === userId);
        if (target) {
          addNotification(`${target.name} left the meeting.`, "info");
        }
        return prev.filter((p) => p.id !== userId);
      });
      setPendingRequests((prev) => prev.filter((r) => r.userId !== userId));
    },

    onMeetingEnded: () => {
      if (endingRef.current) return;
      endingRef.current = true;
      transcriptBuffer.flush();
      setMeetingActive(false);
      media.cleanup();
      timer.stop();
      addNotification("The host has ended this meeting.", "info");
      setTimeout(() => {
        navigate(
          `${user.role === "participant" ? "/participant" : "/moderator"}/insights?meeting=${meetingId}`
        );
      }, 1500);
    },

    onParticipantRequest: ({ userId, name }) => {
      if (user.role !== "moderator") return;
      setPendingRequests(prev => {
        if (prev.some(r => r.userId === userId)) return prev;
        return [...prev, { userId, name, showToast: true }];
      });
      // Hide toast after 3 seconds, but keep in list for Sidebar
      setTimeout(() => {
        setPendingRequests(prev =>
          prev.map(r => r.userId === userId ? { ...r, showToast: false } : r)
        );
      }, 3000);
    },

    onJoinedSuccessfully: ({ participants: remoteParticipants, transcripts: history, pinnedMessage: initialPin }) => {
      // 0. Pinned message
      if (initialPin) setPinnedMessage(initialPin);

      // 1. Handle Transcripts
      if (history && Array.isArray(history)) {
        setCaptions(history.map(t => ({
          speaker: t.speaker,
          text: t.text,
          ts: t.ts,
          sentiment: t.sentiment,
          self: t.speaker === (user?.name || "You")
        })));
      }

      // 2. Handle Participants
      if (remoteParticipants && Array.isArray(remoteParticipants)) {
        setParticipants((prev) => {
          const newMap = new Map(prev.map((p) => [p.id, p]));
          remoteParticipants.forEach((p) => {
            if (p.id !== user.id && !newMap.has(p.id)) {
              newMap.set(p.id, {
                id: p.id,
                name: p.name,
                role: p.role,
                isModerator: p.role === "moderator",
                joinedAt: Date.now()
              });
            }
          });
          return Array.from(newMap.values());
        });
      }
    },

    onWaitingForAdmission: () => setIsWaiting(true),

    onAdmitted: () => {
      setIsWaiting(false);
      addNotification("You have been admitted!", "success");
      socket.rejoinMeeting();
    },

    onRejected: () => {
      alert("The host has denied your request to join.");
      navigate("/participant/join-meeting");
    },

    onError: (err) => {
      console.error("Socket Error:", err);
      if (err?.message === "No meeting found" || err?.message === "Meeting not live") {
        navigate("/participant/join-meeting", { state: { error: err.message } });
      } else {
        addNotification(err?.message || "An error occurred", "error");
      }
    }
  });

  // Sync socket sender ref
  useEffect(() => {
    socketSendRef.current = socket?.sendTranscript;
  }, [socket?.sendTranscript]);

  /* ================= SORTED PARTICIPANTS (HOST & SPEAKER PRIORITY) ================= */
  const sortedParticipants = useMemo(() => {
    return [...participants].sort((a, b) => {
      // 1. Moderator always first
      if (a.isModerator && !b.isModerator) return -1;
      if (!a.isModerator && b.isModerator) return 1;

      // 2. Currently Speaking
      if (a.isSpeaking && !b.isSpeaking) return -1;
      if (!a.isSpeaking && b.isSpeaking) return 1;

      // 3. Most recently spoke
      const timeA = a.lastSpoke || 0;
      const timeB = b.lastSpoke || 0;
      if (timeA !== timeB) return timeB - timeA;

      // 4. Join order (older first)
      const joinA = a.joinedAt || 0;
      const joinB = b.joinedAt || 0;
      if (joinA !== joinB) return joinA - joinB;

      // 5. Alphabetical by name
      return (a.name || "").localeCompare(b.name || "");
    });
  }, [participants]);

  /* ================= WHISPER AUDIO STREAM ================= */

  useAudioStreamer({
    enabled: validated && media.micOn && meetingActive && !browserTranscriptionSupported,
    audioStream: media.audioStream,
    onAudioChunk: socket.sendAudioChunk,
  });

  /* ================= SPEAKER HIGHLIGHT SYNC (LOCAL) ================= */

  useEffect(() => {
    setParticipants((prev) =>
      prev.map((p) => {
        if (p.isSelf) {
          return { ...p, isSpeaking: media.isSpeaking };
        }
        return p;
      })
    );
  }, [media.isSpeaking]);

  /* ================= SCREEN SHARE INITIATOR ================= */
  useEffect(() => {
    if (media.screenOn && media.screenStream) {
      // Start sharing with everyone
      participants.forEach(p => {
        if (p.id === user.id) return;

        const peer = new Peer({
          initiator: true,
          trickle: false,
          stream: media.screenStream
        });

        peer.on("signal", (data) => {
          socket.sendScreenShareSignal({ to: p.id, signal: data });
        });

        peersRef.current[p.id] = peer;
      });
    } else {
      // Stop sharing: Close all peers initiated by me
      Object.keys(peersRef.current).forEach(id => {
        if (peersRef.current[id].initiator) {
          peersRef.current[id].destroy();
          delete peersRef.current[id];
        }
      });
    }
  }, [media.screenOn, media.screenStream]);

  /* ================= ACTIONS ================= */

  const endMeeting = async (endForAll = null) => {
    if (endingRef.current) return;

    // Default behavior if not explicitly passed:
    // Moderators end for all, participants just leave.
    const shouldEndForAll = endForAll !== null ? endForAll : (user.role === "moderator");

    endingRef.current = true;

    try {
      transcriptBuffer.flush();
      setMeetingActive(false);

      if (shouldEndForAll && user.role === "moderator") {
        await apiFetch(`/moderator/meetings/${meetingId}/end`, {
          method: "PATCH",
        });
      }
    } catch (err) {
      console.error("Error ending meeting:", err);
    } finally {
      media.cleanup();
      timer.stop();
      navigate(
        `${user.role === "participant" ? "/participant" : "/moderator"}/insights?meeting=${meetingId}`
      );
    }
  };

  const updateTitle = async (newTitle) => {
    if (!newTitle?.trim() || user.role !== "moderator") return;
    try {
      const response = await apiFetch(`/moderator/meetings/${meetingId}`, {
        method: "PATCH",
        body: { title: newTitle.trim() },
      });
      setMeetingTitle(response.title);
      addNotification("Meeting title updated", "success");
      // Sync with others via socket
      socket.sendUpdateMeeting({ title: response.title });
    } catch (err) {
      console.error("Failed to update title:", err);
      addNotification("Failed to update title", "error");
    }
  };

  const handleUpdateModSetting = (key, value) => {
    if (user.role !== "moderator") return;
    const newSettings = { ...moderatorSettings, [key]: value };
    setModeratorSettings(newSettings);
    addNotification(`Security: ${key} is now ${value ? 'On' : 'Off'}`, "info");

    // Broadcast to others via socket (This will also call the DB commit in the new handler)
    socket.sendUpdateMeeting?.({ settings: newSettings });
  };


  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && meetingRef.current) {
        await meetingRef.current.requestFullscreen();
        setIsFullscreen(true);
        setActivePanel(null);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch { }
  };

  /* ================= RENDER ================= */

  if (!validated) return null;

  return (
    <div
      ref={meetingRef}
      className={`meet-root ${isFullscreen ? "fullscreen" : ""}`}
      onMouseMove={handleActivity}
    >
      <LiveTopBar
        title={meetingTitle}
        time={timer.time}
        isTranscribing={media.micOn}
        isModerator={user.role === "moderator"}
      />

      <div className="meet-main">
        {/* NOTIFICATIONS LAYER */}
        <div className="meet-notifications">
          {notifications.map((n) => (
            <div key={n.id} className={`meet-notif notif-${n.type}`}>
              {n.type === 'success' && <FiUserPlus className="notif-icon" />}
              {n.type === 'info' && <FiLogOut className="notif-icon" />}
              {n.type === 'hand' && <FiUsers className="notif-icon" />}
              {n.type === 'chat' && <FiMessageCircle className="notif-icon" />}
              <span className="notif-message">{n.message}</span>
            </div>
          ))}
        </div>

        {/* WAITING ROOM OVERLAY */}
        {isWaiting && (
          <div className="waiting-room-overlay">
            <div className="waiting-content">
              <div className="waiting-spinner"></div>
              <h2>Waiting for host...</h2>
              <p>The host has enabled the waiting room. Please wait strictly until you are admitted.</p>
            </div>
          </div>
        )}

        {/* ADMISSIONS TOAST LAYER */}
        {/* ADMISSIONS TOAST LAYER (MODERATOR ONLY) */}
        {user.role === "moderator" && pendingRequests.some(r => r.showToast) && (
          <div className="meet-admissions-overlay">
            {pendingRequests.filter(r => r.showToast).map((req) => (
              <div key={req.userId} className="admission-toast">
                <div className="toast-content">
                  <div className="user-info">
                    <span className="user-name">{req.name}</span>
                    <span className="user-action">wants to join this call</span>
                  </div>
                  <div className="toast-actions">
                    <button
                      className="btn-toast-reject"
                      onClick={() => {
                        socket.sendReject(req.userId);
                        setPendingRequests(prev => prev.filter(r => r.userId !== req.userId));
                      }}
                    >
                      Reject
                    </button>
                    <button
                      className="btn-toast-admit"
                      onClick={() => {
                        socket.sendAdmit(req.userId);
                        setPendingRequests(prev => prev.filter(r => r.userId !== req.userId));
                      }}
                    >
                      Admit
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="meet-stage-wrapper">
          <LiveStage
            videoRef={videoRef}
            camOn={media.camOn}
            screenOn={media.screenOn || !!remoteScreenStream}
            isScreenSharing={media.screenOn || !!remoteScreenStream}
            isSelf={true}
            isSpeaking={media.isSpeaking}
            activeReactions={activeReactions}
            displayName={user.name || "Anonymous"}
            user={user}
            camStream={media.camStream}
            screenStream={media.screenOn ? media.screenStream : remoteScreenStream}
            presenterId={media.screenOn ? user.id : presenterId}
            participants={sortedParticipants}
            captions={captions}
            modSettings={moderatorSettings}
            pinnedMessage={pinnedMessage}
            onUnpin={socket.sendUnpinMessage}
          />

          <LiveControls
            micOn={media.micOn}
            camOn={media.camOn}
            screenOn={media.screenOn}
            activePanel={activePanel}
            isFullscreen={isFullscreen}
            controlsVisible={controlsVisible}
            meetingTitle={meetingTitle}
            meetingId={meetingId}
            isModerator={user.role === "moderator"}
            onToggleMic={media.toggleMic}
            onToggleCamera={media.toggleCamera}
            onToggleScreen={media.toggleScreen}
            onToggleCaptions={() =>
              setActivePanel(activePanel === "captions" ? null : "captions")
            }
            onTogglePeople={() =>
              setActivePanel(activePanel === "people" ? null : "people")
            }
            onToggleChat={() =>
              setActivePanel(activePanel === "chat" ? null : "chat")
            }
            onToggleModControls={() =>
              setActivePanel(activePanel === "mod_controls" ? null : "mod_controls")
            }
            onToggleFullscreen={toggleFullscreen}
            onReact={(id) => {
              handleReaction(id);
              socket.sendReaction?.(id);
            }}
            onRaiseHand={socket.sendHandRaise}
            onUpdateTitle={updateTitle}
            onEndMeeting={endMeeting}
            meetingTime={timer.time}
          />
        </div>

        <LiveSidebar
          activePanel={activePanel}
          onClose={() => setActivePanel(null)}
          participants={sortedParticipants}
          captions={captions}
          chatMessages={chatMessages}
          onSendChat={(msg) => {
            socket.sendChat?.(msg);
            setChatMessages((prev) => [
              ...prev,
              { sender: "You", message: msg, ts: Date.now(), self: true },
            ]);
          }}
          isModerator={user.role === "moderator"}
          modSettings={moderatorSettings}
          onUpdateModSetting={handleUpdateModSetting}
          liveMetrics={liveMetrics}
          pendingRequests={pendingRequests}
          onAdmit={(uid) => {
            socket.sendAdmit(uid);
            setPendingRequests(prev => prev.filter(r => r.userId !== uid));
          }}
          onReject={(uid) => {
            socket.sendReject(uid);
            setPendingRequests(prev => prev.filter(r => r.userId !== uid));
          }}
          pinnedMessage={pinnedMessage}
          onPin={(msg) => socket.sendPinMessage(msg)}
          onUnpin={socket.sendUnpinMessage}
        />
      </div>
    </div>
  );
}
