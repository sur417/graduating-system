# =============================================================================
# main.py — FastAPI հիմնական ծրագիր, CORS, middleware, router-ների միացում
# =============================================================================

import asyncio
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware

# DB և config
from app.database import (
    Base,
    engine,
    SessionLocal,
    ensure_submissions_subject_id,
    ensure_faculty_department_columns,
    ensure_user_registration_extras,
    ensure_student_groups_and_user_group_id,
    ensure_subject_group_id,
    ensure_grade_edited_at,
    ensure_grades_multi_per_submission,
    ensure_submission_defense_reminder_column,
    ensure_grade_milestone_and_tokosavorum_columns,
    ensure_work_kind_schedules_and_subject_work_kind,
    ensure_committee_is_chair_column,
    ensure_user_submit_reminder_deadline_columns,
    ensure_chat_tables,
)
from app.core.config import (
    CORS_ORIGINS,
    UPLOAD_DIR,
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
    SMTP_USER,
    SMTP_PASSWORD,
    DEFENSE_REMINDER_JOB_INTERVAL_SEC,
)
from app.models import User
from app.core.security import hash_password

# Router-ներ (auth, student, lecturer, admin, committee)
from app.routers.auth import router as auth_router
from app.routers.student import router as student_router
from app.routers.lecturer import router as lecturer_router
from app.routers.admin import router as admin_router
from app.routers.committee import router as committee_router
from app.routers.chat import router as chat_router

# Ստեղծել DB աղյուսակները (create_all), ապա migration-ներ՝ subject_id, faculty_id, department_id
Base.metadata.create_all(bind=engine)
ensure_submissions_subject_id()
ensure_faculty_department_columns()
ensure_user_registration_extras()
ensure_student_groups_and_user_group_id()
ensure_subject_group_id()
ensure_grade_edited_at()
ensure_grades_multi_per_submission()
ensure_submission_defense_reminder_column()
ensure_grade_milestone_and_tokosavorum_columns()
ensure_work_kind_schedules_and_subject_work_kind()
ensure_committee_is_chair_column()
ensure_user_submit_reminder_deadline_columns()
ensure_chat_tables()


@asynccontextmanager
async def _app_lifespan(app: FastAPI):
    """Background: remind students if defense grade is still missing 24h after two reviews."""

    async def _loop():
        await asyncio.sleep(120)
        while True:
            try:
                from app.jobs.defense_reminder import run_defense_reminder_tick

                run_defense_reminder_tick()
            except Exception:
                logging.getLogger(__name__).exception("defense reminder tick failed")
            try:
                from app.jobs.pre_deadline_submit_reminder import run_pre_deadline_submit_reminder_tick

                run_pre_deadline_submit_reminder_tick()
            except Exception:
                logging.getLogger(__name__).exception("pre-deadline submit reminder tick failed")
            await asyncio.sleep(max(300, DEFENSE_REMINDER_JOB_INTERVAL_SEC))

    task = asyncio.create_task(_loop())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


# FastAPI app instance
app = FastAPI(title="Graduating System", version="1.0.0", lifespan=_app_lifespan)

# Uploads պանակի առկայության ապահովում
os.makedirs(UPLOAD_DIR, exist_ok=True)


def ensure_first_admin():
    """Ստեղծում է մեկ admin օգտատիրոջ եթե չկա; կամ .env-ի password-ը sync անում եթե email-ը համընկնում է."""
    if not ADMIN_EMAIL or not ADMIN_PASSWORD:
        return
    email_lower = ADMIN_EMAIL.lower().strip()
    db = SessionLocal()
    try:
        existing_admin = db.query(User).filter(User.role == "admin").first()
        if existing_admin:
            # Եթե admin-ի email-ը նույնն է ինչ .env-ում — թարմացնել password (.env-ը գերակա)
            if existing_admin.email == email_lower:
                existing_admin.hashed_password = hash_password(ADMIN_PASSWORD)
                db.commit()
            return
        existing_email = db.query(User).filter(User.email == email_lower).first()
        if existing_email:
            return
        # Նոր admin օգտատեր
        admin = User(
            name="Admin",
            email=email_lower,
            hashed_password=hash_password(ADMIN_PASSWORD),
            role="admin",
        )
        db.add(admin)
        db.commit()
    finally:
        db.close()


ensure_first_admin()

_log = logging.getLogger(__name__)
if not SMTP_USER or not SMTP_PASSWORD:
    _log.warning(
        "SMTP_USER/SMTP_PASSWORD are not set — emails (OTP, registration, password reset, grade notices) are not sent. "
        "Codes appear only in this console. Copy .env.example to .env and add Gmail App Password (or other SMTP)."
    )

# Security headers — բոլոր response-ներին ավելացնել X-Content-Type-Options, X-Frame-Options և այլն
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

app.add_middleware(SecurityHeadersMiddleware)

# CORS — թույլատրված origin-ներ (.env CORS_ORIGINS), credentials, methods, headers
_origins = [o.strip() for o in CORS_ORIGINS if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Router-ների միացում
app.include_router(auth_router)
app.include_router(student_router)
app.include_router(lecturer_router)
app.include_router(admin_router)
app.include_router(committee_router)
app.include_router(chat_router)


@app.get("/")
def root():
    """Արմատ endpoint — backend-ի առկայության ստուգում."""
    return "Hello from backend"
