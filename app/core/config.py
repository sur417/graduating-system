import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
SECRET_KEY = os.getenv("SECRET_KEY", "CHANGE_ME")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "120"))
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")

# Allowed file extensions for student submissions
ALLOWED_UPLOAD_EXTENSIONS = (".pdf",)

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
# Google shows app passwords as "xxxx xxxx xxxx xxxx" — spaces are OK in .env; we remove them for login.
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "").strip().replace(" ", "")
SMTP_FROM = os.getenv("SMTP_FROM", SMTP_USER or "").strip()
# Seconds — avoids hanging forever if the network blocks SMTP
SMTP_TIMEOUT = int(os.getenv("SMTP_TIMEOUT", "30"))
# Use implicit TLS (e.g. Gmail port 465) if STARTTLS on 587 is blocked on your network
SMTP_USE_SSL = os.getenv("SMTP_USE_SSL", "").strip().lower() in ("1", "true", "yes")
OTP_EXPIRE_MINUTES = int(os.getenv("OTP_EXPIRE_MINUTES", "30"))
LOGIN_FAIL_LOCK_MINUTES = int(os.getenv("LOGIN_FAIL_LOCK_MINUTES", "15"))
LOGIN_FAIL_MAX_ATTEMPTS = int(os.getenv("LOGIN_FAIL_MAX_ATTEMPTS", "5"))
OTP_RESEND_COOLDOWN_SECONDS = int(os.getenv("OTP_RESEND_COOLDOWN_SECONDS", "60"))

# Email: if two reviews exist but no defense grade, remind student after this many hours (once).
DEFENSE_REMINDER_AFTER_HOURS = int(os.getenv("DEFENSE_REMINDER_AFTER_HOURS", "24"))
# Background job interval (seconds) to check pending defense reminders.
DEFENSE_REMINDER_JOB_INTERVAL_SEC = int(os.getenv("DEFENSE_REMINDER_JOB_INTERVAL_SEC", "3600"))

# Committee tokosavorum: max members per milestone; minimum average score to pass each milestone.
TOKOSAVORUM_MAX_COMMITTEE_GRADES = int(os.getenv("TOKOSAVORUM_MAX_COMMITTEE_GRADES", "5"))
TOKOSAVORUM_MIN_GRADES_TO_FINALIZE = int(os.getenv("TOKOSAVORUM_MIN_GRADES_TO_FINALIZE", "3"))
TOKOSAVORUM_PASS_MIN_M1 = float(os.getenv("TOKOSAVORUM_PASS_MIN_M1", "24"))
TOKOSAVORUM_PASS_MIN_M2 = float(os.getenv("TOKOSAVORUM_PASS_MIN_M2", "58"))
TOKOSAVORUM_PASS_MIN_M3 = float(os.getenv("TOKOSAVORUM_PASS_MIN_M3", "70"))

# Final-score breakdown per work_kind (sums to 100):
#   final = tokosavorum_part (scaled avg of committee milestones) + defense_part (avg of defense scores).
# Graduation: 3 milestones + defense (capped 0..70). Course: 2 milestones + defense (capped 0..80).
FINAL_TOKOSAVORUM_PART_MAX_GRADUATION = int(os.getenv("FINAL_TOKOSAVORUM_PART_MAX_GRADUATION", "30"))
FINAL_DEFENSE_MAX_GRADUATION = int(os.getenv("FINAL_DEFENSE_MAX_GRADUATION", "70"))
FINAL_TOKOSAVORUM_PART_MAX_COURSE = int(os.getenv("FINAL_TOKOSAVORUM_PART_MAX_COURSE", "20"))
FINAL_DEFENSE_MAX_COURSE = int(os.getenv("FINAL_DEFENSE_MAX_COURSE", "80"))

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set in .env")
