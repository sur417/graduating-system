import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
SECRET_KEY = os.getenv("SECRET_KEY", "CHANGE_ME")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "120"))
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")

# Allowed file extensions for student submissions (documents)
ALLOWED_UPLOAD_EXTENSIONS = (".pdf", ".doc", ".docx", ".odt", ".txt", ".rtf")

# Comma-separated list of allowed frontend URLs (http and/or https). Domain: grading_system.am
CORS_ORIGINS = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,https://grading_system.am,http://grading_system.am"
).split(",")

# Optional: create first admin on startup if no admin exists (set in .env)
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "").strip()
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "").strip()

# reCAPTCHA secret key for siteverify (backend verification)
RECAPTCHA_SECRET_KEY = os.getenv("RECAPTCHA_SECRET_KEY", "").strip()
# Allow login without CAPTCHA when token is empty (for local dev when widget does not load). Set to 1 or true.
ALLOW_EMPTY_CAPTCHA = os.getenv("ALLOW_EMPTY_CAPTCHA", "").strip().lower() in ("1", "true", "yes")

# 2FA email OTP (Gmail SMTP)
SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip()
SMTP_FROM = os.getenv("SMTP_FROM", SMTP_USER or "").strip()
OTP_EXPIRE_MINUTES = int(os.getenv("OTP_EXPIRE_MINUTES", "30"))
LOGIN_FAIL_LOCK_MINUTES = int(os.getenv("LOGIN_FAIL_LOCK_MINUTES", "15"))
LOGIN_FAIL_MAX_ATTEMPTS = int(os.getenv("LOGIN_FAIL_MAX_ATTEMPTS", "5"))
OTP_RESEND_COOLDOWN_SECONDS = int(os.getenv("OTP_RESEND_COOLDOWN_SECONDS", "60"))

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set in .env")
