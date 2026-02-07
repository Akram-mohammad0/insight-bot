import time
import threading
import numpy as np
from collections import defaultdict, deque
from faster_whisper import WhisperModel

# ============================================================
# CONFIG
# ============================================================

SAMPLE_RATE = 16000
CHANNELS = 1

MAX_BUFFER_SECONDS = 30          # 🔥 HARD CAP (CPU safety)
MIN_TRANSCRIBE_SECONDS = 0.8     # 🔥 Optimized for context (0.8s)
OVERLAP_SECONDS = 0.3            # 🔥 Higher overlap for better phrase stitching
MAX_SEGMENT_SECONDS = 15.0       # 🔥 slightly longer allowed

# ============================================================
# LOAD WHISPER MODEL (ONCE)
# ============================================================

_whisper_model = WhisperModel(
    model_size_or_path="base",  # 🔥 'base' is much faster for real-time CPU than 'small'
    device="cpu",
    compute_type="int8",
)

# ============================================================
# IN-MEMORY AUDIO BUFFERS
# ============================================================

_AUDIO_BUFFERS = defaultdict(
    lambda: deque(maxlen=int(SAMPLE_RATE * MAX_BUFFER_SECONDS))
)

_LAST_FLUSH = defaultdict(lambda: 0.0)
_LOCK = threading.Lock()

# ============================================================
# AUDIO INGEST
# ============================================================

def push_audio_chunk(meeting_id: str, pcm16_bytes: bytes):
    if not pcm16_bytes:
        return

    audio_np = np.frombuffer(
        pcm16_bytes, dtype=np.int16
    ).astype(np.float32)

    audio_np /= 32768.0

    with _LOCK:
        _AUDIO_BUFFERS[meeting_id].extend(audio_np.tolist())


# ============================================================
# TRANSCRIPTION
# ============================================================

def maybe_transcribe(meeting_id: str):
    now = time.time()

    with _LOCK:
        buffer = _AUDIO_BUFFERS.get(meeting_id)
        last = _LAST_FLUSH.get(meeting_id, 0.0)

        if not buffer:
            return None

        duration = len(buffer) / SAMPLE_RATE

        # 🔥 not enough audio
        if duration < MIN_TRANSCRIBE_SECONDS:
            return None

        # 🔥 rate limit
        if now - last < MIN_TRANSCRIBE_SECONDS:
            return None

        # 🔥 cap segment size (CPU safety)
        max_samples = int(MAX_SEGMENT_SECONDS * SAMPLE_RATE)
        audio = np.array(
            list(buffer)[-max_samples:], dtype=np.float32
        )

        # 🔥 retain overlap instead of full clear
        overlap_samples = int(OVERLAP_SECONDS * SAMPLE_RATE)
        buffer.clear()
        buffer.extend(audio[-overlap_samples:].tolist())

        _LAST_FLUSH[meeting_id] = now

    # ----------------------------
    # WHISPER INFERENCE
    # ----------------------------

    segments, _ = _whisper_model.transcribe(
        audio,
        language="en",
        vad_filter=True,
        beam_size=3,          # 🔥 Better accuracy than 1 or 2
        best_of=1,
    )

    texts = [
        seg.text.strip()
        for seg in segments
        if seg.text and seg.text.strip()
    ]

    final_text = " ".join(texts).strip()
    return final_text or None


# ============================================================
# CLEANUP
# ============================================================

def clear_meeting(meeting_id: str):
    """
    Clears ALL buffers starting with this meeting_id (handles speakers)
    """
    with _LOCK:
        targets = [k for k in _AUDIO_BUFFERS.keys() if k.startswith(meeting_id)]
        for k in targets:
            _AUDIO_BUFFERS.pop(k, None)
            _LAST_FLUSH.pop(k, None)
