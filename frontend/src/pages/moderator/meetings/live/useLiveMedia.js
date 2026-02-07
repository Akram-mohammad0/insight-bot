import { useRef, useState, useCallback, useEffect } from "react";

/**
 * Live media + audio streaming (Whisper-ready)
 */
export default function useLiveMedia(videoRef) {
  /* ================= STREAM REFS ================= */
  const camStreamRef = useRef(null);
  const micStreamRef = useRef(null);
  const screenStreamRef = useRef(null);

  /* ================= AUDIO STREAMING ================= */
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const sourceRef = useRef(null);

  /* ================= STATE ================= */
  const [micOn, setMicOn] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [audioStream, setAudioStream] = useState(null);
  const [camStream, setCamStream] = useState(null);

  /* ================= VIDEO ================= */

  const attach = useCallback(
    (stream) => {
      const video = videoRef.current;
      if (!video) return;

      video.srcObject = stream;
      stream && video.play().catch(e => console.debug("Video play interrupted", e));
    },
    [videoRef]
  );

  /* ================= CAMERA ================= */

  const toggleCamera = async () => {
    if (!camStreamRef.current) {
      camStreamRef.current = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 60 }
        },
      });
    }

    const track = camStreamRef.current.getVideoTracks()[0];
    track.enabled = !camOn;

    const newState = !camOn;
    setCamOn(newState);
    setCamStream(newState ? camStreamRef.current : null);

    if (!camOn && !screenOn) attach(camStreamRef.current);
    if (camOn && !screenOn) attach(null);
  };

  /* ================= MICROPHONE ================= */

  const toggleMic = async () => {
    if (!micStreamRef.current) {
      micStreamRef.current = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
    }

    const track = micStreamRef.current.getAudioTracks()[0];
    track.enabled = !micOn;
    setMicOn((v) => !v);
    setAudioStream(micStreamRef.current);
  };

  /* Redundant audio streaming logic removed to use separate hook */

  /* ================= SCREEN ================= */

  const toggleScreen = async () => {
    if (screenOn) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenOn(false);
      attach(camOn ? camStreamRef.current : null);
      return;
    }

    const screen = await navigator.mediaDevices.getDisplayMedia({
      video: true,
    });

    screenStreamRef.current = screen;
    setScreenOn(true);
    attach(screen);

    screen.getVideoTracks()[0].onended = () => {
      screenStreamRef.current = null;
      setScreenOn(false);
      attach(camOn ? camStreamRef.current : null);
    };
  };

  /* ================= CLEANUP ================= */

  const cleanup = () => {
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());

    camStreamRef.current = null;
    micStreamRef.current = null;
    screenStreamRef.current = null;
    setCamStream(null);

    processorRef.current?.disconnect();
    sourceRef.current?.disconnect();
    audioContextRef.current?.close();

    processorRef.current = null;
    sourceRef.current = null;
    audioContextRef.current = null;

    attach(null);

    setMicOn(false);
    setCamOn(false);
    setScreenOn(false);
  };

  /* ================= API ================= */

  return {
    micOn,
    camOn,
    screenOn,
    audioStream,
    camStream,
    screenStream: screenOn ? screenStreamRef.current : null,

    toggleMic,
    toggleCamera,
    toggleScreen,

    cleanup,
  };
}
