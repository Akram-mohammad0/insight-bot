import time
from uuid import UUID
from flask import request, session
from flask_socketio import emit, join_room, leave_room, disconnect, rooms
from flask_jwt_extended import decode_token

from extensions import socketio, db
from models import Meeting, Transcript, MeetingAttendee, User
from services.insight_engine import process_transcript_live, finalize_insights

# 🔥 Whisper streaming
from services.whisper_stream import push_audio_chunk, maybe_transcribe, clear_meeting
from services.meeting_service import end_meeting_and_generate_insights
from services.ai_service import detect_sentiment


# ============================================================
# STATE
# ============================================================
_PINNED_MESSAGES = {} # meeting_id -> message object

def get_user_from_token(auth):
    if not auth or "token" not in auth:
        return None

    try:
        decoded = decode_token(auth["token"])
        return {
            "user_id": decoded["sub"],
            "role": decoded.get("role"),
            "name": decoded.get("name") or "Anonymous",
        }
    except Exception:
        return None


# ============================================================
# CONNECT
# ============================================================

@socketio.on("connect")
def on_connect(auth):
    user = get_user_from_token(auth)
    if not user:
        disconnect()
        return False

    request.environ["user"] = user

    # 🔥 REQUIRED: private room for admit / reject
    join_room(f"user_{user['user_id']}")

    emit("connected", {"status": "ok"})


# ============================================================
# JOIN MEETING (LINK BASED)
# ============================================================

@socketio.on("join_meeting")
def join_meeting_handler(data):
    meeting_id = data.get("meetingId")
    if not meeting_id:
        return

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        emit("error", {"message": "Invalid meeting ID"})
        return

    meeting = Meeting.query.filter_by(
        id=meeting_uuid,
        status="live"
    ).first()

    if not meeting:
        emit("error", {"message": "Meeting not live"})
        return

    user = request.environ.get("user")
    if not user:
        return

    room = str(meeting_uuid)
    is_moderator = str(meeting.moderator_id) == str(user["user_id"])

    # 🔥 Moderator must always be in room
    if is_moderator:
        join_room(room)

    # Waiting room check
    settings = meeting.settings or {}
    waiting_room_enabled = bool(settings.get("waitingRoom"))
    lock_meeting_enabled = bool(settings.get("lockMeeting"))
    
    # Check if already an attendee
    is_attendee = MeetingAttendee.query.filter_by(meeting_id=meeting.id, user_id=user["user_id"]).first() is not None

    print(f"DEBUG: Join attempt to {meeting_id} by {user['name']} ({user['role']}). WR Enabled: {waiting_room_enabled}, Locked: {lock_meeting_enabled}, Is Mod: {is_moderator}, Is Attendee: {is_attendee}")

    if not is_moderator:
        if lock_meeting_enabled and not is_attendee:
            emit("error", {"message": "Meeting not found"})
            return

        if waiting_room_enabled and not is_attendee:
            print(f"DEBUG: Enforcing waiting room for {user['name']}")
            
            # 🔥 THE MODERATOR is in the meeting room (str(meeting_uuid))
            # We MUST emit the request to that room so the moderator sees the toast
            emit(
                "participant_request",
                {
                    "userId": str(user["user_id"]),
                    "name": user["name"],
                    "meetingId": meeting_id,
                },
                room=room,
            )
            
            # Inform the participant they are waiting
            emit(
                "waiting_for_admission",
                {"message": "Waiting for moderator approval"},
            )
            return

    # =========================
    # NORMAL JOIN
    # =========================

    join_room(room)
    session["current_meeting"] = room
    print(f"DEBUG: {user['name']} joined room {room}")

    # 🔥 FETCH PARTICIPANTS (Must include Moderator + Attendees)
    participants = []
    
    # 1. Add Moderator
    mod_user = User.query.get(meeting.moderator_id)
    if mod_user:
        participants.append({
            "id": str(mod_user.id),
            "name": mod_user.name,
            "role": mod_user.role,
            "isModerator": True
        })

    # 2. Add Other Attendees
    attendees = MeetingAttendee.query.filter(
        MeetingAttendee.meeting_id == meeting_uuid,
        MeetingAttendee.user_id != meeting.moderator_id # Avoid double adding mod
    ).all()

    for a in attendees:
        u = User.query.get(a.user_id)
        if u:
            participants.append({
                "id": str(u.id),
                "name": u.name,
                "role": u.role,
                "isModerator": u.role == "moderator"
            })

    # Notify others
    emit(
        "participant_joined",
        {
            "meetingId": room,
            "userId": str(user["user_id"]),
            "name": user["name"],
            "role": user["role"],
        },
        room=room,
        include_self=False,
    )

    # 3. Add Transcripts
    transcripts = Transcript.query.filter_by(meeting_id=meeting_uuid).order_by(Transcript.timestamp.asc()).all()
    transcript_list = [
        {"speaker": t.speaker, "text": t.text, "ts": int(t.timestamp.timestamp() * 1000), "sentiment": t.sentiment}
        for t in transcripts
    ]

    # Send state to the one who just joined
    emit(
        "joined_successfully",
        {
            "name": user["name"],
            "participants": participants,
            "transcripts": transcript_list,
            "pinnedMessage": _PINNED_MESSAGES.get(room),
        },
    )


# ============================================================
# WAITING ROOM ACTIONS
# ============================================================

@socketio.on("admit_participant")
def admit_participant(data):
    meeting_id = data.get("meetingId")
    user_id = data.get("userId")

    if not meeting_id or not user_id:
        return

    user = request.environ.get("user")
    meeting = Meeting.query.get(UUID(meeting_id))

    if not meeting or str(meeting.moderator_id) != str(user["user_id"]):
        return

    # 🔥 CRITICAL: Actually add the attendee to DB now that they are admitted
    try:
        pid = UUID(user_id)
    except:
        return

    existing = MeetingAttendee.query.filter_by(meeting_id=meeting.id, user_id=pid).first()
    if not existing:
        db.session.add(MeetingAttendee(meeting_id=meeting.id, user_id=pid))
        db.session.commit()

    emit(
        "participant_admitted",
        {"meetingId": meeting_id},
        room=f"user_{user_id}",
    )


@socketio.on("reject_participant")
def reject_participant(data):
    meeting_id = data.get("meetingId")
    user_id = data.get("userId")

    if not meeting_id or not user_id:
        return

    user = request.environ.get("user")
    meeting = Meeting.query.get(UUID(meeting_id))

    if not meeting or str(meeting.moderator_id) != str(user["user_id"]):
        return

    emit(
        "participant_rejected",
        {"meetingId": meeting_id},
        room=f"user_{user_id}",
    )


# ============================================================
# 🎙️ AUDIO STREAM — WHISPER
# ============================================================

@socketio.on("audio_chunk")
def audio_chunk_handler(data):
    meeting_id = data.get("meetingId")
    audio = data.get("audio")

    if not meeting_id or not audio:
        return

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return

    # Check if meeting exists and is live (quick check)
    meeting = Meeting.query.get(meeting_uuid)
    if not meeting or meeting.status != "live":
        return

    room = str(meeting_uuid)

    # Audio is now received as bytes/binary from frontend
    audio_bytes = audio
    if not isinstance(audio_bytes, bytes):
        # Fallback if somehow it's still a list (though frontend is now sending binary)
        try:
            audio_bytes = b"".join(
                int(x).to_bytes(2, "little", signed=True)
                for x in audio
            )
        except Exception:
            return

    user = request.environ.get("user") or {}
    speaker = user.get("name", "Anonymous")
    buffer_key = f"{room}:{speaker}"

    # 1. Quickly push to buffer (Non-blocking)
    push_audio_chunk(buffer_key, audio_bytes)

    # 2. Rate-limit background task spawning (0.5s)
    # This prevents spawning hundreds of tasks per second
    if not hasattr(audio_chunk_handler, "_last_task"):
        audio_chunk_handler._last_task = {}
    
    last_time = audio_chunk_handler._last_task.get(buffer_key, 0)
    if time.time() - last_time < 0.5:
        return
    audio_chunk_handler._last_task[buffer_key] = time.time()

    # 3. Offload Transcription to Background Task
    def run_transcription_task(app_instance, m_uuid, s_name, b_key, r_id):
        with app_instance.app_context():
            try:
                text = maybe_transcribe(b_key)
                if not text:
                    return

                # Detect Sentiment
                sentiment = detect_sentiment(text)

                # Save to DB
                db_transcript = Transcript(
                    meeting_id=m_uuid,
                    speaker=s_name,
                    text=text,
                    sentiment=sentiment,
                    language="en"
                )
                db.session.add(db_transcript)
                db.session.commit()

                # Live Analysis (Keywords/Dominance)
                process_transcript_live(
                    meeting_id=m_uuid,
                    speaker=s_name,
                    text=text,
                )

                # Broadcast to UI
                socketio.emit(
                    "caption",
                    {
                        "speaker": s_name, 
                        "text": text, 
                        "sentiment": sentiment, 
                        "source": "whisper", 
                        "is_final": True,
                        "ts": int(time.time() * 1000)
                    },
                    room=r_id
                )
            except Exception as e:
                print(f"❌ Background Transcription Error: {e}")

    # Use current_app for context
    from flask import current_app
    socketio.start_background_task(
        run_transcription_task, 
        current_app._get_current_object(), 
        meeting_uuid, 
        speaker, 
        buffer_key, 
        room
    )
    

@socketio.on("transcript_text")
def transcript_text_handler(data):
    import time
    meeting_id = data.get("meetingId")
    text = data.get("text")
    is_final = data.get("isFinal", False)

    if not meeting_id or not text:
        return

    user = request.environ.get("user") or {}
    speaker = user.get("name", "Anonymous")

    # Broadcast to UI immediately for real-time feel
    socketio.emit(
        "caption",
        {
            "speaker": speaker, 
            "text": text, 
            "sentiment": "neutral", 
            "ts": int(time.time() * 1000),
            "source": "browser",
            "is_final": is_final
        },
        room=str(meeting_id)
    )

    # If it's final, save to DB and trigger analysis
    if is_final:
        try:
            meeting_uuid = UUID(meeting_id)
            # Detect Sentiment
            sentiment = detect_sentiment(text)
            
            db_transcript = Transcript(
                meeting_id=meeting_uuid,
                speaker=speaker,
                text=text,
                sentiment=sentiment,
                language="en"
            )
            db.session.add(db_transcript)
            db.session.commit()

            # Live Analysis
            process_transcript_live(
                meeting_id=meeting_uuid,
                speaker=speaker,
                text=text,
            )
        except Exception as e:
            print(f"❌ Error saving transcript_text: {e}")


@socketio.on("screen_share_signal")
def screen_share_signal_handler(data):
    # Relay RTC signaling data to others in the meeting
    meeting_id = data.get("meetingId")
    if not meeting_id:
        return
    
    # Broadcast signal to everyone else in the room
    emit("screen_share_signal", data, room=str(meeting_id), include_self=False)


@socketio.on("update_meeting")
def update_meeting_handler(data):
    meeting_id = data.get("meetingId")
    if not meeting_id:
        return
    
    meeting = Meeting.query.get(UUID(meeting_id))
    if not meeting:
        return

    # Broadcast title or settings to everyone in the room
    payload = {}
    if "title" in data:
        meeting.title = data["title"]
        payload["title"] = data["title"]
    if "settings" in data:
        meeting.settings = data["settings"]
        payload["settings"] = data["settings"]
    db.session.commit()
    
    if payload:
        emit("meeting_state", payload, room=str(meeting_id), include_self=False)


# ============================================================
# CHAT / REACTIONS / HAND RAISE
# ============================================================

@socketio.on("chat_message")
def chat_handler(data):
    emit(
        "chat_message",
        {
            "sender": (request.environ.get("user") or {}).get("name", "Anonymous"),
            "message": data.get("message"),
        },
        room=str(data.get("meetingId")),
        include_self=False,
    )


@socketio.on("pin_chat_message")
def pin_chat_handler(data):
    meeting_id = data.get("meetingId")
    message = data.get("message") # Expect {sender: str, message: str, ts: int}
    
    if not meeting_id or not message:
        return
        
    user = request.environ.get("user")
    if not user or user.get("role") != "moderator":
        return
        
    _PINNED_MESSAGES[str(meeting_id)] = message
    emit("pinned_message_updated", message, room=str(meeting_id))


@socketio.on("unpin_chat_message")
def unpin_chat_handler(data):
    meeting_id = data.get("meetingId")
    if not meeting_id:
        return
        
    user = request.environ.get("user")
    if not user or user.get("role") != "moderator":
        return
        
    _PINNED_MESSAGES.pop(str(meeting_id), None)
    emit("pinned_message_updated", None, room=str(meeting_id))


@socketio.on("reaction")
def reaction_handler(data):
    emit(
        "reaction",
        {"reaction": data.get("reaction")},
        room=str(data.get("meetingId")),
        include_self=False,
    )


@socketio.on("hand_raise")
def hand_raise_handler(data):
    user = request.environ.get("user") or {}
    emit(
        "hand_raise",
        {
            "userId": str(user.get("user_id")),
            "name": user.get("name", "Anonymous"),
            "isRaised": bool(data.get("isRaised"))
        },
        room=str(data.get("meetingId")),
        include_self=True,
    )


# ============================================================
# DISCONNECT / LEAVE
# ============================================================

@socketio.on("leave_meeting")
def leave_meeting_handler(data):
    user = request.environ.get("user")
    m_id = data.get("meetingId")
    if not user or not m_id:
        return

    try:
        m_uuid = UUID(str(m_id))
        u_id = UUID(str(user["user_id"]))
        
        if user.get("role") != "moderator":
            print(f"DEBUG: Participant {user['name']} left meeting {m_id}")
    except Exception as e:
        print(f"DEBUG: Cleanup on leave failed: {e}")

    leave_room(str(m_id))
    session.pop("current_meeting", None)

    emit(
        "participant_left",
        {"userId": str(user["user_id"])},
        room=str(m_id),
        include_self=False
    )
    print(f"DEBUG: {user['name']} gracefully left meeting {m_id}")


@socketio.on("disconnect")
def on_disconnect():
    user = request.environ.get("user")
    if not user:
        return

    m_id = session.get("current_meeting")
    if m_id:
        try:
            m_uuid = UUID(str(m_id))
            u_id = UUID(str(user["user_id"]))
            
            if user.get("role") != "moderator":
                print(f"DEBUG: Participant {user['name']} disconnected from {m_id}")
        except:
            pass

        emit(
            "participant_left",
            {"userId": str(user["user_id"])},
            room=str(m_id),
            include_self=False
        )
        print(f"DEBUG: {user['name']} disconnected from room {m_id}")


# ============================================================
# MEETING END / CLEANUP
# ============================================================

@socketio.on("meeting_ended")
def meeting_ended_handler(data):
    meeting_id = data.get("meetingId")
    if not meeting_id:
        return

    try:
        meeting_uuid = UUID(meeting_id)
    except Exception:
        return

    meeting = Meeting.query.get(meeting_uuid)
    if meeting:
        try:
            # This handles: Status=ended, StartedAt calc, Analytics save, AND final AI insight generation
            end_meeting_and_generate_insights(meeting)
            db.session.commit()
            
            # 🔥 Broadcast to everyone in the room that meeting is over
            socketio.emit("meeting_ended", {"meetingId": meeting_id}, room=str(meeting_id))
            
        except Exception as e:
            print(f"❌ Socket Meeting End failed: {e}")
            db.session.rollback()

    # Memory cleanup
    finalize_insights(meeting_uuid)
    clear_meeting(str(meeting_uuid))
