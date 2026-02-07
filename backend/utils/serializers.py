def serialize_user(user):
    if not user:
        return None

    return {
        "id": str(user.id),
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "createdAt": user.created_at.isoformat(),
    }


def serialize_meeting(m):
    """
    SINGLE SOURCE OF TRUTH for meetings
    Used by:
    - Meeting History
    - AI Insights
    - Export Center
    """

    if not m:
        return None

    return {
        "id": str(m.id),
        "title": m.title,
        "status": m.status,                # live | upcoming | ended
        "insightsStatus": m.insights_status,  # pending | processing | ready | failed
        "insights_status": m.insights_status, # snake_case for frontend
        "hasInsights": m.insights_status == "ready",
        "insightsReady": m.insights_status == "ready",
        "startedAt": m.started_at.isoformat() if m.started_at else None,
        "endedAt": m.ended_at.isoformat() if m.ended_at else None,
        "createdAt": m.created_at.isoformat() if m.created_at else None,
        "created_at": m.created_at.isoformat() if m.created_at else None, # snake_case for frontend
        "duration": m.duration,
        "platform": m.platform,
    }


def serialize_transcript(t):
    if not t:
        return None

    return {
        "id": str(t.id),
        "speaker": t.speaker,
        "text": t.text,
        "timestamp": t.timestamp.isoformat(),
        "sentiment": t.sentiment,
        "confidence": t.confidence_score,
    }


def serialize_insight(i):
    if not i:
        return None

    return {
        "id": str(i.id),
        "type": i.type,          # summary | action_item | decision | risk
        "content": i.content,
        "createdAt": i.created_at.isoformat(),
    }
