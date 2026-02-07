from collections import defaultdict, Counter
from datetime import datetime

from extensions import socketio
from services.ai_service import (
    extract_keywords,
    detect_sentiment,
)

# ============================================================
# IN-MEMORY REAL-TIME STATE (PER MEETING)
# ============================================================

_live_state = defaultdict(lambda: {
    "keywords": Counter(),
    "speaker_time": Counter(),
    "sentiment_samples": [],
    "last_updated": None,
})


# ============================================================
# REAL-TIME TRANSCRIPT PROCESSING
# ============================================================

def process_transcript_live(meeting_id, speaker, text):
    """
    Runs for EVERY transcript line.
    - No DB writes
    - No AI calls
    - Fast
    - Socket-only
    """

    if not meeting_id or not text:
        return

    state = _live_state[meeting_id]

    # ---------- KEYWORDS ----------
    try:
        for k in extract_keywords(text):
            state["keywords"][k] += 1
    except Exception:
        pass

    # ---------- SPEAKER DOMINANCE ----------
    state["speaker_time"][speaker] += max(len(text.split()), 1)

    # ---------- SENTIMENT ----------
    try:
        state["sentiment_samples"].append(
            detect_sentiment(text)
        )
    except Exception:
        pass

    # ---------- PARTICIPATION ----------
    total_words = sum(state["speaker_time"].values())
    participation = (
        {
            s: round((count / total_words) * 100, 1)
            for s, count in state["speaker_time"].items()
        }
        if total_words > 0 else {}
    )

    # ---------- SENTIMENT BREAKDOWN ----------
    total_samples = len(state["sentiment_samples"])
    sentiment_counts = Counter(state["sentiment_samples"])
    sentiment_breakdown = (
        {
            s: round((count / total_samples) * 100, 1)
            for s, count in sentiment_counts.items()
        }
        if total_samples > 0 else {}
    )

    state["last_updated"] = datetime.utcnow()

    payload = {
        "keywords": [k for k, _ in state["keywords"].most_common(8)],
        "dominance": (
            state["speaker_time"].most_common(1)[0][0]
            if state["speaker_time"] else "—"
        ),
        "participation": participation,
        "sentimentBreakdown": sentiment_breakdown,
        "sentiment": _aggregate_sentiment(state["sentiment_samples"]),
    }

    # ---------- SOCKET EMIT (SAFE) ----------
    try:
        socketio.emit(
            "insights",
            payload,
            room=str(meeting_id),
        )
    except Exception:
        pass  # NEVER break transcription


# ============================================================
# FINALIZE (CLEANUP)
# ============================================================

def finalize_insights(meeting_id):
    """
    Called AFTER insights are persisted.
    Prevents memory leaks.
    """
    if meeting_id in _live_state:
        del _live_state[meeting_id]


# ============================================================
# HELPERS
# ============================================================

def _aggregate_sentiment(samples):
    if not samples:
        return "neutral"
    return Counter(samples).most_common(1)[0][0]


def get_live_state(meeting_id):
    """
    Returns SERIALIZABLE snapshot for persistence
    """
    state = _live_state.get(meeting_id)
    if not state:
        return None

    return {
        "keywords": dict(state["keywords"]),
        "speaker_time": dict(state["speaker_time"]),
        "sentiment_samples": list(state["sentiment_samples"]),
        "last_updated": state["last_updated"],
    }
