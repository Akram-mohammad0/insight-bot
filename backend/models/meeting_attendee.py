import uuid
from datetime import datetime
from extensions import db

class MeetingAttendee(db.Model):
    __tablename__ = "meeting_attendees"

    id = db.Column(
        db.UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    meeting_id = db.Column(
        db.UUID(as_uuid=True),
        db.ForeignKey("meetings.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    user_id = db.Column(
        db.UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    joined_at = db.Column(
        db.DateTime,
        nullable=False,
        default=datetime.utcnow
    )

    # 🔥 PDF REQUIREMENTS
    anonymous_id = db.Column(db.String(50), nullable=True) # "Speaker 1", etc.
    leave_time = db.Column(db.DateTime, nullable=True)
    speaking_duration = db.Column(db.Integer, default=0) # Total speaking time in seconds
    participation_score = db.Column(db.Float, default=0.0) # 0 to 100

    # Unique constraint to prevent duplicate attendance records
    __table_args__ = (
        db.UniqueConstraint('meeting_id', 'user_id', name='_meeting_user_uc'),
    )
