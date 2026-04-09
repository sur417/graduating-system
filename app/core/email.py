"""Send OTP email via SMTP (e.g. Gmail)."""
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

from app.core.config import (
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASSWORD,
    SMTP_FROM,
    OTP_EXPIRE_MINUTES,
)


def send_otp_email(to_email: str, otp: str, *, registration: bool = False) -> None:
    """
    Send a plain text email with the OTP code.
    Uses TLS on SMTP_PORT (587). If SMTP_USER/PASSWORD are not set, skips sending (no-op).
    """
    if not SMTP_USER or not SMTP_PASSWORD:
        import logging
        logging.getLogger(__name__).info("OTP (SMTP not configured): %s for %s", otp, to_email)
        return

    mins = OTP_EXPIRE_MINUTES
    if registration:
        subject = "Հաստատեք ձեր էլ. փոստը / Verify your email"
        body = (
            f"Գրանցման հաստատման կոդը՝ {otp}\n"
            f"Մուտքագրեք այն գրանցման էջում։ Կոդը վավեր է {mins} րոպե։\n\n"
            f"Your registration verification code: {otp}\n"
            f"Enter it on the registration page. The code expires in {mins} minutes.\n"
            f"Do not share this code with anyone."
        )
    else:
        subject = "Your verification code"
        body = (
            f"Your verification code is: {otp}\n\n"
            f"This code expires in {mins} minutes. Do not share it."
        )

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = SMTP_FROM or SMTP_USER
    msg["To"] = to_email
    msg.attach(MIMEText(body, "plain"))

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
        server.starttls()
        server.login(SMTP_USER, SMTP_PASSWORD)
        server.sendmail(SMTP_FROM or SMTP_USER, to_email, msg.as_string())
