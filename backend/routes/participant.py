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
from models.meeting_attendee import MeetingAttendee
from services.meeting_service import (
    get_dashboard_data,
    get_insights,
)
from services.export_service import export_pdf, export_word, export_ppt
from services.notification_service import get_user_notifications, mark_notification_as_read
from models.user import User
from utils.serializers import serialize_meeting, serialize_user

participant_bp = Blueprint("participant", __name__)


# =========================================================
# INTERNAL HELPERS (PLACE IT HERE)
# =========================================================

def _join_meeting(meeting, user_id):
    # 🔥 CRITICAL: Actually add the attendee to DB now that they are admitted
    try:
        pid = UUID(user_id)
    except ValueError:
        # If user_id is not a valid UUID string, we can't proceed
        print(f"Warning: Invalid user_id format for _join_meeting: {user_id}")
        return

    existing = MeetingAttendee.query.filter_by(
        meeting_id=meeting.id,
        user_id=pid
    ).first()

    if not existing:
        db.session.add(
            MeetingAttendee(
                meeting_id=meeting.id,
                user_id=pid
            )
        )
        db.session.commit()
        
# =========================================================
# AUTH HELPERS
# =========================================================

def is_participant():
    try:
        claims = get_jwt()
        role = claims.get("role")
        if role and str(role).strip().lower() == "participant":
            return True
            
        # Fallback: Check DB (Handles legacy tokens or missing claims)
        user_id = get_jwt_identity()
        if user_id:
            user = User.query.get(UUID(user_id))
            if user and user.role == "participant":
                return True
                
        return False
    except Exception as e:
        print(f"Token check failed: {e}")
        return False

def forbidden():
    try:
        claims = get_jwt()
        role = claims.get("role", "unknown")
    except:
        role = "error_getting_claims"
    return jsonify({"error": f"Forbidden: Participant role required. Your role: '{role}'"}), 403

def unauthorized():
    return jsonify({"error": "Unauthorized"}), 401


# =========================================================
# DEBUG
# =========================================================

@participant_bp.route("/debug-token", methods=["GET"])
@jwt_required()
def debug_token():
    return jsonify(get_jwt()), 200

# =========================================================
# DASHBOARD / STATS
# =========================================================

@participant_bp.route("/stats", methods=["GET"])
@jwt_required()
def stats():
    if not is_participant():
        return forbidden()
    
    user_id = UUID(get_jwt_identity())
    
    # Participants can only see stats for meetings they joined
    meetings_query = Meeting.query.join(MeetingAttendee).filter(MeetingAttendee.user_id == user_id)
    
    return jsonify({
        "meetings": meetings_query.count(),
        "insights": Insight.query.join(Meeting).join(MeetingAttendee).filter(
            MeetingAttendee.user_id == user_id,
            Meeting.status == "ended"
        ).count(),
        "actions": Insight.query.join(Meeting).join(MeetingAttendee).filter(
            MeetingAttendee.user_id == user_id,
            Meeting.status == "ended",
            Insight.type == "action_item"
        ).count(),
    }), 200


# =========================================================
# MEETINGS
# =========================================================

@participant_bp.route("/meetings", methods=["GET"])
@jwt_required()
def list_meetings():
    if not is_participant():
        return forbidden()

    user_id = UUID(get_jwt_identity())
    status = request.args.get("status")
    
    # Participants see meetings they joined
    query = Meeting.query.join(MeetingAttendee).filter(MeetingAttendee.user_id == user_id)

    if status:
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


@participant_bp.route("/meetings/<meeting_id>", methods=["GET"])
@jwt_required()
def get_meeting(meeting_id):
    if not is_participant():
        return forbidden()

    user_id = UUID(get_jwt_identity())
    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    # Relaxed check: allow if meeting is live/upcoming OR if user is already an attendee
    meeting = Meeting.query.get(meeting_uuid)
    if not meeting:
        return jsonify({"error": "Meeting not found"}), 404

    is_attendee = MeetingAttendee.query.filter_by(
        meeting_id=meeting_uuid, 
        user_id=user_id
    ).first() is not None

    # 🔥 Check for Locked Meeting
    settings = meeting.settings or {}
    if settings.get("lockMeeting") and not is_attendee:
        return jsonify({"error": "No meeting found"}), 403

    if not is_attendee and meeting.status not in ["live", "upcoming"]:
        return jsonify({"error": "Meeting finished or access denied"}), 403

    return jsonify(serialize_meeting(meeting)), 200


# =========================================================
# INSIGHTS
# =========================================================

@participant_bp.route("/meetings/<meeting_id>/insights", methods=["GET"])
@jwt_required()
def meeting_insights(meeting_id):
    if not is_participant():
        return forbidden()

    try:
        user_id = UUID(get_jwt_identity())
        try:
            meeting_uuid = UUID(meeting_id)
        except Exception:
            return jsonify({"error": "Invalid meeting ID"}), 400

        # Participant must have joined the meeting
        meeting = Meeting.query.join(MeetingAttendee).filter(
            Meeting.id == meeting_uuid,
            MeetingAttendee.user_id == user_id
        ).first()

        if not meeting:
            return jsonify({"error": "Meeting not found or access denied"}), 404

        insights = get_insights(meeting_uuid)
        
        # 🔥 REPAIR STATUS
        if insights and meeting.insights_status != "ready":
            print(f"🔧 Repairing insights_status for {meeting_id} -> ready")
            meeting.insights_status = "ready"
            db.session.commit()
            
            # Notify
            from extensions import socketio
            payload = {"meetingId": str(meeting_uuid), "status": "ready"}
            socketio.emit("insights_ready", payload, room=f"user_{meeting.moderator_id}")
            
            attendees = MeetingAttendee.query.filter_by(meeting_id=meeting_uuid).all()
            for a in attendees:
                if str(a.user_id) != str(meeting.moderator_id):
                    socketio.emit("insights_ready", payload, room=f"user_{a.user_id}")
        
        # 🔥 LAZY GENERATION
        if not insights:
            from models.transcript import Transcript
            from services.ai_service import generate_insights_from_transcripts
            
            if meeting.status == "ended":
                print(f"🕵️ No insights found for {meeting_id}, attempting lazy generation...")
                transcripts = Transcript.query.filter_by(meeting_id=meeting_uuid).all()
                if transcripts:
                    try:
                        ai_data = generate_insights_from_transcripts(transcripts)
                        if ai_data:
                            insight_objects = []
                            if ai_data.get("summary"):
                                insight_objects.append(Insight(meeting_id=meeting_uuid, type="summary", content=ai_data["summary"]))
                            insight_objects.extend(Insight(meeting_id=meeting_uuid, type="action_item", content=c) for c in ai_data.get("action_items", []))
                            insight_objects.extend(Insight(meeting_id=meeting_uuid, type="decision", content=c) for c in ai_data.get("decisions", []))
                            insight_objects.extend(Insight(meeting_id=meeting_uuid, type="risk", content=c) for c in ai_data.get("risks", []))
                            
                            db.session.bulk_save_objects(insight_objects)
                            meeting.insights_status = "ready"
                            db.session.commit()
                            
                            # fetch again
                            insights = get_insights(meeting_uuid)
                    except Exception as e:
                        print(f"❌ Lazy generation failed: {e}")

        if not insights:
            return jsonify({"status": "processing"}), 200

        return jsonify({
            "status": "ready",
            "meetingTitle": meeting.title,
            "summary": next((i["content"] for i in insights if str(i["type"]) == "summary" or str(i["type"]) == "insight_type_enum.summary"), ""),
            "actionItems": [i["content"] for i in insights if "action_item" in str(i["type"])],
            "decisions": [i["content"] for i in insights if "decision" in str(i["type"])],
            "risks": [i["content"] for i in insights if "risk" in str(i["type"])],
        }), 200
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": "Internal Server Error", "message": str(e)}), 500


# =========================================================
# EXPORTS
# =========================================================

@participant_bp.route("/meetings/<meeting_id>/export/<export_type>", methods=["GET"])
@jwt_required()
def export_meeting(meeting_id, export_type):
    if not is_participant():
        return forbidden()

    user_id = UUID(get_jwt_identity())
    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    # Participant must have joined the meeting
    meeting = Meeting.query.join(MeetingAttendee).filter(
        Meeting.id == meeting_uuid,
        MeetingAttendee.user_id == user_id
    ).first()

    if not meeting:
        return jsonify({"error": "Meeting not found or access denied"}), 404

    if export_type == "pdf":
        return export_pdf(meeting)
    elif export_type == "word":
        return export_word(meeting)
    elif export_type == "ppt":
        return export_ppt(meeting)
    else:
        return jsonify({"error": "Invalid export type"}), 400


# =========================================================
# JOIN BY MEETING LINK (PRIMARY)
# =========================================================

@participant_bp.route("/meetings/join-by-id", methods=["POST"])
@jwt_required()
def join_by_id():
    if not is_participant():
        return forbidden()

    # ✅ SAFE: identity is already correct
    user_id = get_jwt_identity()

    # ✅ SAFE JSON parsing
    data = request.get_json(silent=True) or {}
    meeting_id = data.get("meetingId")

    if not meeting_id:
        return jsonify({"error": "meetingId is required"}), 400

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return jsonify({"error": "Invalid meeting ID"}), 400

    meeting = Meeting.query.get(meeting_uuid)
    if not meeting:
        return jsonify({"error": "No meeting found"}), 404

    if meeting.status == "ended":
        return jsonify({"error": "This meeting has already ended"}), 400

    # 🔥 Check for Locked Meeting
    settings = meeting.settings or {}
    if settings.get("lockMeeting"):
        return jsonify({"error": "No meeting found"}), 403

    # 🔥 Check if waiting room is enabled
    waiting_room = bool(settings.get("waitingRoom", True))
    
    # If waiting room is on, we don't 'join' them in DB yet.
    # They only get added to attendee list when explicitly ADMITTED.
    if not waiting_room:
        _join_meeting(meeting, user_id)
    else:
        print(f"DEBUG REST: Skipping DB join for {user_id} - Waiting Room is ON")

    return jsonify({
        "meetingId": str(meeting.id),
        "title": meeting.title,
        "status": meeting.status
    }), 200


# =========================================================
# NOTIFICATIONS
# =========================================================

@participant_bp.route("/notifications", methods=["GET"])
@jwt_required()
def list_notifications():
    user_id = UUID(get_jwt_identity())
    notifications = get_user_notifications(user_id)
    return jsonify([{
        "id": str(n.id),
        "type": n.type,
        "message": n.message,
        "read": n.read_status,
        "link": n.link,
        "createdAt": n.created_at.isoformat()
    } for n in notifications]), 200

@participant_bp.route("/notifications/<notif_id>/read", methods=["PATCH"])
@jwt_required()
def read_notification(notif_id):
    mark_notification_as_read(notif_id)
    return jsonify({"success": True}), 200


# =========================================================
# PROFILE
# =========================================================

@participant_bp.route("/profile", methods=["GET"])
@jwt_required()
def get_profile():
    user = User.query.get(get_jwt_identity())
    return jsonify(serialize_user(user)), 200

@participant_bp.route("/profile", methods=["PUT"])
@jwt_required()
def update_profile():
    user = User.query.get(get_jwt_identity())
    data = request.get_json()
    
    if "name" in data: user.name = data["name"]
    if "timezone" in data: user.timezone = data["timezone"]
    if "preferences" in data: user.preferences = data["preferences"]
    
    db.session.commit()
    return jsonify(serialize_user(user)), 200


    