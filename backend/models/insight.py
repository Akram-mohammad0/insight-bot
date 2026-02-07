from datetime import datetime
from extensions import db


class Insight(db.Model):
    __tablename__ = "insights"

    id = db.Column(
        db.Integer,
        primary_key=True
    )

    # =========================
    # RELATIONSHIP
    # =========================

    meeting_id = db.Column(
        db.UUID(as_uuid=True),
        db.ForeignKey("meetings.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # =========================
    # CONTROLLED TYPE
    # =========================

    type = db.Column(
        db.Enum(
            "summary",
            "action_item",
            "decision",
            "risk",
            name="insight_type_enum",
        ),
        nullable=False,
        index=True,
    )

    # =========================
    # CONTENT
    # =========================

    content = db.Column(
        db.Text,
        nullable=False,
    )

    # =========================
    # METADATA
    # =========================

    created_at = db.Column(
        db.DateTime,
        default=datetime.utcnow,
        nullable=False,
        index=True,
    )

    # =========================
    # DEDUPLICATION SAFETY
    # =========================

    __table_args__ = (
        db.UniqueConstraint(
            "meeting_id",
            "type",
            "content",
            name="uq_insight_dedup",
        ),
    )

    def __repr__(self):
        return f"<Insight {self.type} | {self.meeting_id}>"
