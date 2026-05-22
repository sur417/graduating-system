"""In-memory OTP store and login failure tracking for 2FA and lockout."""
from datetime import datetime, timedelta
import threading

from app.core.config import (
    OTP_EXPIRE_MINUTES,
    LOGIN_FAIL_LOCK_MINUTES,
    LOGIN_FAIL_MAX_ATTEMPTS,
    OTP_RESEND_COOLDOWN_SECONDS,
)

# {email_normalized: {"otp": str, "expires_at": datetime}}
_otp_store: dict = {}
_otp_lock = threading.Lock()

# {email_normalized: [datetime, ...]} — last N failed attempt timestamps
_fail_store: dict = {}
_fail_lock = threading.Lock()

# {email_normalized: datetime} — last time we sent OTP (for resend cooldown)
_resend_last: dict = {}
_resend_lock = threading.Lock()

# Password reset codes — separate from login/2FA OTP (same email can have both flows)
_pw_reset_store: dict = {}
_pw_reset_lock = threading.Lock()
_pw_reset_resend: dict = {}
_pw_reset_resend_lock = threading.Lock()

# Pending student self-registration (SMTP on): user row is created only after OTP verify.
# {email: {name, hashed_password, role, phone, group_id, expires_at}}
_pending_reg: dict = {}
_pending_reg_lock = threading.Lock()


def _norm(email: str) -> str:
    return (email or "").strip().lower()


def set_otp(email: str, otp: str, expires_in_minutes: int | None = None) -> None:
    expires_in_minutes = expires_in_minutes or OTP_EXPIRE_MINUTES
    key = _norm(email)
    with _otp_lock:
        _otp_store[key] = {
            "otp": otp,
            "expires_at": datetime.utcnow() + timedelta(minutes=expires_in_minutes),
        }


def get_otp(email: str) -> tuple[str | None, bool]:
    """Return (otp, is_expired). If not found or expired, otp is None."""
    key = _norm(email)
    with _otp_lock:
        entry = _otp_store.get(key)
    if not entry:
        return None, True
    now = datetime.utcnow()
    if now >= entry["expires_at"]:
        with _otp_lock:
            _otp_store.pop(key, None)
        return None, True
    return entry["otp"], False


def delete_otp(email: str) -> None:
    key = _norm(email)
    with _otp_lock:
        _otp_store.pop(key, None)


def record_failed_login(email: str) -> bool:
    """Record a failed login. Returns True if account is now locked."""
    key = _norm(email)
    now = datetime.utcnow()
    cutoff = now - timedelta(minutes=LOGIN_FAIL_LOCK_MINUTES)
    with _fail_lock:
        times = _fail_store.get(key, [])
        times = [t for t in times if t > cutoff]
        times.append(now)
        _fail_store[key] = times
        return len(times) >= LOGIN_FAIL_MAX_ATTEMPTS


def is_locked(email: str) -> tuple[bool, int]:
    """
    Returns (locked, minutes_remaining).
    If locked, minutes_remaining is how long until the oldest of the last 5 attempts is older than LOGIN_FAIL_LOCK_MINUTES.
    """
    key = _norm(email)
    cutoff = datetime.utcnow() - timedelta(minutes=LOGIN_FAIL_LOCK_MINUTES)
    with _fail_lock:
        times = sorted(_fail_store.get(key, []))
        times = [t for t in times if t > cutoff]
        if len(times) < LOGIN_FAIL_MAX_ATTEMPTS:
            return False, 0
        # Oldest of the 5 most recent
        oldest = times[-LOGIN_FAIL_MAX_ATTEMPTS]
        unlock_at = oldest + timedelta(minutes=LOGIN_FAIL_LOCK_MINUTES)
        remaining = (unlock_at - datetime.utcnow()).total_seconds() / 60
        return True, max(0, int(remaining) + 1)


def clear_failed_logins(email: str) -> None:
    key = _norm(email)
    with _fail_lock:
        _fail_store.pop(key, None)


def resend_cooldown_remaining(email: str) -> int:
    """Seconds until resend is allowed (0 if allowed now)."""
    key = _norm(email)
    with _resend_lock:
        last = _resend_last.get(key)
    if not last:
        return 0
    elapsed = (datetime.utcnow() - last).total_seconds()
    return max(0, int(OTP_RESEND_COOLDOWN_SECONDS - elapsed))


def mark_otp_sent(email: str) -> None:
    key = _norm(email)
    with _resend_lock:
        _resend_last[key] = datetime.utcnow()


def set_password_reset_code(email: str, code: str, expires_in_minutes: int | None = None) -> None:
    expires_in_minutes = expires_in_minutes or OTP_EXPIRE_MINUTES
    key = _norm(email)
    with _pw_reset_lock:
        _pw_reset_store[key] = {
            "code": code,
            "expires_at": datetime.utcnow() + timedelta(minutes=expires_in_minutes),
        }


def get_password_reset_code(email: str) -> tuple[str | None, bool]:
    key = _norm(email)
    with _pw_reset_lock:
        entry = _pw_reset_store.get(key)
    if not entry:
        return None, True
    now = datetime.utcnow()
    if now >= entry["expires_at"]:
        with _pw_reset_lock:
            _pw_reset_store.pop(key, None)
        return None, True
    return entry["code"], False


def delete_password_reset_code(email: str) -> None:
    key = _norm(email)
    with _pw_reset_lock:
        _pw_reset_store.pop(key, None)


def password_reset_resend_remaining(email: str) -> int:
    key = _norm(email)
    with _pw_reset_resend_lock:
        last = _pw_reset_resend.get(key)
    if not last:
        return 0
    elapsed = (datetime.utcnow() - last).total_seconds()
    return max(0, int(OTP_RESEND_COOLDOWN_SECONDS - elapsed))


def mark_password_reset_sent(email: str) -> None:
    key = _norm(email)
    with _pw_reset_resend_lock:
        _pw_reset_resend[key] = datetime.utcnow()


def set_pending_registration(
    email: str,
    *,
    name: str,
    hashed_password: str,
    role: str,
    phone: str | None,
    group_id: int | None,
    expires_in_minutes: int | None = None,
) -> None:
    """Store registration fields until OTP is verified (same lifetime as OTP)."""
    expires_in_minutes = expires_in_minutes or OTP_EXPIRE_MINUTES
    key = _norm(email)
    with _pending_reg_lock:
        _pending_reg[key] = {
            "name": name,
            "hashed_password": hashed_password,
            "role": role,
            "phone": phone,
            "group_id": group_id,
            "expires_at": datetime.utcnow() + timedelta(minutes=expires_in_minutes),
        }


def get_pending_registration(email: str) -> dict | None:
    """Return pending registration fields (no expires_at), or None if missing/expired."""
    key = _norm(email)
    with _pending_reg_lock:
        entry = _pending_reg.get(key)
    if not entry:
        return None
    if datetime.utcnow() >= entry["expires_at"]:
        with _pending_reg_lock:
            _pending_reg.pop(key, None)
        return None
    return {
        "name": entry["name"],
        "hashed_password": entry["hashed_password"],
        "role": entry["role"],
        "phone": entry.get("phone"),
        "group_id": entry.get("group_id"),
    }


def delete_pending_registration(email: str) -> None:
    with _pending_reg_lock:
        _pending_reg.pop(_norm(email), None)
