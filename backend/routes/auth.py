from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import (
    create_access_token,
    jwt_required,
    get_jwt_identity,
    get_jwt,
)

from extensions import db
from models import User, PasswordResetToken
from utils.security import hash_password, verify_password
from utils.serializers import serialize_user

import secrets
import hashlib
from datetime import datetime, timedelta
from uuid import UUID

from utils.email import send_reset_email, send_contact_email

auth_bp = Blueprint("auth", __name__)

# =========================================================
# REGISTER (MODERATOR ONLY)
# =========================================================
@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password")
    role = (data.get("role") or "moderator").strip().lower()

    if not name or not email or not password:
        return jsonify({"error": "All fields are required"}), 400

    if role not in ["moderator", "participant"]:
        role = "moderator"

    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already registered"}), 409

    user = User(
        name=name,
        email=email,
        password_hash=hash_password(password),
        role=role,
    )

    db.session.add(user)
    db.session.commit()

    return jsonify({
        "message": f"{role.capitalize()} account created",
        "user": serialize_user(user),
    }), 201


# =========================================================
# LOGIN — HEADER-BASED JWT (FINAL)
# =========================================================
@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    email = (data.get("email") or "").strip().lower()
    password = data.get("password")

    if not email or not password:
        return jsonify({"error": "Email and password required"}), 400

    user = User.query.filter_by(email=email).first()

    if not user or not verify_password(password, user.password_hash):
        return jsonify({"error": "Invalid credentials"}), 401

    # ✅ Allow both roles, navigation handled on frontend
    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "name": user.name},
        expires_delta=timedelta(days=1),
    )

    return jsonify({
        "access_token": access_token,
        "user": serialize_user(user),
    }), 200


# =========================================================
# AUTH STATE CHECK
# =========================================================
@auth_bp.route("/me", methods=["GET"])
@jwt_required()
def me():
    identity = get_jwt_identity()

    try:
        user_id = UUID(identity)
    except Exception:
        return jsonify({"error": "Invalid token"}), 401

    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404

    return jsonify({
        "user": serialize_user(user)
    }), 200


# =========================================================
# LOGOUT (HEADER-BASED → CLIENT SIDE)
# =========================================================
@auth_bp.route("/logout", methods=["POST"])
@jwt_required(optional=True)
def logout():
    # Header-based JWT logout is handled client-side
    return jsonify({"message": "Logged out"}), 200


# =========================================================
# FORGOT PASSWORD
# =========================================================
@auth_bp.route("/forgot-password", methods=["POST"])
def forgot_password():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()

    response = {
        "message": "If the email exists, a reset link has been sent."
    }

    if not email:
        return jsonify(response), 200

    user = User.query.filter_by(email=email).first()
    print(f"👤 Forgot Password Lookup: Email='{email}', Found={bool(user)}")

    if user:
        try:
            raw_token = secrets.token_urlsafe(32)
            token_hash = hashlib.sha256(raw_token.encode()).hexdigest()

            reset_token = PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash,
                expires_at=datetime.utcnow() + timedelta(minutes=30),
                used=False,
            )

            db.session.add(reset_token)
            db.session.commit()

            frontend_url = current_app.config.get("FRONTEND_URL", "http://localhost:5173")
            reset_link = f"{frontend_url}/reset-password?token={raw_token}"

            if send_reset_email:
                send_reset_email(user.email, reset_link)
            else:
                print("🔑 RESET LINK:", reset_link)

        except Exception as e:
            db.session.rollback()
            print("❌ Forgot-password error:", e)

    return jsonify(response), 200


# =========================================================
# RESET PASSWORD
# =========================================================
@auth_bp.route("/reset-password", methods=["POST"])
def reset_password():
    data = request.get_json(silent=True) or {}

    token = data.get("token")
    new_password = data.get("newPassword")

    if not token or not new_password:
        return jsonify({"error": "Invalid request"}), 400

    if len(new_password) < 8:
        return jsonify({"error": "Password must be at least 8 characters"}), 400

    token_hash = hashlib.sha256(token.encode()).hexdigest()

    reset_token = PasswordResetToken.query.filter_by(
        token_hash=token_hash,
        used=False,
    ).first()

    if not reset_token or reset_token.expires_at < datetime.utcnow():
        return jsonify({"error": "Token invalid or expired"}), 400

    user = User.query.get(reset_token.user_id)

    user.password_hash = hash_password(new_password)
    reset_token.used = True

    db.session.commit()

    return jsonify({"message": "Password reset successful"}), 200


# =========================================================
# CONTACT FORM
# =========================================================
@auth_bp.route("/contact", methods=["POST"])
def contact():
    data = request.get_json(silent=True) or {}
    
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    message = (data.get("message") or "").strip()

    if not name or not email or not message:
        return jsonify({"error": "All fields are required"}), 400

    # Basic email validation
    if "@" not in email:
        return jsonify({"error": "Invalid email address"}), 400

    try:
        from utils.email import send_contact_email
        send_contact_email(name, email, message)
        return jsonify({"message": "Message sent successfully! We will get back to you soon."}), 200
    except Exception as e:
        print(f"❌ Contact Route Error: {e}")
        return jsonify({"error": "Failed to send message. Please try again later."}), 500