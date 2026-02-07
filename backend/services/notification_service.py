from extensions import db, socketio
from models.notification import Notification

def create_notification(user_id, type, message, link=None):
    """
    Creates a persistent notification and emits it via SocketIO for real-time delivery.
    """
    notification = Notification(
        user_id=user_id,
        type=type,
        message=message,
        link=link
    )
    
    db.session.add(notification)
    db.session.commit()
    
    # Emit real-time update
    socketio.emit(
        "notification_received",
        {
            "id": str(notification.id),
            "type": notification.type,
            "message": notification.message,
            "link": notification.link,
            "created_at": notification.created_at.isoformat()
        },
        room=str(user_id) # Each user has their own private socket room
    )
    
    return notification

def get_user_notifications(user_id):
    return Notification.query.filter_by(user_id=user_id).order_by(Notification.created_at.desc()).all()

def mark_notification_as_read(notification_id):
    notif = Notification.query.get(notification_id)
    if notif:
        notif.read_status = True
        db.session.commit()
    return notif
