import json
import os
import logging
import re
from collections import Counter
import google.generativeai as genai

# =========================
# CONFIG
# =========================

MAX_CHARS = 100_000

logger = logging.getLogger(__name__)

STOPWORDS = {
    "the", "is", "are", "a", "an", "to", "of", "and", "or",
    "in", "on", "for", "with", "we", "they", "it", "this",
    "that", "be", "as", "at", "by", "from", "was", "were",
}

# ============================================================
# AI MODEL (VALID, ENABLED, STABLE)
# ============================================================

def get_gemini_model():
    api_key = os.getenv("GOOGLE_API_KEY")
    if not api_key:
        logger.error("GOOGLE_API_KEY missing")
        return None

    genai.configure(api_key=api_key)

    try:
        logger.info("Using AI model: models/gemini-flash-latest")
        return genai.GenerativeModel(
            model_name="models/gemini-flash-latest",
            generation_config={
                "temperature": 0.2,
                "top_p": 0.9,
                "top_k": 40,
                "max_output_tokens": 2048,
                "response_mime_type": "application/json",
            }
        )
    except Exception:
        logger.exception("Gemini model initialization failed")
        return None


# ============================================================
# REAL-TIME HELPERS (NO AI CALLS)
# ============================================================

def extract_keywords(text, limit=6):
    if not text:
        return []

    words = re.findall(r"[a-zA-Z]{4,}", text.lower())
    words = [w for w in words if w not in STOPWORDS]
    counts = Counter(words)
    return [w for w, _ in counts.most_common(limit)]


def detect_sentiment(text):
    if not text:
        return "neutral"

    text = text.lower()

    positive = (
        "good", "great", "agree", "success", "positive",
        "yes", "clear", "approved", "done", "works"
    )
    negative = (
        "problem", "issue", "risk", "delay", "bad",
        "block", "blocked", "concern", "fail", "no"
    )

    score = 0
    for w in positive:
        if w in text:
            score += 1
    for w in negative:
        if w in text:
            score -= 1

    if score > 0:
        return "positive"
    if score < 0:
        return "negative"
    return "neutral"


# ============================================================
# FINAL POST-MEETING AI (ROBUST, SAFE)
# ============================================================

def generate_insights_from_transcripts(transcripts):
    """
    Runs once when meeting ends.
    NEVER crashes the app.
    Returns structured insights or None.
    """

    if not transcripts:
        logger.warning("No transcripts provided")
        return None

    raw_text = "\n".join(
        f"{t.speaker}: {t.text}"
        for t in transcripts
        if t.text
    )

    if not raw_text.strip():
        logger.warning("Transcript text empty")
        return None

    logger.info(f"Transcript chars before truncation: {len(raw_text)}")

    text = raw_text[:MAX_CHARS]

    prompt = f"""
Analyze the following meeting transcript.

Return ONLY valid JSON in this format:
{{
  "summary": "string",
  "action_items": ["string"],
  "decisions": ["string"],
  "risks": ["string"]
}}

Transcript:
{text}
"""

    try:
        model = get_gemini_model()
        if not model:
            return None

        response = model.generate_content(prompt)

        if not response or not response.text:
            logger.error("AI returned empty response")
            return None

        content = response.text.strip()

        # Strip markdown code blocks if Gemini adds them
        if content.startswith("```"):
            content = re.sub(r"^```(?:json)?\n?", "", content)
            content = re.sub(r"\n?```$", "", content).strip()

        try:
            data = json.loads(content)
        except json.JSONDecodeError:
            logger.error("AI did not return valid JSON")
            logger.error(content)
            return None

        return {
            "summary": str(data.get("summary", "")).strip(),
            "action_items": _clean_list(data.get("action_items")),
            "decisions": _clean_list(data.get("decisions")),
            "risks": _clean_list(data.get("risks")),
        }

    except Exception:
        logger.exception("AI insight generation failed")
        return None


# =========================
# HELPERS
# =========================

def _clean_list(value):
    if not isinstance(value, list):
        return []

    return [
        str(item).strip()
        for item in value
        if isinstance(item, str) and item.strip()
    ]
