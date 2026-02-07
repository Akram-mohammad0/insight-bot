import time
from datetime import datetime
from sqlalchemy.exc import IntegrityError

from models.meeting import Meeting
from models.transcript import Transcript
from models.insight import Insight
from models.analytics import Analytics
from extensions import db
from services.ai_service import generate_insights_from_transcripts
from services.insight_engine import (
    process_transcript_live,
    finalize_insights,
    get_live_state
)
from utils.serializers import serialize_meeting, serialize_insight
from flask import request

# =========================
# DASHBOARD
# =========================

def get_dashboard_data(moderator_id):
    meetings = (
        Meeting.query
        .filter(Meeting.moderator_id == moderator_id)
        .order_by(Meeting.created_at.desc())
        .all()
    )

    return {
        "activeMeeting": next(
            (serialize_meeting(m) for m in meetings if m.status == "live"),
            None
        ),
        "upcomingMeetings": [
            serialize_meeting(m)
            for m in meetings
            if m.status == "upcoming"
        ],
        "pastMeetings": [
            serialize_meeting(m)
            for m in meetings
            if m.status == "ended"
        ],
        "meetingCount": len(meetings),
    }


# =========================
# MEETING LIFECYCLE
# =========================

def create_meeting(
    moderator_id,
    title,
    agenda=None,
    scheduled_at=None,
    platform="Internal",
    settings=None
):
    import random
    import string

    access_code = ''.join(
        random.choices(string.ascii_uppercase + string.digits, k=6)
    )

    meeting = Meeting(
        title=title.strip(),
        agenda=agenda.strip() if agenda and agenda.strip() else None,
        scheduled_at=scheduled_at,
        moderator_id=moderator_id,
        status="upcoming" if scheduled_at else "live",
        started_at=None,
        platform=platform,
        access_code=access_code,
        settings=settings or {"anonymity": False, "auto_transcribe": True},
        insights_status="pending",   # ✅ ENSURE DEFAULT
    )

    db.session.add(meeting)
    db.session.commit()
    return meeting


def start_meeting(meeting):
    if meeting.status != "upcoming":
        raise ValueError("Only upcoming meetings can be started")

    meeting.status = "live"
    meeting.started_at = datetime.utcnow()
    db.session.commit()
    return meeting


def end_meeting_and_generate_insights(meeting):
    """
    ENDS meeting and triggers background insight generation.
    """

    if meeting.status != "live":
        return

    meeting.status = "ended"
    meeting.ended_at = datetime.utcnow()

    if meeting.started_at:
        delta = meeting.ended_at - meeting.started_at
        meeting.duration = int(delta.total_seconds())

    # 🔥 CRITICAL: mark processing BEFORE background job
    meeting.insights_status = "processing"
    db.session.commit()

    # =========================
    # SAVE ANALYTICS (LIVE SNAPSHOT)
    # =========================

    live_state = get_live_state(meeting.id)
    if live_state:
        from collections import Counter

        total_samples = len(live_state["sentiment_samples"])
        sentiment_counts = Counter(live_state["sentiment_samples"])
        sentiment_breakdown = (
            {s: round(c / total_samples * 100, 1) for s, c in sentiment_counts.items()}
            if total_samples > 0 else {}
        )

        total_words = sum(live_state["speaker_time"].values())
        participation = (
            {s: round(c / total_words * 100, 1) for s, c in live_state["speaker_time"].items()}
            if total_words > 0 else {}
        )

        analytics = Analytics(
            meeting_id=meeting.id,
            total_speakers=len(live_state["speaker_time"]),
            sentiment_breakdown=sentiment_breakdown,
            engagement_metrics={
                "participation": participation,
                "word_count": total_words,
            },
            word_count=total_words,
        )
        db.session.add(analytics)
        db.session.commit()

    # =========================
    # BACKGROUND AI JOB
    # =========================

    import threading
    from flask import current_app

    app = current_app._get_current_object()
    meeting_id = meeting.id

    def run_ai_job(app_instance, m_id):
        with app_instance.app_context():
            _generate_insights_task(m_id)

    thread = threading.Thread(
        target=run_ai_job,
        args=(app, meeting_id),
    )
    thread.daemon = True
    thread.start()


# =========================
# BACKGROUND AI TASK
# =========================

def _generate_insights_task(meeting_id):
    """
    FINAL AI INSIGHT PIPELINE
    """

    try:
        # ⏳ Allow final transcript flush
        time.sleep(1.5)

        # Prevent duplicates & Repair status
        if Insight.query.filter_by(meeting_id=meeting_id).first():
            meeting = Meeting.query.get(meeting_id)
            if meeting and meeting.insights_status != "ready":
                meeting.insights_status = "ready"
                db.session.commit()
                
                from extensions import socketio
                from models.meeting_attendee import MeetingAttendee
                
                payload = {"meetingId": str(meeting_id), "status": "ready"}
                socketio.emit("insights_ready", payload, room=f"user_{meeting.moderator_id}")
                
                attendees = MeetingAttendee.query.filter_by(meeting_id=meeting_id).all()
                for a in attendees:
                    if str(a.user_id) != str(meeting.moderator_id):
                        socketio.emit("insights_ready", payload, room=f"user_{a.user_id}")
            finalize_insights(meeting_id)
            return

        transcripts = (
            Transcript.query
            .filter_by(meeting_id=meeting_id)
            .order_by(Transcript.timestamp.asc())
            .all()
        )

        if not transcripts:
            meeting = Meeting.query.get(meeting_id)
            meeting.insights_status = "failed"
            db.session.commit()
            finalize_insights(meeting_id)
            return

        ai_data = generate_insights_from_transcripts(transcripts)
        if not ai_data:
            meeting = Meeting.query.get(meeting_id)
            meeting.insights_status = "failed"
            db.session.commit()
            finalize_insights(meeting_id)
            return

        insights = []

        if ai_data.get("summary"):
            insights.append(
                Insight(meeting_id=meeting_id, type="summary", content=ai_data["summary"])
            )

        for item in ai_data.get("action_items", []):
            insights.append(
                Insight(meeting_id=meeting_id, type="action_item", content=item)
            )

        for item in ai_data.get("decisions", []):
            insights.append(
                Insight(meeting_id=meeting_id, type="decision", content=item)
            )

        for item in ai_data.get("risks", []):
            insights.append(
                Insight(meeting_id=meeting_id, type="risk", content=item)
            )

        db.session.bulk_save_objects(insights)
        db.session.commit()

        # ✅ MARK READY
        meeting = Meeting.query.get(meeting_id)
        meeting.status = "ended"
        meeting.insights_status = "ready"
        if not meeting.ended_at:
            meeting.ended_at = datetime.utcnow()
        db.session.commit()

        # ✅ NOTIFY MODERATOR & ATTENDEES REAL-TIME
        from extensions import socketio
        from models.meeting_attendee import MeetingAttendee
        
        payload = {"meetingId": str(meeting_id), "status": "ready"}
        
        # Notify Moderator
        socketio.emit("insights_ready", payload, room=f"user_{meeting.moderator_id}")
        
        # Notify Attendees
        attendees = MeetingAttendee.query.filter_by(meeting_id=meeting_id).all()
        for a in attendees:
            if str(a.user_id) != str(meeting.moderator_id):
                socketio.emit("insights_ready", payload, room=f"user_{a.user_id}")

    except Exception as e:
        meeting = Meeting.query.get(meeting_id)
        meeting.insights_status = "failed"
        db.session.commit()
        db.session.rollback()
        print(f"❌ Insight generation failed for {meeting_id}: {e}")

    finally:
        finalize_insights(meeting_id)


# =========================
# TRANSCRIPTS (REAL-TIME)
# =========================

def add_transcript(meeting_id, speaker, text):
    transcript = Transcript(
        meeting_id=meeting_id,
        speaker=speaker,
        text=text,
    )
    db.session.add(transcript)
    db.session.commit()

    try:
        process_transcript_live(
            meeting_id=meeting_id,
            speaker=speaker,
            text=text,
        )
    except Exception:
        pass

    return transcript


# =========================
# INSIGHTS (READ ONLY)
# =========================

def get_insights(meeting_id):
    insights = (
        Insight.query
        .filter_by(meeting_id=meeting_id)
        .order_by(Insight.created_at.asc())
        .all()
    )
    return [serialize_insight(i) for i in insights]


def list_meetings(moderator_id):
    """
    Supports:
    /meetings?status=ended&insights=ready
    """

    status = request.args.get("status")
    insights = request.args.get("insights")

    query = Meeting.query.filter(
        Meeting.moderator_id == moderator_id
    )

    if status:
        query = query.filter(Meeting.status == status)

    if insights:
        query = query.filter(Meeting.insights_status == insights)

    meetings = (
        query
        .order_by(Meeting.ended_at.desc().nullslast())
        .all()
    )

    return [serialize_meeting(m) for m in meetings]