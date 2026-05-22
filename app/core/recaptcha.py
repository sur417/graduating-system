"""reCAPTCHA verification for login endpoint."""
import json
import urllib.request
import urllib.error
import urllib.parse

from fastapi import HTTPException

from app.core.config import RECAPTCHA_SECRET_KEY, ALLOW_EMPTY_CAPTCHA

VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify"


def verify_recaptcha(captcha_token: str) -> None:
    """
    Verify reCAPTCHA token with Google's siteverify API.
    Raises HTTPException 400 if verification fails.
    """
    if not RECAPTCHA_SECRET_KEY:
        # Skip verification if secret not configured (e.g. dev without RECAPTCHA)
        return

    if not captcha_token or not captcha_token.strip():
        if ALLOW_EMPTY_CAPTCHA:
            return  # Allow empty token for local dev (e.g. widget not loading)
        raise HTTPException(status_code=400, detail="CAPTCHA token is required")

    data = urllib.parse.urlencode({
        "secret": RECAPTCHA_SECRET_KEY,
        "response": captcha_token.strip(),
    }).encode()

    try:
        req = urllib.request.Request(
            VERIFY_URL,
            data=data,
            method="POST",
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            result = json.loads(resp.read().decode())
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid CAPTCHA response")
    except urllib.error.URLError as e:
        raise HTTPException(status_code=503, detail=f"CAPTCHA verification failed: {e.reason}")

    if not result.get("success"):
        error_codes = result.get("error-codes", ["unknown"])
        raise HTTPException(
            status_code=400,
            detail=f"CAPTCHA verification failed: {', '.join(error_codes)}",
        )
