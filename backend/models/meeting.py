from datetime import datetime
import uuid
from extensions import db


class Meeting(db.Model):
    __tablename__ = "meetings"

    # =========================================================
    # PRIMARY KEY
    # =========================================================
    id = db.Column(
        db.UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    # =========================================================
    # CORE DATA
    # =========================================================
    title = db.Column(db.String(255), nullable=False)

    agenda = db.Column(db.Text, nullable=True)
    scheduled_at = db.Column(db.DateTime, nullable=True)

    # =========================================================
    # RELATIONSHIPS
    # =========================================================
    moderator_id = db.Column(
        db.UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # 🔥 BACK REFERENCES
    insights = db.relationship(
        "Insight",
        backref="meeting",
        cascade="all, delete-orphan",
        lazy=True
    )
    transcripts = db.relationship(
        "Transcript",
        backref="meeting",
        cascade="all, delete-orphan",
        lazy=True
    )
    analytics = db.relationship(
        "Analytics",
        backref="meeting",
        uselist=False,
        cascade="all, delete-orphan",
        lazy=True
    )

    # =========================================================
    # STATE
    # =========================================================
    status = db.Column(
        db.String(20),
        nullable=False
    )
    # allowed values enforced in code:
    # upcoming | live | ended

    # 🔥 INSIGHTS STATE (REQUIRED FOR EXPORT FLOW)
    insights_status = db.Column(
        db.String(20),
        nullable=False,
        default="pending",
        index=True
    )
    # allowed values:
    # pending | processing | ready | failed

    # =========================================================
    # METADATA
    # =========================================================
    platform = db.Column(db.String(50), default="Internal")
    duration = db.Column(db.Integer, nullable=True)
    meeting_link = db.Column(db.String(255), nullable=True)
    access_code = db.Column(db.String(20), unique=True, nullable=True)
    settings = db.Column(db.JSON, nullable=True)

    started_at = db.Column(db.DateTime, nullable=True)
    ended_at = db.Column(db.DateTime, nullable=True)

    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=datetime.utcnow
    )
