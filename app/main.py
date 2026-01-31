import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware

from app.database import Base, engine, SessionLocal
from app.core.config import CORS_ORIGINS, UPLOAD_DIR, ADMIN_EMAIL, ADMIN_PASSWORD
from app.models import User
from app.core.security import hash_password

from app.routers.auth import router as auth_router
from app.routers.student import router as student_router
from app.routers.lecturer import router as lecturer_router
from app.routers.admin import router as admin_router

app = FastAPI(title="Graduating System", version="1.0.0")

# create DB tables
Base.metadata.create_all(bind=engine)

# ensure uploads folder
os.makedirs(UPLOAD_DIR, exist_ok=True)


def ensure_first_admin():
    """Create one admin user on startup if none exists; or sync password if admin email matches .env."""
    if not ADMIN_EMAIL or not ADMIN_PASSWORD:
        return
    email_lower = ADMIN_EMAIL.lower().strip()
    db = SessionLocal()
    try:
        existing_admin = db.query(User).filter(User.role == "admin").first()
        if existing_admin:
            # If the only admin has the same email as .env, update password so .env always wins
            if existing_admin.email == email_lower:
                existing_admin.hashed_password = hash_password(ADMIN_PASSWORD)
                db.commit()
            return
        existing_email = db.query(User).filter(User.email == email_lower).first()
        if existing_email:
            return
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

# Security headers (add before CORS so they apply to all responses)
class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

app.add_middleware(SecurityHeadersMiddleware)

# CORS: allow only configured origins (add your URLs in .env CORS_ORIGINS)
_origins = [o.strip() for o in CORS_ORIGINS if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(student_router)
app.include_router(lecturer_router)
app.include_router(admin_router)

@app.get("/")
def root():
        return "Hello from backend"
