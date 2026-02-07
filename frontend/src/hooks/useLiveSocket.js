import { useEffect, useRef, useCallback, useState } from "react";
import { getSocket } from "../services/socket";

/**
 * Live Socket Hook — PRODUCTION FINAL (WHISPER READY + AUTH SAFE)
 * - JWT-guarded socket connect
 * - No REST auth poisoning
 * - Whisper audio streaming safe
 */
export default function useLiveSocket({
  enabled = false,
  meetingId,
  user, // Add user here

  onCaption,
  onChat,
  onInsights,
  onMeetingState,
  onReaction,
  onParticipantJoined,
  onParticipantLeft,
  onHandRaise,
  onParticipantRequest,
  onWaitingForAdmission,
  onAdmitted,
  onRejected,
  onJoinedSuccessfully,
  onPinnedMessage,
  onMeetingEnded,
  onError,
}) {
  const socketRef = useRef(null);
  const joinedMeetingRef = useRef(null);
  const handlersRef = useRef({});
  const meetingIdRef = useRef(meetingId);

  const [connected, setConnected] = useState(false);

  /* ======================
     KEEP REFERENCES FRESH
  ====================== */

  meetingIdRef.current = meetingId;

  handlersRef.current = {
    onCaption,
    onChat,
    onInsights,
    onMeetingState,
    onReaction,
    onParticipantJoined,
    onParticipantLeft,
    onHandRaise,
    onParticipantRequest,
    onWaitingForAdmission,
    onAdmitted,
    onRejected,
    onJoinedSuccessfully,
    onPinnedMessage,
    onMeetingEnded,
    onError,
  };

  /* ======================
     CONNECT & LIFECYCLE
  ====================== */

  useEffect(() => {
    if (!enabled || !meetingId) return;

    const token = localStorage.getItem("access_token");

    if (!token) {
      console.error("Socket blocked: missing JWT");
      return;
    }

    const socket = getSocket();
    socketRef.current = socket;

    socket.auth = { token };

    const joinMeeting = () => {
      if (joinedMeetingRef.current === meetingIdRef.current) return;

      socket.emit("join_meeting", {
        meetingId: meetingIdRef.current,
      });

      // Also join a private room for user-specific events (admissions)
      if (user?.id) {
        socket.emit("join_room", { room: `user_${user.id}` });
      }

      joinedMeetingRef.current = meetingIdRef.current;
    };

    const leaveMeeting = () => {
      if (!joinedMeetingRef.current) return;

      socket.emit("leave_meeting", {
        meetingId: joinedMeetingRef.current,
      });

      joinedMeetingRef.current = null;
    };

    const handleConnect = () => {
      setConnected(true);
      joinMeeting();
    };

    const handleDisconnect = () => {
      setConnected(false);
      joinedMeetingRef.current = null;
    };

    const safe =
      (key) =>
        (payload) =>
          handlersRef.current[key]?.(payload);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    socket.on("caption", safe("onCaption"));
    socket.on("chat_message", safe("onChat"));
    socket.on("insights", safe("onInsights"));
    socket.on("meeting_state", safe("onMeetingState"));
    socket.on("reaction", safe("onReaction"));
    socket.on("participant_joined", safe("onParticipantJoined"));
    socket.on("participant_left", safe("onParticipantLeft"));
    socket.on("hand_raise", safe("onHandRaise"));

    // Admission events
    socket.on("participant_request", safe("onParticipantRequest"));
    socket.on("waiting_for_admission", safe("onWaitingForAdmission"));
    socket.on("participant_admitted", safe("onAdmitted"));
    socket.on("participant_rejected", safe("onRejected"));

    // Signaling for Screen Share
    socket.on("screen_share_signal", (payload) => {
      handlersRef.current.onScreenShareSignal?.(payload);
    });

    // Population
    socket.on("joined_successfully", safe("onJoinedSuccessfully"));
    socket.on("pinned_message_updated", safe("onPinnedMessage"));
    socket.on("meeting_ended", safe("onMeetingEnded"));

    socket.on("socket_error", safe("onError"));
    socket.on("meeting_error", safe("onError"));

    if (!socket.connected) socket.connect();
    else handleConnect();

    return () => {
      leaveMeeting();

      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);

      socket.off("caption");
      socket.off("chat_message");
      socket.off("insights");
      socket.off("meeting_state");
      socket.off("reaction");
      socket.off("participant_joined");
      socket.off("participant_left");
      socket.off("hand_raise");
      socket.off("participant_request");
      socket.off("waiting_for_admission");
      socket.off("participant_admitted");
      socket.off("participant_rejected");

      socket.off("meeting_ended");
      socket.off("pinned_message_updated");
      socket.off("socket_error");
      socket.off("meeting_error");

      setConnected(false);
    };
  }, [enabled, meetingId]);

  /* ======================
     SENDERS (RACE SAFE)
  ====================== */

  const canSend =
    enabled &&
    connected &&
    joinedMeetingRef.current === meetingIdRef.current;

  /* ---------- TEXT (fallback / debug) ---------- */

  const sendTranscript = useCallback((text) => {
    if (!canSend) return;
    if (!text?.trim()) return;

    socketRef.current?.emit("transcript_chunk", {
      meetingId: meetingIdRef.current,
      text: text.trim(),
    });
  }, [canSend]);

  /* ---------- 🔥 AUDIO (WHISPER STREAM) ---------- */
  /* PCM16 → JSON-safe Int16 array */

  const sendAudioChunk = useCallback((audioBuffer) => {
    if (!canSend) return;
    if (!audioBuffer) return;

    // Send binary directly to backend (SocketIO handles ArrayBuffer)
    socketRef.current?.emit("audio_chunk", {
      meetingId: meetingIdRef.current,
      audio: audioBuffer,
    });
  }, [canSend]);

  const sendTranscriptText = useCallback((text, isFinal) => {
    if (!canSend) return;
    if (!text?.trim()) return;

    socketRef.current?.emit("transcript_text", {
      meetingId: meetingIdRef.current,
      text: text.trim(),
      isFinal,
    });
  }, [canSend]);

  const sendScreenShareSignal = useCallback((payload) => {
    if (!canSend) return;
    socketRef.current?.emit("screen_share_signal", {
      meetingId: meetingIdRef.current,
      ...payload,
    });
  }, [canSend]);

  /* ---------- CHAT ---------- */

  const sendChat = useCallback((message) => {
    if (!canSend) return;
    if (!message?.trim()) return;

    socketRef.current?.emit("chat_message", {
      meetingId: meetingIdRef.current,
      message: message.trim(),
    });
  }, [canSend]);

  /* ---------- REACTIONS ---------- */

  const sendReaction = useCallback((reactionId) => {
    if (!canSend) return;
    if (!reactionId) return;

    socketRef.current?.emit("reaction", {
      meetingId: meetingIdRef.current,
      reaction: reactionId,
    });
  }, [canSend]);

  /* ---------- HAND RAISE ---------- */

  const sendHandRaise = useCallback((isRaised) => {
    if (!canSend) return;

    socketRef.current?.emit("hand_raise", {
      meetingId: meetingIdRef.current,
      isRaised,
    });
  }, [canSend]);

  /* ---------- MEETING META ---------- */

  const sendUpdateMeeting = useCallback((data) => {
    if (!canSend) return;

    socketRef.current?.emit("update_meeting", {
      meetingId: meetingIdRef.current,
      ...data,
    });
  }, [canSend]);

  /* ---------- ADMISSIONS ---------- */

  const sendAdmit = useCallback((userId) => {
    if (!canSend) return;
    socketRef.current?.emit("admit_participant", {
      meetingId: meetingIdRef.current,
      userId,
    });
  }, [canSend]);

  const sendReject = useCallback((userId) => {
    if (!canSend) return;
    socketRef.current?.emit("reject_participant", {
      meetingId: meetingIdRef.current,
      userId,
    });
  }, [canSend]);

  const rejoinMeeting = useCallback(() => {
    // Force call join_meeting after admission
    socketRef.current?.emit("join_meeting", {
      meetingId: meetingIdRef.current,
    });
  }, []);

  /* ======================
     API
  ====================== */

  return {
    connected,

    sendTranscript, // fallback
    sendAudioChunk, // 🔥 WHISPER
    sendTranscriptText, // 🔥 BROWSER API
    sendScreenShareSignal, // 🔥 WEBRTC SIGNALING

    sendChat,
    sendReaction,
    sendHandRaise,
    sendUpdateMeeting,
    sendAdmit,
    sendReject,
    rejoinMeeting,
    sendPinMessage: useCallback((message) => {
      if (!canSend) return;
      socketRef.current?.emit("pin_chat_message", {
        meetingId: meetingIdRef.current,
        message,
      });
    }, [canSend]),
    sendUnpinMessage: useCallback(() => {
      if (!canSend) return;
      socketRef.current?.emit("unpin_chat_message", {
        meetingId: meetingIdRef.current,
      });
    }, [canSend]),
  };
}
