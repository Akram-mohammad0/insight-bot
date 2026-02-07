from datetime import datetime
from extensions import db

class Analytics(db.Model):
    __tablename__ = "analytics"

    id = db.Column(db.Integer, primary_key=True)
    
    meeting_id = db.Column(
        db.UUID(as_uuid=True),
        db.ForeignKey("meetings.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # 🔥 PDF REQUIREMENTS
    total_speakers = db.Column(db.Integer, default=0)
    sentiment_breakdown = db.Column(db.JSON, nullable=True) # { "positive": 40, "neutral": 50, "negative": 10 }
    engagement_metrics = db.Column(db.JSON, nullable=True) # { "participation_rate": 85, "avg_speech_length": 12 }
    word_count = db.Column(db.Integer, default=0)
    
    calculated_at = db.Column(
        db.DateTime,
        default=datetime.utcnow,
        nullable=False
    )
