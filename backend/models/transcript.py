

from datetime import datetime
from extensions import db


class Transcript(db.Model):
    __tablename__ = "transcripts"

    # =========================
    # PRIMARY KEY
    # =========================
    id = db.Column(db.Integer, primary_key=True)

    # =========================
    # RELATIONSHIP
    # =========================
    meeting_id = db.Column(
        db.UUID(as_uuid=True),
        db.ForeignKey("meetings.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # =========================
    # CONTENT
    # =========================
    speaker = db.Column(db.String(120), nullable=False)
    text = db.Column(db.Text, nullable=False)

    # =========================
    # TIMESTAMP (SINGLE SOURCE OF TRUTH)
    # =========================
    timestamp = db.Column(
        db.DateTime,
        nullable=False,
        default=datetime.utcnow,
        index=True
    )

    # 🔥 PDF REQUIREMENTS
    sentiment = db.Column(db.String(20), nullable=True) # positive, neutral, negative
    confidence_score = db.Column(db.Float, nullable=True)
    language = db.Column(db.String(10), default="en")
