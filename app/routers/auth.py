import logging
import secrets
from fastapi import APIRouter, Depends, Form, HTTPException, Query
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.deps import get_db
from app.models import User, Faculty, Department, StudentGroup
from app.student_group_utils import get_student_group_or_404, apply_student_group
from app.schemas import (
    UserCreate,
    VerifyOtpRequest,
    ResendOtpRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
)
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
    set_pending_registration,
    get_pending_registration,
    delete_pending_registration,
    set_password_reset_code,
    get_password_reset_code,
    delete_password_reset_code,
    password_reset_resend_remaining,
    mark_password_reset_sent,
)
from app.core.email import (
    EmailDeliveryFailed,
    send_otp_email,
    send_password_reset_email,
    send_registration_complete_email,
    send_account_locked_email,
)
from app.core.config import OTP_EXPIRE_MINUTES, SMTP_USER, SMTP_PASSWORD

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Auth"])

# Same response whether the email exists (avoid account enumeration).
_FORGOT_PASSWORD_OK_MSG = (
    "If an account exists for this email, we sent a password reset code. Check your inbox."
)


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

    if smtp_on:
        # User row is created only after OTP verification (see verify_otp).
        set_pending_registration(
            payload.email,
            name=payload.name,
            hashed_password=hash_password(payload.password),
            role=payload.role,
            phone=payload.phone,
            group_id=payload.group_id,
            expires_in_minutes=OTP_EXPIRE_MINUTES,
        )
        otp = "".join(secrets.choice("0123456789") for _ in range(6))
        try:
            send_otp_email(payload.email, otp, registration=True, enter_code_on="register")
        except EmailDeliveryFailed as e:
            delete_pending_registration(payload.email)
            raise HTTPException(status_code=503, detail=e.detail) from None
        set_otp(payload.email, otp, OTP_EXPIRE_MINUTES)
        mark_otp_sent(payload.email)
        return {
            "requires_otp": True,
            "email_masked": _mask_email(payload.email),
            "role": payload.role,
        }

    group = get_student_group_or_404(db, payload.group_id)
    user = User(
        name=payload.name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        role=payload.role,
        phone=payload.phone,
        email_verified=True,
    )
    apply_student_group(user, group)
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"message": "User created", "id": user.id, "email": user.email, "role": user.role}


@router.get("/faculties")
def registration_faculties(db: Session = Depends(get_db)):
    items = db.query(Faculty).order_by(Faculty.name).all()
    return [{"id": f.id, "name": f.name} for f in items]


@router.get("/departments")
def registration_departments(
    faculty_id: int = Query(...),
    db: Session = Depends(get_db),
):
    items = (
        db.query(Department)
        .filter(Department.faculty_id == faculty_id)
        .order_by(Department.name)
        .all()
    )
    return [{"id": d.id, "name": d.name, "faculty_id": d.faculty_id} for d in items]


@router.get("/student-groups")
def registration_student_groups(
    department_id: int = Query(...),
    db: Session = Depends(get_db),
):
    items = (
        db.query(StudentGroup)
        .filter(StudentGroup.department_id == department_id)
        .order_by(StudentGroup.code)
        .all()
    )
    return [{"id": g.id, "code": g.code, "department_id": g.department_id} for g in items]

@router.post("/login")
def login(
    form: OAuth2PasswordRequestForm = Depends(),
    captcha_token: str = Form("", alias="captcha_token"),
    captcha_rendered: str = Form("0", alias="captcha_rendered"),
    db: Session = Depends(get_db),
):
    captcha_is_rendered = str(captcha_rendered or "").strip().lower() in ("1", "true", "yes", "on")
    token = (captcha_token or "").strip()
    if captcha_is_rendered:
        if not token:
            raise HTTPException(status_code=400, detail="Please complete CAPTCHA before signing in.")
        verify_recaptcha(token)
    elif token:
        verify_recaptcha(token)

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
        just_locked = record_failed_login(email)
        if just_locked and user and SMTP_USER and SMTP_PASSWORD:
            try:
                send_account_locked_email(user.email, user.name)
            except EmailDeliveryFailed as e:
                logger.warning("Account lock email failed for %s: %s", email, e.detail)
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
        try:
            send_otp_email(user.email, otp, registration=True, enter_code_on="login")
        except EmailDeliveryFailed as e:
            raise HTTPException(status_code=503, detail=e.detail) from None
        set_otp(email, otp, OTP_EXPIRE_MINUTES)
        mark_otp_sent(email)
        return {
            "requires_otp": True,
            "email_masked": _mask_email(user.email),
            "role": user.role,
        }

    # No per-login email OTP: verified users sign in directly.
    token = create_access_token({"sub": user.email, "role": user.role})
    return {"access_token": token, "token_type": "bearer", "role": user.role}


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

    pending = get_pending_registration(email)
    if pending:
        taken = db.query(User).filter(User.email == email).first()
        if taken:
            delete_pending_registration(email)
            raise HTTPException(status_code=400, detail="Email already registered.")
        gid = pending.get("group_id")
        if gid is None:
            delete_pending_registration(email)
            raise HTTPException(status_code=400, detail="Registration data incomplete. Please register again.")
        group = get_student_group_or_404(db, int(gid))
        user = User(
            name=pending["name"],
            email=email,
            hashed_password=pending["hashed_password"],
            role=pending["role"],
            phone=pending.get("phone"),
            email_verified=True,
        )
        apply_student_group(user, group)
        db.add(user)
        db.commit()
        db.refresh(user)
        delete_pending_registration(email)
        if SMTP_USER and SMTP_PASSWORD:
            try:
                send_registration_complete_email(user.email, user.name)
            except EmailDeliveryFailed as e:
                logger.warning("Registration complete email failed for %s: %s", email, e.detail)
        token = create_access_token({"sub": user.email, "role": user.role})
        return {"access_token": token, "token_type": "bearer", "role": user.role}

    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired code.")

    was_unverified = not getattr(user, "email_verified", True)
    if was_unverified:
        user.email_verified = True
        db.add(user)
        db.commit()
        if SMTP_USER and SMTP_PASSWORD:
            try:
                send_registration_complete_email(user.email, user.name)
            except EmailDeliveryFailed as e:
                logger.warning("Registration complete email failed for %s: %s", email, e.detail)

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

    pending = get_pending_registration(email)
    user = db.query(User).filter(User.email == email).first()

    if not pending and (not user or user.role != "student" or getattr(user, "email_verified", True)):
        if not user:
            raise HTTPException(status_code=401, detail="Invalid credentials.")
        raise HTTPException(
            status_code=400,
            detail="No email verification in progress. Sign in if you already registered.",
        )

    otp = "".join(secrets.choice("0123456789") for _ in range(6))
    try:
        if pending:
            send_otp_email(email, otp, registration=True, enter_code_on="register")
        else:
            send_otp_email(user.email, otp, registration=True, enter_code_on="either")
    except EmailDeliveryFailed as e:
        raise HTTPException(status_code=503, detail=e.detail) from None
    set_otp(email, otp, OTP_EXPIRE_MINUTES)
    mark_otp_sent(email)
    return {"message": "Code sent"}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    verify_recaptcha(payload.captcha_token)

    # When SMTP_USER/PASSWORD are unset, send_password_reset_email logs the code (same as OTP) — for local dev.
    email = payload.email.strip().lower()
    secs = password_reset_resend_remaining(email)
    if secs > 0:
        raise HTTPException(
            status_code=429,
            detail=f"Please wait {secs} seconds before requesting a new code.",
        )

    user = db.query(User).filter(User.email == email).first()
    if user:
        code = "".join(secrets.choice("0123456789") for _ in range(6))
        try:
            send_password_reset_email(user.email, code)
        except EmailDeliveryFailed as e:
            raise HTTPException(status_code=503, detail=e.detail) from None
        set_password_reset_code(email, code, OTP_EXPIRE_MINUTES)
        mark_password_reset_sent(email)

    return {"message": _FORGOT_PASSWORD_OK_MSG}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    code_in = (payload.code or "").strip()
    stored, expired = get_password_reset_code(email)
    if stored is None or expired or code_in != stored:
        raise HTTPException(status_code=400, detail="Invalid or expired code.")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        delete_password_reset_code(email)
        raise HTTPException(status_code=400, detail="Invalid or expired code.")

    user.hashed_password = hash_password(payload.new_password)
    db.add(user)
    db.commit()
    delete_password_reset_code(email)
    return {"message": "Password has been reset. You can sign in now."}
