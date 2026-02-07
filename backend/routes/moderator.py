from uuid import UUID
from flask import Blueprint, request, jsonify
from flask_jwt_extended import (
    jwt_required,
    get_jwt,
    get_jwt_identity,
)

from extensions import db
from models.meeting import Meeting
from models.insight import Insight
from services.meeting_service import (
    get_dashboard_data,
    create_meeting,
    start_meeting,
    end_meeting_and_generate_insights,
    get_insights,
)
from services.export_service import export_pdf, export_word, export_ppt
from services.notification_service import get_user_notifications, mark_notification_as_read
from models.analytics import Analytics
from models.user import User
from utils.serializers import serialize_meeting, serialize_user
from extensions import db, socketio

moderator_bp = Blueprint("moderator", __name__)

VALID_STATUSES = {"upcoming", "live", "ended"}

# =========================================================
# ALLOW CORS PREFLIGHT
# =========================================================
@moderator_bp.before_request
def allow_options():
    if request.method == "OPTIONS":
        return "", 200


# =========================================================
# AUTH HELPERS (FIXED — NO LOGIC CHANGE)
# =========================================================

def current_moderator_id():
    # ✅ JWT identity is already the correct DB ID
    return get_jwt_identity()


def is_moderator():
    try:
        claims = get_jwt()
        return claims.get("role") in ("moderator", "admin")
    except Exception:
        return False


def forbidden():
    return jsonify({"error": "Forbidden"}), 403


def unauthorized():
    return jsonify({"error": "Unauthorized"}), 401


# =========================================================
# DASHBOARD
# =========================================================

@moderator_bp.route("/dashboard", methods=["GET"])
@jwt_required()
def dashboard():
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    return jsonify(get_dashboard_data(moderator_id)), 200


# =========================================================
# STATS
# =========================================================

@moderator_bp.route("/stats", methods=["GET"])
@jwt_required()
def stats():
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    return jsonify({
        "meetings": Meeting.query.filter_by(moderator_id=moderator_id).count(),
        "insights": Insight.query.join(Meeting)
            .filter(Meeting.moderator_id == moderator_id)
            .count(),
        "actions": Insight.query.join(Meeting)
            .filter(
                Meeting.moderator_id == moderator_id,
                Insight.type == "action_item"
            ).count(),
    }), 200


# =========================================================
# LIST MEETINGS
# =========================================================

@moderator_bp.route("/meetings", methods=["GET"])
@jwt_required()
def list_meetings():
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    status = request.args.get("status")
    query = Meeting.query.filter(Meeting.moderator_id == moderator_id)

    if status:
        if status not in VALID_STATUSES:
            return jsonify({"error": "Invalid status"}), 400
        query = query.filter(Meeting.status == status)

    # 🔥 FILTER BY INSIGHTS AVAILABILITY
    insights_filter = request.args.get("insights")
    if insights_filter == "ready":
        query = query.filter(Meeting.insights_status == "ready")

    meetings = query.order_by(Meeting.created_at.desc()).all()

    # 🔥 AUTO-REPAIR: Ensure status matches actual data (Prevents stuck "Processing" or "Failed" UI)
    repaired = False
    for m in meetings:
        if m.status == "ended" and m.insights_status != "ready":
            if Insight.query.filter_by(meeting_id=m.id).first():
                m.insights_status = "ready"
                repaired = True
    if repaired:
        db.session.commit()

    return jsonify([serialize_meeting(m) for m in meetings]), 200


# =========================================================
# GET SINGLE MEETING
# =========================================================

@moderator_bp.route("/meetings/<meeting_id>", methods=["GET"])
@jwt_required()
def get_meeting(meeting_id):
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    meeting = Meeting.query.filter_by(
        id=meeting_uuid,
        moderator_id=moderator_id
    ).first()

    if not meeting:
        return jsonify({"error": "Meeting not found"}), 404

    return jsonify(serialize_meeting(meeting)), 200


@moderator_bp.route("/meetings/<meeting_id>", methods=["PATCH"])
@jwt_required()
def update_meeting(meeting_id):
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    meeting = Meeting.query.filter_by(
        id=meeting_uuid,
        moderator_id=moderator_id
    ).first()

    if not meeting:
        return jsonify({"error": "Meeting not found"}), 404

    data = request.get_json()
    if "title" in data:
        meeting.title = data["title"]
    if "settings" in data:
        meeting.settings = data["settings"]
    
    db.session.commit()
    return jsonify(serialize_meeting(meeting)), 200


# =========================================================
# CREATE MEETING
# =========================================================

@moderator_bp.route("/meetings", methods=["POST"])
@jwt_required()
def create():
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()

    if not title:
        return jsonify({"error": "Title is required"}), 400

    scheduled_at = data.get("scheduled_at")
    if scheduled_at:
        try:
            from datetime import datetime
            # handle both "2026-02-02T15:00" and "2026-02-02T15:00:00"
            scheduled_at = datetime.fromisoformat(scheduled_at.replace("Z", "+00:00"))
        except Exception:
            return jsonify({"error": "Invalid date format"}), 400

    try:
        meeting = create_meeting(
            moderator_id=UUID(moderator_id),
            title=title,
            agenda=data.get("agenda"),
            scheduled_at=scheduled_at,
            platform=data.get("platform", "Internal"),
            settings=data.get("settings")
        )

        return jsonify({
            "id": str(meeting.id),
            "status": meeting.status,
        }), 201
    except Exception as e:
        print(f"❌ Meeting creation error: {e}")
        return jsonify({"error": "Failed to create meeting"}), 500


# =========================================================
# START MEETING
# =========================================================

@moderator_bp.route("/meetings/<meeting_id>/start", methods=["PATCH"])
@jwt_required()
def start(meeting_id):
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    meeting = Meeting.query.filter_by(
        id=meeting_uuid,
        moderator_id=moderator_id,
    ).first()

    if not meeting:
        return jsonify({"error": "Meeting not found"}), 404

    if meeting.status == "live":
        return jsonify({"status": "already_live"}), 200

    if meeting.status != "upcoming":
        return jsonify({"error": "Meeting cannot be started"}), 409

    start_meeting(meeting)
    return jsonify({"status": "live"}), 200


# =========================================================
# END MEETING
# =========================================================

@moderator_bp.route("/meetings/<meeting_id>/end", methods=["PATCH"])
@jwt_required()
def end(meeting_id):
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    meeting = Meeting.query.filter_by(
        id=meeting_uuid,
        moderator_id=moderator_id,
    ).first()

    if not meeting:
        return jsonify({"error": "Meeting not found"}), 404

    if meeting.status == "ended":
        return jsonify({"status": "already_ended"}), 200

    if meeting.status != "live":
        return jsonify({"error": "Meeting is not live"}), 409

    try:
        end_meeting_and_generate_insights(meeting)
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise

    # 🔥 NOTIFY CLIENTS REAL-TIME
    socketio.emit(
        "meeting_ended",
        {"meetingId": str(meeting_uuid)},
        room=str(meeting_uuid)
    )

    return jsonify({"status": "ended"}), 200


# =========================================================
# INSIGHTS
# =========================================================

@moderator_bp.route("/meetings/<meeting_id>/insights", methods=["GET"])
@jwt_required()
def meeting_insights(meeting_id):
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    meeting = Meeting.query.filter_by(
        id=meeting_uuid,
        moderator_id=moderator_id
    ).first()

    if not meeting:
        return jsonify({"error": "Meeting not found"}), 404

    insights = get_insights(meeting_uuid)
    
    # 🔥 REPAIR STATUS: If insights exist but status is not ready, fix it.
    if insights and meeting.insights_status != "ready":
        print(f"🔧 Repairing insights_status for {meeting_id} -> ready")
        meeting.insights_status = "ready"
        db.session.commit()
        
        # Notify client
        from extensions import socketio
        from models.meeting_attendee import MeetingAttendee
        
        payload = {"meetingId": str(meeting_uuid), "status": "ready"}
        socketio.emit("insights_ready", payload, room=f"user_{meeting.moderator_id}")
        
        attendees = MeetingAttendee.query.filter_by(meeting_id=meeting_uuid).all()
        for a in attendees:
            if str(a.user_id) != str(meeting.moderator_id):
                socketio.emit("insights_ready", payload, room=f"user_{a.user_id}")
    
    # 🔥 LAZY GENERATION: If no insights, try generating them now
    if not insights:
        from models.transcript import Transcript
        from services.ai_service import generate_insights_from_transcripts
        from services.insight_engine import finalize_insights
        
        print(f"🕵️ No insights found for {meeting_id}, attempting lazy generation...")
        transcripts = Transcript.query.filter_by(meeting_id=meeting_uuid).all()
        
        if transcripts:
            try:
                ai_data = generate_insights_from_transcripts(transcripts)
                if ai_data:
                    # Save them
                    insight_objects = []
                    if ai_data.get("summary"):
                        insight_objects.append(Insight(meeting_id=meeting_uuid, type="summary", content=ai_data["summary"]))
                    insight_objects.extend(Insight(meeting_id=meeting_uuid, type="action_item", content=c) for c in ai_data.get("action_items", []))
                    insight_objects.extend(Insight(meeting_id=meeting_uuid, type="decision", content=c) for c in ai_data.get("decisions", []))
                    insight_objects.extend(Insight(meeting_id=meeting_uuid, type="risk", content=c) for c in ai_data.get("risks", []))
                    
                    db.session.bulk_save_objects(insight_objects)
                    
                    # 🔥 UPDATE MEETING STATUS
                    meeting.insights_status = "ready"
                    db.session.commit()
                    
                    # 🔥 NOTIFY CLIENT REAL-TIME
                    from extensions import socketio
                    from models.meeting_attendee import MeetingAttendee
                    
                    payload = {"meetingId": str(meeting_uuid), "status": "ready"}
                    socketio.emit("insights_ready", payload, room=f"user_{meeting.moderator_id}")
                    
                    attendees = MeetingAttendee.query.filter_by(meeting_id=meeting_uuid).all()
                    for a in attendees:
                        if str(a.user_id) != str(meeting.moderator_id):
                            socketio.emit("insights_ready", payload, room=f"user_{a.user_id}")
                    
                    # fetch again
                    insights = get_insights(meeting_uuid)
            except Exception as e:
                print(f"❌ Lazy generation failed: {e}")

    if not insights:
        return jsonify({"status": "processing"}), 200

    return jsonify({
        "status": "ready",
        "summary": next((i["content"] for i in insights if i["type"] == "summary"), ""),
        "actionItems": [i["content"] for i in insights if i["type"] == "action_item"],
        "decisions": [i["content"] for i in insights if i["type"] == "decision"],
        "risks": [i["content"] for i in insights if i["type"] == "risk"],
    }), 200


# =========================================================
# DELETE MEETING
# =========================================================

@moderator_bp.route("/meetings/<meeting_id>", methods=["DELETE"])
@jwt_required()
def delete_meeting(meeting_id):
    moderator_id = current_moderator_id()
    print(f"🕵️ Delete request for meeting {meeting_id} from moderator {moderator_id}")
    
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    meeting = Meeting.query.filter_by(
        id=meeting_uuid,
        moderator_id=moderator_id,
    ).first()

    if not meeting:
        print(f"⚠️ Meeting {meeting_id} not found for moderator {moderator_id}")
        return jsonify({"error": "Meeting not found"}), 404

    if meeting.status != "ended":
        return jsonify({"error": f"Only ended meetings can be deleted. Current status: {meeting.status}"}), 409

    try:
        db.session.delete(meeting)
        db.session.commit()
        print(f"✅ Meeting {meeting_id} deleted successfully.")
        return jsonify({"deleted": True}), 200
    except Exception as e:
        db.session.rollback()
        print(f"❌ Failed to delete meeting {meeting_id}: {e}")
        return jsonify({"error": str(e)}), 500


# =========================================================
# EXPORTS
# =========================================================

@moderator_bp.route("/meetings/<meeting_id>/export/<export_type>", methods=["GET"])
@jwt_required()
def export_meeting(meeting_id, export_type):
    moderator_id = current_moderator_id()
    if not moderator_id:
        return unauthorized()
    if not is_moderator():
        return forbidden()

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    meeting = Meeting.query.filter_by(
        id=meeting_uuid,
        moderator_id=moderator_id,
    ).first()

    if not meeting:
        return jsonify({"error": "Meeting not found"}), 404

    if export_type == "pdf":
        return export_pdf(meeting)
    elif export_type == "word":
        return export_word(meeting)
    elif export_type == "ppt":
        return export_ppt(meeting)
    else:
        return jsonify({"error": "Invalid export type"}), 400


# =========================================================
# ANALYTICS
# =========================================================

@moderator_bp.route("/meetings/<meeting_id>/analytics", methods=["GET"])
@jwt_required()
def meeting_analytics(meeting_id):
    moderator_id = current_moderator_id()
    if not is_moderator(): return forbidden()
    
    analytics = Analytics.query.filter_by(meeting_id=meeting_id).first()
    if not analytics:
        return jsonify({"error": "Analytics not found"}), 404
        
    return jsonify({
        "totalSpeakers": analytics.total_speakers,
        "sentimentBreakdown": analytics.sentiment_breakdown,
        "engagementMetrics": analytics.engagement_metrics,
        "wordCount": analytics.word_count,
        "calculatedAt": analytics.calculated_at.isoformat()
    }), 200


# =========================================================
# NOTIFICATIONS
# =========================================================

@moderator_bp.route("/notifications", methods=["GET"])
@jwt_required()
def list_notifications():
    user_id = current_moderator_id()
    notifications = get_user_notifications(user_id)
    return jsonify([{
        "id": str(n.id),
        "type": n.type,
        "message": n.message,
        "read": n.read_status,
        "link": n.link,
        "createdAt": n.created_at.isoformat()
    } for n in notifications]), 200

@moderator_bp.route("/notifications/<notif_id>/read", methods=["PATCH"])
@jwt_required()
def read_notification(notif_id):
    mark_notification_as_read(notif_id)
    return jsonify({"success": True}), 200


# =========================================================
# PROFILE
# =========================================================

@moderator_bp.route("/profile", methods=["GET"])
@jwt_required()
def get_profile():
    user = User.query.get(current_moderator_id())
    return jsonify(serialize_user(user)), 200

@moderator_bp.route("/profile", methods=["PUT"])
@jwt_required()
def update_profile():
    user = User.query.get(current_moderator_id())
    data = request.get_json()
    
    if "name" in data: user.name = data["name"]
    if "timezone" in data: user.timezone = data["timezone"]
    if "preferences" in data: user.preferences = data["preferences"]
    
    db.session.commit()
    return jsonify(serialize_user(user)), 200

