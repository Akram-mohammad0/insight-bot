from datetime import datetime
import uuid
from extensions import db


class User(db.Model):
    __tablename__ = "users"

    # =========================================================
    # PRIMARY KEY
    # =========================================================
    id = db.Column(
        db.UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )

    # =========================================================
    # CORE FIELDS
    # =========================================================
    name = db.Column(db.String(120), nullable=False)

    email = db.Column(
        db.String(120),
        unique=True,
        nullable=False,
        index=True
    )

    password_hash = db.Column(db.String(255), nullable=False)

    role = db.Column(
        db.String(20),
        nullable=False
    )  # moderator | participant

    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=datetime.utcnow
    )

    # 🔥 PDF REQUIREMENTS
    timezone = db.Column(db.String(50), nullable=True)
    preferences = db.Column(db.JSON, nullable=True)  # Store UI preferences, notification settings
    
    oauth_provider = db.Column(db.String(50), nullable=True)
    oauth_token = db.Column(db.Text, nullable=True)

    # =========================================================
    # RELATIONSHIPS
    # =========================================================
    meetings = db.relationship(
        "Meeting",
        backref="moderator",
        lazy="select",
        cascade="all, delete-orphan",
        single_parent=True   # ✅ REQUIRED WITH delete-orphan
    )
