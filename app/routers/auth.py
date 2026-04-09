import secrets
from fastapi import APIRouter, Depends, Form, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.deps import get_db
from app.models import User
from app.schemas import UserCreate, VerifyOtpRequest, ResendOtpRequest
from app.core.security import hash_password, verify_password, create_access_token
from app.core.recaptcha import verify_recaptcha
from app.core.otp_store import (
    set_otp,
    get_otp,
    delete_otp,
    record_failed_login,
    is_locked,
    clear_failed_logins,
    resend_cooldown_remaining,
    mark_otp_sent,
)
from app.core.email import send_otp_email
from app.core.config import OTP_EXPIRE_MINUTES, SMTP_USER, SMTP_PASSWORD

router = APIRouter(prefix="/auth", tags=["Auth"])


def _mask_email(email: str) -> str:
    """e.g. user@gmail.com -> u***@gmail.com"""
    e = (email or "").strip()
    if not e or "@" not in e:
        return "***"
    local, domain = e.split("@", 1)
    if len(local) <= 1:
        return f"***@{domain}"
    return f"{local[0]}***@{domain}"

@router.post("/register")
def register(payload: UserCreate, db: Session = Depends(get_db)):
    # Only students can self-register. Admins and lecturers are created by the system.
    if payload.role != "student":
        raise HTTPException(
            status_code=403,
            detail="Only students can register here. Admins and lecturers are added by the system administrator.",
        )
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    smtp_on = bool(SMTP_USER and SMTP_PASSWORD)
    user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role=payload.role,
        phone=payload.phone,
        group_code=payload.group_code,
        email_verified=not smtp_on,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    if smtp_on:
        otp = "".join(secrets.choice("0123456789") for _ in range(6))
        set_otp(payload.email, otp, OTP_EXPIRE_MINUTES)
        send_otp_email(payload.email, otp, registration=True)
        mark_otp_sent(payload.email)
        return {
            "requires_otp": True,
            "email_masked": _mask_email(payload.email),
            "role": user.role,
        }

    return {"message": "User created", "id": user.id, "email": user.email, "role": user.role}

@router.post("/login")
def login(
    form: OAuth2PasswordRequestForm = Depends(),
    captcha_token: str = Form("", alias="captcha_token"),
    db: Session = Depends(get_db),
):
    verify_recaptcha(captcha_token)

    email = (form.username or "").strip().lower()
    password = (form.password or "").strip()

    if not email:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    locked, minutes_left = is_locked(email)
    if locked:
        raise HTTPException(
            status_code=429,
            detail=f"Too many failed attempts. Try again after {minutes_left} minutes.",
        )

    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(password, user.hashed_password):
        record_failed_login(email)
        raise HTTPException(status_code=401, detail="Invalid credentials")

    clear_failed_logins(email)

    # Admin: no 2FA, return token immediately
    if user.role == "admin":
        token = create_access_token({"sub": user.email, "role": user.role})
        return {"access_token": token, "token_type": "bearer", "role": user.role}

    # Student who has not verified email yet (registration OTP)
    if user.role == "student" and not getattr(user, "email_verified", True):
        if not SMTP_USER or not SMTP_PASSWORD:
            token = create_access_token({"sub": user.email, "role": user.role})
            return {"access_token": token, "token_type": "bearer", "role": user.role}
        otp = "".join(secrets.choice("0123456789") for _ in range(6))
        set_otp(email, otp, OTP_EXPIRE_MINUTES)
        send_otp_email(user.email, otp, registration=True)
        mark_otp_sent(email)
        return {
            "requires_otp": True,
            "email_masked": _mask_email(user.email),
            "role": user.role,
        }

    # Student / Lecturer: 2FA only when SMTP is configured (so email OTP can be sent)
    if not SMTP_USER or not SMTP_PASSWORD:
        token = create_access_token({"sub": user.email, "role": user.role})
        return {"access_token": token, "token_type": "bearer", "role": user.role}

    # 2FA (email OTP)
    otp = "".join(secrets.choice("0123456789") for _ in range(6))
    set_otp(email, otp, OTP_EXPIRE_MINUTES)
    send_otp_email(user.email, otp)
    mark_otp_sent(email)

    return {
        "requires_otp": True,
        "email_masked": _mask_email(user.email),
        "role": user.role,
    }


@router.post("/verify-otp")
def verify_otp(payload: VerifyOtpRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    otp_entered = (payload.otp or "").strip()
    if not email or not otp_entered:
        raise HTTPException(status_code=400, detail="Invalid or expired code.")

    stored_otp, expired = get_otp(email)
    if stored_otp is None or expired:
        raise HTTPException(status_code=400, detail="Invalid or expired code.")
    if otp_entered != stored_otp:
        raise HTTPException(status_code=400, detail="Invalid or expired code.")

    delete_otp(email)
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired code.")

    if not getattr(user, "email_verified", True):
        user.email_verified = True
        db.add(user)
        db.commit()

    token = create_access_token({"sub": user.email, "role": user.role})
    return {"access_token": token, "token_type": "bearer", "role": user.role}


@router.post("/resend-otp")
def resend_otp(payload: ResendOtpRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if not email:
        raise HTTPException(status_code=400, detail="Email required.")

    secs = resend_cooldown_remaining(email)
    if secs > 0:
        raise HTTPException(
            status_code=429,
            detail=f"Please wait {secs} seconds before requesting a new code.",
        )

    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials.")

    otp = "".join(secrets.choice("0123456789") for _ in range(6))
    set_otp(email, otp, OTP_EXPIRE_MINUTES)
    send_otp_email(user.email, otp)
    mark_otp_sent(email)
    return {"message": "Code sent"}
