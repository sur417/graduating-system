import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
SECRET_KEY = os.getenv("SECRET_KEY", "CHANGE_ME")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "120"))
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")

# Comma-separated list of allowed frontend URLs (http and/or https). Domain: grading_system.am
CORS_ORIGINS = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,https://grading_system.am,http://grading_system.am"
).split(",")

# Optional: create first admin on startup if no admin exists (set in .env)
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "").strip()
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "").strip()

if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set in .env")
