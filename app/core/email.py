"""Send OTP / password-reset email via SMTP (e.g. Gmail)."""
import logging
import smtplib
from email.message import EmailMessage


class EmailDeliveryFailed(Exception):
    """SMTP failed; use `.detail` for a safe API error message (no secrets)."""

    def __init__(self, detail: str):
        self.detail = detail
        super().__init__(detail)

from app.core.config import (
    SMTP_HOST,
    SMTP_PORT,
    SMTP_TIMEOUT,
    SMTP_USE_SSL,
    SMTP_USER,
    SMTP_PASSWORD,
    SMTP_FROM,
    OTP_EXPIRE_MINUTES,
    LOGIN_FAIL_LOCK_MINUTES,
)

logger = logging.getLogger(__name__)


def _send_smtp(to_email: str, subject: str, body: str) -> None:
    """
    Send one plain-text email (UTF-8 for Armenian / mixed text).
    Raises on SMTP errors after logging. Caller handles HTTP if needed.
    """
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = SMTP_FROM or SMTP_USER
    msg["To"] = to_email
    msg.set_content(body)

    try:
        if SMTP_USE_SSL:
            with smtplib.SMTP_SSL(SMTP_HOST, SMTP_PORT, timeout=SMTP_TIMEOUT) as server:
                server.login(SMTP_USER, SMTP_PASSWORD)
                server.send_message(msg)
        else:
            with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=SMTP_TIMEOUT) as server:
                server.starttls()
                server.login(SMTP_USER, SMTP_PASSWORD)
                server.send_message(msg)
    except smtplib.SMTPAuthenticationError:
        logger.exception(
            "SMTP auth failed (to=%s host=%s port=%s ssl=%s)",
            to_email,
            SMTP_HOST,
            SMTP_PORT,
            SMTP_USE_SSL,
        )
        raise EmailDeliveryFailed(
            "Gmail rejected SMTP login (535). SMTP_PASSWORD must be a 16-character Google App Password "
            "(https://myaccount.google.com/apppasswords), not your Gmail sign-in password. "
            "Paste it with or without spaces. SMTP_USER must be that same @gmail.com address. Restart uvicorn after .env changes."
        ) from None
    except smtplib.SMTPException:
        logger.exception(
            "SMTP send failed (to=%s host=%s port=%s ssl=%s)",
            to_email,
            SMTP_HOST,
            SMTP_PORT,
            SMTP_USE_SSL,
        )
        raise EmailDeliveryFailed(
            "Could not send email. Check SMTP_HOST, SMTP_PORT, and server logs."
        ) from None
    except OSError:
        logger.exception(
            "SMTP connection error (to=%s host=%s port=%s)",
            to_email,
            SMTP_HOST,
            SMTP_PORT,
        )
        raise EmailDeliveryFailed(
            "Could not reach the mail server. Check network, firewall, or try SMTP_USE_SSL=1 and port 465."
        ) from None

    logger.info("Email sent OK to %s", to_email)


def send_otp_email(
    to_email: str,
    otp: str,
    *,
    registration: bool = False,
    enter_code_on: str = "register",
) -> None:
    """
    Send a plain text email with the OTP code.
    enter_code_on: "register" | "login" | "either" — where the user should enter the code (registration email copy).
    Uses TLS: port 587 + STARTTLS by default, or SMTP_USE_SSL + port 465.
    If SMTP_USER/PASSWORD are not set, skips sending (no-op) and logs the code.
    """
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "Email NOT sent — set SMTP_USER and SMTP_PASSWORD in project root .env. OTP=%s would go to %s",
            otp,
            to_email,
        )
        return

    mins = OTP_EXPIRE_MINUTES
    if registration:
        subject = "Հաստատեք ձեր էլ. փոստը / Verify your email"
        if enter_code_on == "login":
            hy_where = "մուտքի (login) էջում՝ կոդի դաշտում"
            en_where = "the login page, in the verification code field"
        elif enter_code_on == "either":
            hy_where = "այն էջում, որտեղից ուղարկել եք կոդը (գրանցում կամ մուտք)"
            en_where = "the page where you requested the code (registration or login)"
        else:
            hy_where = "գրանցման էջում"
            en_where = "the registration page"
        body = (
            f"Էլ. փոստը հաստատելու կոդը՝ {otp}\n"
            f"Մուտքագրեք այն {hy_where}։ Սա ավարտում է ձեր գրանցման հաստատումը։ Կոդը վավեր է {mins} րոպե։\n\n"
            f"Your email verification code: {otp}\n"
            f"Enter it on {en_where}. This completes your registration verification. "
            f"The code expires in {mins} minutes.\n"
            f"Do not share this code with anyone."
        )
    else:
        subject = "Your verification code"
        body = (
            f"Your verification code is: {otp}\n\n"
            f"This code expires in {mins} minutes. Do not share it."
        )

    _send_smtp(to_email, subject, body)


def send_registration_complete_email(to_email: str, display_name: str) -> None:
    """After OTP verification: notify user that registration / email is confirmed."""
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "Email NOT sent — set SMTP_USER and SMTP_PASSWORD in .env. "
            "Registration complete notice would go to %s",
            to_email,
        )
        return

    name = (display_name or "").strip() or "User"
    subject = "Գրանցումը հաստատված է / Registration confirmed"
    body = (
        f"Ողջույն, {name}։\n\n"
        f"Ձեր էլ. փոստը հաջողությամբ հաստատվեց, և գրանցումն ավարտված է։ "
        f"Այսուհետ կարող եք մուտք գործել համակարգ։\n\n"
        f"Hello, {name},\n\n"
        f"Your email has been verified and your registration is complete. "
        f"You can now sign in to the system.\n\n"
        f"If you did not register, please contact support."
    )
    _send_smtp(to_email, subject, body)


def send_account_locked_email(
    to_email: str,
    display_name: str,
    lock_minutes: int | None = None,
) -> None:
    """Notify user that sign-in was blocked after too many failed password attempts."""
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "Email NOT sent — set SMTP_USER and SMTP_PASSWORD in .env. "
            "Account lock notice would go to %s",
            to_email,
        )
        return

    mins = lock_minutes if lock_minutes is not None else LOGIN_FAIL_LOCK_MINUTES
    name = (display_name or "").strip() or "User"
    subject = "Մուտքը ժամանակավորապես արգելափակված է / Sign-in temporarily locked"
    body = (
        f"Ողջույն, {name}։\n\n"
        f"Ձեր հաշվի վրա կատարվել են մուտքի բազմակի անհաջող փորձեր։ "
        f"Մուտքը ժամանակավորապես արգելափակված է մոտ {mins} րոպեի համար։ "
        f"Եթե դուք չեք փորձել մուտք գործել, փոխեք գաղտնաբառը «Մոռացել եմ գաղտնաբառը» բաժնից։\n\n"
        f"Hello, {name},\n\n"
        f"There were too many failed sign-in attempts for your account. "
        f"Sign-in is temporarily locked for about {mins} minutes. "
        f"If this was not you, reset your password using Forgot password.\n\n"
        f"If you did not attempt to sign in, secure your account."
    )
    _send_smtp(to_email, subject, body)


def send_student_two_reviews_complete_email(
    to_email: str,
    display_name: str,
    submission_id: int,
    score1: int,
    score2: int,
    average: float | None,
) -> None:
    """Both lecturer reviews are in — notify student; committee/defense may follow."""
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "Email NOT sent — SMTP not configured. Two-reviews notice for submission %s → %s",
            submission_id,
            to_email,
        )
        return
    name = (display_name or "").strip() or "User"
    avg_txt = f"{average}" if average is not None else "—"
    subject = "Երկու տոկոսավորումներ ավարտված են / Both reviews received"
    body = (
        f"Ողջույն, {name}։\n\n"
        f"Ձեր ներկայացումը №{submission_id} ստացել է երկու դասախոսական գնահատական (տոկոսավորում).\n"
        f"Միավոր 1՝ {score1}, միավոր 2՝ {score2}, միջինացված՝ {avg_txt}.\n"
        f"Հաջորդ քայլը՝ հանձնաժողովի պաշտպանության գնահատականը համակարգում։ "
        f"Եթե մեկ օրվա ընթացքում պաշտպանության գնահատական չավելացվի, կուղարկվի հիշեցում։\n\n"
        f"Hello, {name},\n\n"
        f"Your submission #{submission_id} now has both lecturer review scores: {score1}, {score2}; "
        f"average: {avg_txt}. The committee may add a defense grade next. "
        f"If nothing is added within about a day, you will receive a reminder.\n"
    )
    _send_smtp(to_email, subject, body)


def send_student_defense_pending_reminder_email(
    to_email: str,
    display_name: str,
    submission_id: int,
    hours_without_defense: int,
) -> None:
    """Reminder: two reviews exist but no defense grade yet (sent once per submission)."""
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "Email NOT sent — SMTP not configured. Defense reminder for submission %s → %s",
            submission_id,
            to_email,
        )
        return
    name = (display_name or "").strip() or "User"
    subject = "Հիշեցում՝ պաշտպանության գնահատական / Reminder: defense grade pending"
    body = (
        f"Ողջույն, {name}։\n\n"
        f"Ձեր ներկայացումը №{submission_id}-ի համար երկու տոկոսավորում արդեն կա, "
        f"սակայն մոտ {hours_without_defense} ժամ է՝ հանձնաժողովի պաշտպանության գնահատականը "
        f"դեռ չի ավելացվել համակարգում։\n"
        f"Կարող եք կապվել ֆակուլտետի/կազմակերպչի հետ կամ սպասել հանձնաժողովի գործողությանը։\n\n"
        f"Hello, {name},\n\n"
        f"Submission #{submission_id} has two review grades, but no committee defense grade "
        f"has been recorded for about {hours_without_defense} hours. "
        f"Please check with your department or wait for the committee.\n"
    )
    _send_smtp(to_email, subject, body)


def send_student_final_grade_after_defense_email(
    to_email: str,
    display_name: str,
    submission_id: int,
    defense_score: int,
    final_score: int | None,
) -> None:
    """Committee entered a defense grade — notify student of latest defense and final score."""
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "Email NOT sent — SMTP not configured. Final/defense notice submission %s → %s",
            submission_id,
            to_email,
        )
        return
    name = (display_name or "").strip() or "User"
    final_txt = str(final_score) if final_score is not None else "—"
    subject = "Պաշտպանության գնահատական / Defense grade recorded"
    body = (
        f"Ողջույն, {name}։\n\n"
        f"Ձեր ներկայացման №{submission_id} համար գրանցվել է հանձնաժողովի (պաշտպանության) գնահատական՝ {defense_score}.\n"
        f"Վերջնական ցուցադրվող գնահատականը համակարգում՝ {final_txt}.\n\n"
        f"Hello, {name},\n\n"
        f"A committee defense grade ({defense_score}) was recorded for submission #{submission_id}. "
        f"Your current final score shown in the system: {final_txt}.\n"
    )
    _send_smtp(to_email, subject, body)


def send_student_no_submission_before_deadline_email(
    to_email: str,
    display_name: str,
    *,
    work_kind: str,
    defense_deadline_iso: str,
) -> None:
    """Remind student to upload work: last 24h before global defense_deadline_at for this work_kind (sent once per deadline)."""
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "Email NOT sent — SMTP not configured. Pre-deadline submit reminder → %s (work_kind=%s)",
            to_email,
            work_kind,
        )
        return
    name = (display_name or "").strip() or "User"
    kind_hy = "ավարտական / դիպլոմային" if work_kind == "graduation" else "կուրսային"
    kind_en = "graduation (diploma)" if work_kind == "graduation" else "course work"
    subject = "Հիշեցում՝ ներկայացրեք աշխատանքը / Reminder: submit your work"
    body = (
        f"Ողջույն, {name}։\n\n"
        f"Պաշտպանության պաշտոնական վերջնաժամկետը ({kind_hy}) մոտենում է․ {defense_deadline_iso} (UTC)։\n"
        f"Դեռ չեք ներկայացրել համակարգում այդ տիպի առարկայի աշխատանքը․ խնդրում ենք վերբեռնել PDF/փաստաթուղթը ուսանողի «Ներկայացնել» էջից մինչև վերջնաժամկետը։\n\n"
        f"Hello, {name},\n\n"
        f"The official defense deadline for your {kind_en} track is approaching: {defense_deadline_iso} (UTC).\n"
        f"We do not yet have a submission in the system linked to a subject of this type. "
        f"Please upload your document from the student Submit page before that time.\n"
    )
    _send_smtp(to_email, subject, body)


def send_work_kind_calendar_update_email(
    to_email: str,
    student_name: str,
    *,
    work_kind: str,
    first_tokosavorum_at: str | None,
    second_tokosavorum_at: str | None,
    third_tokosavorum_at: str | None,
    defense_deadline_at: str | None,
) -> None:
    """Committee/admin updated global graduation vs course calendar — notify one student."""
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "Work-kind schedule email NOT sent — SMTP not configured. Would notify %s (work_kind=%s)",
            to_email,
            work_kind,
        )
        return

    kind_hy = "ավարտական / դիպլոմային" if work_kind == "graduation" else "կուրսային"
    kind_en = "graduation (diploma)" if work_kind == "graduation" else "course work"
    ft = first_tokosavorum_at or "—"
    st = second_tokosavorum_at or "—"
    tt = third_tokosavorum_at or "—"
    dd = defense_deadline_at or "—"
    subject = "Թարմացվել է տոկոսավորման/պաշտպանության ժամանակացույցը / Tokosavorum & defense schedule updated"
    body = (
        f"Ողջույն, {student_name}։\n\n"
        f"Թարմացվել է {kind_hy} աշխատանքի պաշտոնական ժամանակացույցը (1/2/3 տոկոսավորումներ և պաշտպանության վերջնաժամկետ)։\n"
        f"Առաջին հանձնաժողովային տոկոսավորման մեկնարկ՝ {ft}\n"
        f"Երկրորդ հանձնաժողովային տոկոսավորման օր՝ {st}\n"
        f"Երրորդ հանձնաժողովային տոկոսավորման օր՝ {tt}\n"
        f"Պաշտպանության վերջնաժամկետ՝ {dd}\n\n"
        f"Դիտեք նաև ուսանողի վահանակում (Student dashboard)։\n\n"
        f"Hello, {student_name},\n\n"
        f"The official {kind_en} schedule was updated (tokosavorum 1/2/3 and defense deadline).\n"
        f"Tokosavorum 1: {ft}\n"
        f"Tokosavorum 2: {st}\n"
        f"Tokosavorum 3: {tt}\n"
        f"Defense deadline: {dd}\n\n"
        f"Check your student dashboard in the app for the latest dates.\n"
    )
    _send_smtp(to_email, subject, body)


def send_password_reset_email(to_email: str, code: str) -> None:
    """Email with 6-digit code to reset password (Forgot password flow)."""
    if not SMTP_USER or not SMTP_PASSWORD:
        logger.warning(
            "Email NOT sent — set SMTP_USER and SMTP_PASSWORD in .env. Reset code=%s would go to %s",
            code,
            to_email,
        )
        return

    mins = OTP_EXPIRE_MINUTES
    subject = "Գաղտնաբառի վերականգնում / Password reset"
    body = (
        f"Գաղտնաբառը փոխելու կոդը՝ {code}\n"
        f"Մուտքագրեք այն կայքի «Մոռացել եմ գաղտնաբառը» էջում։ Կոդը վավեր է {mins} րոպե։\n\n"
        f"Your password reset code: {code}\n"
        f"Enter it on the site's Forgot password page. The code expires in {mins} minutes.\n"
        f"If you did not request this, ignore this email."
    )

    _send_smtp(to_email, subject, body)
