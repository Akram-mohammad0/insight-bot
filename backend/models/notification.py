from datetime import datetime
import uuid
from extensions import db

class Notification(db.Model):
    __tablename__ = "notifications"

    id = db.Column(
        db.UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4
    )
    
    user_id = db.Column(
        db.UUID(as_uuid=True),
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    # 🔥 PDF REQUIREMENTS
    type = db.Column(db.String(50), nullable=False) # invitation, transcript_ready, action_item
    message = db.Column(db.Text, nullable=False)
    read_status = db.Column(db.Boolean, default=False)
    
    link = db.Column(db.String(255), nullable=True) # Deep link to meeting or insights
    
    created_at = db.Column(
        db.DateTime,
        default=datetime.utcnow,
        nullable=False
    )
