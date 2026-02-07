import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    # =========================
    # CORE
    # =========================
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-jwt-secret-123")

    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", "postgresql://postgres:arpgsql563@localhost:5432/meetings_db")
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # =========================
    # JWT — FINAL (HEADER BASED)
    # =========================
    JWT_TOKEN_LOCATION = ["headers"]
    JWT_HEADER_NAME = "Authorization"
    JWT_HEADER_TYPE = "Bearer"

    # =========================
    # CORS
    # =========================
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
    CORS_SUPPORTS_CREDENTIALS = False
