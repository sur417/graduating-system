import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { forgotPasswordApi, resetPasswordApi } from "../api/api";

const EMAIL_RE = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;

function validatePassword(pwd: string): string | null {
  if (pwd.length < 8) return "passwordMinLength";
  if (!/[A-Z]/.test(pwd)) return "passwordMustHaveUppercase";
  if (!/[a-z]/.test(pwd)) return "passwordMustHaveLowercase";
  return null;
}

const RECAPTCHA_SITEKEY = "6Lfs_XosAAAAABBK7pvtTd5IG_IQ9dhlOsbkRxMk";
/** Stop polling if google.com/recaptcha never loads (avoids freezing the tab). ~20s */
const CAPTCHA_POLL_MAX_TICKS = 200;

type Grecaptcha = {
  render: (el: HTMLElement, opts: { sitekey: string }) => number;
  reset: (widgetId?: number) => void;
  getResponse: (widgetId?: number) => string;
};

function apiErrorMessage(err: unknown, t: (k: string) => string): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === "LOGIN_TIMEOUT") return t("login.timeout");
  return raw;
}

export default function ForgotPassword() {
  const { t } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const nav = useNavigate();
  const msgRef = useRef<HTMLParagraphElement>(null);
  const captchaWrapRef = useRef<HTMLDivElement>(null);
  const captchaWidgetId = useRef<number | null>(null);

  const [step, setStep] = useState<"email" | "reset" | "done">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  /** Bumps when the captcha host <div> mounts so layout effect runs with a non-null ref (StrictMode-safe). */
  const [captchaHostNonce, setCaptchaHostNonce] = useState(0);
  const onCaptchaHostRef = useCallback((node: HTMLDivElement | null) => {
    captchaWrapRef.current = node;
    if (node) setCaptchaHostNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (msg) msgRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [msg]);

  useLayoutEffect(() => {
    if (step !== "email") return;
    const el = captchaWrapRef.current;

    if (!el) return;

    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const g = (): Grecaptcha | undefined =>
      (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;

    const teardownWidget = () => {
      const api = g();
      const wid = captchaWidgetId.current;
      if (api && typeof api.reset === "function" && wid != null) {
        try {
          api.reset(wid);
        } catch {
          /* widget already gone */
        }
      }
      captchaWidgetId.current = null;
      el.innerHTML = "";
    };

    const cleanupAll = () => {
      cancelled = true;
      if (intervalId != null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
      teardownWidget();
    };

    const mount = () => {
      const api = g();
      if (!api || typeof api.render !== "function" || cancelled) return;
      teardownWidget();
      try {
        captchaWidgetId.current = api.render(el, { sitekey: RECAPTCHA_SITEKEY });
      } catch {
        captchaWidgetId.current = null;
      }
    };

    if (g()?.render) {
      mount();
    } else {
      let tick = 0;
      intervalId = window.setInterval(() => {
        tick += 1;
        if (tick >= CAPTCHA_POLL_MAX_TICKS) {
          if (intervalId != null) window.clearInterval(intervalId);
          intervalId = null;
          if (!cancelled) setMsg(tRef.current("forgotPassword.captchaLoadFailed"));
          return;
        }
        if (g()?.render) {
          if (intervalId != null) window.clearInterval(intervalId);
          intervalId = null;
          mount();
        }
      }, 100);
    }

    return cleanupAll;
  }, [step, captchaHostNonce]);

  async function onSendCode(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setIsSuccess(false);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setMsg(t("validation.emailRequired"));
      return;
    }
    if (!EMAIL_RE.test(trimmed)) {
      setMsg(t("validation.emailInvalid"));
      return;
    }

    let captchaToken = "";
    try {
      const api = (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;
      const wid = captchaWidgetId.current;
      captchaToken =
        typeof api?.getResponse === "function"
          ? api.getResponse(wid === null ? undefined : wid) || ""
          : "";
      if (typeof captchaToken !== "string") captchaToken = "";
    } catch {
      captchaToken = "";
    }

    setLoading(true);
    try {
      await forgotPasswordApi(trimmed, captchaToken);
      setEmail(trimmed);
      setStep("reset");
      setCode("");
      setNewPassword("");
      setConfirmPassword("");
      setIsSuccess(true);
      setMsg(t("forgotPassword.checkEmail"));
    } catch (err: unknown) {
      setMsg(apiErrorMessage(err, t));
    } finally {
      setLoading(false);
      try {
        const api = (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;
        const wid = captchaWidgetId.current;
        if (typeof api?.reset === "function") api.reset(wid === null ? undefined : wid);
      } catch {
        /* ignore */
      }
    }
  }

  async function onReset(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setIsSuccess(false);
    const trimmedEmail = email.trim().toLowerCase();
    const c = code.trim();
    if (c.length !== 6 || !/^\d+$/.test(c)) {
      setMsg(t("login.invalidOrExpiredCode"));
      return;
    }
    const pwdErr = validatePassword(newPassword);
    if (pwdErr) {
      setMsg(t(`validation.${pwdErr}`));
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg(t("validation.confirmPasswordMismatch"));
      return;
    }

    setLoading(true);
    try {
      await resetPasswordApi(trimmedEmail, c, newPassword);
      setStep("done");
      setIsSuccess(true);
      setMsg(t("forgotPassword.success"));
    } catch (err: unknown) {
      setMsg(apiErrorMessage(err, t));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="authCard authCardWide">
      <h1 className="pageTitle" style={{ textAlign: "center" }}>
        {t("forgotPassword.title")}
      </h1>

      {step === "email" && (
        <>
          <p className="pageSubtitle" style={{ textAlign: "center", marginBottom: 20 }}>
            {t("forgotPassword.subtitle")}
          </p>
          <form onSubmit={onSendCode} noValidate>
            <div className="formGroup">
              <label className="formLabel" htmlFor="fp-email">
                {t("forgotPassword.email")}
              </label>
              <input
                id="fp-email"
                type="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>
            <div ref={onCaptchaHostRef} style={{ marginTop: 15, marginBottom: 15 }} />
            <button type="submit" className="btn btnPrimary" style={{ width: "100%" }} disabled={loading}>
              {loading ? t("forgotPassword.sending") : t("forgotPassword.submitEmail")}
            </button>
          </form>
        </>
      )}

      {step === "reset" && (
        <>
          <p className="pageSubtitle" style={{ textAlign: "center", marginBottom: 16 }}>
            {t("forgotPassword.step2Subtitle")}
          </p>
          <p className="small" style={{ textAlign: "center", marginBottom: 16, opacity: 0.9 }}>
            {email}
          </p>
          <form onSubmit={onReset} noValidate>
            <div className="formGroup">
              <label className="formLabel" htmlFor="fp-code">
                {t("forgotPassword.code")}
              </label>
              <input
                id="fp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className="input"
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </div>
            <div className="formGroup">
              <label className="formLabel" htmlFor="fp-new">
                {t("forgotPassword.newPassword")}
              </label>
              <input
                id="fp-new"
                type="password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
              />
            </div>
            <div className="formGroup">
              <label className="formLabel" htmlFor="fp-confirm">
                {t("forgotPassword.confirmPassword")}
              </label>
              <input
                id="fp-confirm"
                type="password"
                className="input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
              />
            </div>
            <button type="submit" className="btn btnPrimary" style={{ width: "100%", marginBottom: 12 }} disabled={loading}>
              {loading ? t("forgotPassword.resetting") : t("forgotPassword.resetSubmit")}
            </button>
          </form>
          <p className="small" style={{ marginTop: 8 }}>
            {t("forgotPassword.resendHint")}
          </p>
          <button
            type="button"
            className="btnLink"
            style={{ marginTop: 8 }}
            onClick={() => {
              setStep("email");
              setMsg("");
              setIsSuccess(false);
              setCode("");
              setNewPassword("");
              setConfirmPassword("");
            }}
          >
            {t("forgotPassword.backToEmailStep")}
          </button>
        </>
      )}

      {step === "done" && (
        <p className="msgSuccess" style={{ textAlign: "center", marginTop: 16 }}>
          {t("forgotPassword.success")}
        </p>
      )}

      {msg && step !== "done" && (
        <>
          <p
            ref={msgRef}
            className={isSuccess ? "msgSuccess" : "err"}
            role="alert"
            style={{ marginTop: 16, fontSize: "0.9rem", textAlign: "center" }}
          >
            {msg}
          </p>
          {msg === t("login.timeout") && (
            <p className="small" style={{ marginTop: 8, color: "var(--text-secondary, #666)", textAlign: "center" }}>
              {t("login.timeoutHint")}
            </p>
          )}
        </>
      )}

      <p className="small" style={{ marginTop: 24, textAlign: "center" }}>
        {step === "done" ? (
          <button type="button" className="btnLink" onClick={() => nav("/login")}>
            {t("forgotPassword.backToLogin")}
          </button>
        ) : (
          <Link to="/login" className="btnLink">
            {t("forgotPassword.backToLogin")}
          </Link>
        )}
      </p>
    </div>
  );
}
