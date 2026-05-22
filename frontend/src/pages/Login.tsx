import { useState, useRef, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { loginApi, verifyOtpApi, resendOtpApi } from "../api/api";
import { setAuth } from "../auth/auth";

export default function Login() {
  const { t } = useTranslation();
  const nav = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const [step, setStep] = useState<"login" | "otp">("login");
  const [emailForOtp, setEmailForOtp] = useState("");
  const [emailMasked, setEmailMasked] = useState("");
  const [otp, setOtp] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const msgRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (msg)
      msgRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
  }, [msg]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");

    const captchaContainer = document.querySelector(".g-recaptcha");
    const captchaWidgetRendered = !!captchaContainer?.querySelector("iframe");

    let captchaToken = "";
    try {
      const g = (window as any).grecaptcha;
      captchaToken = (typeof g?.getResponse === "function" ? g.getResponse() : "") || "";
      if (typeof captchaToken !== "string") captchaToken = "";
    } catch {
      captchaToken = "";
    }

    // In dev / on localhost, do not block on captcha. The site key may not be
    // registered for localhost (widget renders an error iframe and never returns
    // a token), and backend ALLOW_EMPTY_CAPTCHA=1 already permits empty tokens.
    const host = (typeof window !== "undefined" ? window.location.hostname : "") || "";
    const isLocalHost =
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.endsWith(".localhost");
    const skipCaptchaGate = import.meta.env.DEV || isLocalHost;

    if (!skipCaptchaGate && captchaWidgetRendered && !captchaToken.trim()) {
      setMsg(t("login.captchaRequired"));
      return;
    }

    const emailTrimmed = email.trim().toLowerCase();
    const passwordTrimmed = password.trim();
    if (!emailTrimmed) {
      setMsg(t("validation.emailRequired"));
      return;
    }
    if (!passwordTrimmed) {
      setMsg(t("validation.passwordRequired"));
      return;
    }

    const effectiveCaptchaToken = skipCaptchaGate ? "" : captchaToken;
    const effectiveCaptchaRendered = skipCaptchaGate ? false : captchaWidgetRendered;

    setLoading(true);
    try {
      const data = await loginApi(emailTrimmed, passwordTrimmed, effectiveCaptchaToken, effectiveCaptchaRendered);

      if ("requires_otp" in data && data.requires_otp) {
        setEmailForOtp(emailTrimmed);
        setEmailMasked(data.email_masked);
        setStep("otp");
        setOtp("");
        setMsg("");
      } else if ("access_token" in data) {
        setAuth(data.access_token, data.role);
        if (data.role === "student") nav("/student");
        else if (data.role === "lecturer") nav("/lecturer");
        else if (data.role === "committee") nav("/committee");
        else nav("/admin");
      }
    } catch (err: unknown) {
      const rawMessage =
        err instanceof Error ? err.message : typeof err === "string" ? err : t("login.submit") + " failed";
      const message =
        rawMessage === "LOGIN_TIMEOUT"
          ? t("login.timeout")
          : rawMessage === "FETCH_NETWORK" || rawMessage === "Failed to fetch"
            ? t("login.fetchNetwork")
            : rawMessage;
      setMsg(message);
    } finally {
      setLoading(false);
      try {
        const g = (window as unknown as { grecaptcha?: { reset?: (id?: number) => void } }).grecaptcha;
        if (typeof g?.reset === "function") g.reset();
      } catch {
        /* v2 throws "No reCAPTCHA clients exist" if implicit widget never mounted */
      }
    }
  }

  async function onVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (!otp.trim()) {
      setMsg(t("login.invalidOrExpiredCode"));
      return;
    }
    setLoading(true);
    try {
      const data = await verifyOtpApi(emailForOtp, otp.trim());
      setAuth(data.access_token, data.role);
      if (data.role === "student") nav("/student");
      else if (data.role === "lecturer") nav("/lecturer");
      else if (data.role === "committee") nav("/committee");
      else nav("/admin");
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : typeof err === "string" ? err : "";
      const message =
        raw === "FETCH_NETWORK" || raw === "Failed to fetch"
          ? t("login.fetchNetwork")
          : raw || t("login.invalidOrExpiredCode");
      setMsg(message);
    } finally {
      setLoading(false);
    }
  }

  async function onResendOtp() {
    if (resendCooldown > 0) return;
    setMsg("");
    setLoading(true);
    try {
      await resendOtpApi(emailForOtp);
      setResendCooldown(60);
      setMsg("");
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : String(err);
      setMsg(raw === "FETCH_NETWORK" || raw === "Failed to fetch" ? t("login.fetchNetwork") : raw);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="loginPage">

      <div className="loginHero">
        <h1 className="loginHeroTitle">{t("nav.gradingSystem")}</h1>
        <p className="loginHeroSub">{t("login.welcome")}</p>
      </div>

      <div className="loginInfoBox">
        <p className="loginInfoTitle">{t("login.whoCanSignIn")}</p>

        <div className="loginRoles">

          <div className="loginRole loginRoleStudent">
            <div className="loginRoleIcon">📚</div>
            <strong>{t("login.roleStudent")}</strong>
            <span>{t("login.roleStudentDesc")}</span>
          </div>

          <div className="loginRole loginRoleLecturer">
            <div className="loginRoleIcon">👩‍🏫</div>
            <strong>{t("login.roleLecturer")}</strong>
            <span>{t("login.roleLecturerDesc")}</span>
          </div>

          <div className="loginRole loginRoleAdmin">
            <div className="loginRoleIcon">⚙️</div>
            <strong>{t("login.roleAdmin")}</strong>
            <span>{t("login.roleAdminDesc")}</span>
          </div>

        </div>
      </div>

      <div className="loginCard">

        {step === "login" ? (
          <>
            <h2 className="loginCardTitle">{t("login.title")}</h2>
            <p className="loginCardSub">{t("login.subtitle")}</p>
            <p className="loginNote">{t("login.adminNote")}</p>

            <form onSubmit={onSubmit}>
              <div className="formGroup">
                <label className="formLabel">{t("login.email")}</label>
                <input
                  type="email"
                  className="input"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
              </div>
              <div className="formGroup">
                <label className="formLabel">{t("login.password")}</label>
                <input
                  type="password"
                  className="input"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <p className="small" style={{ marginTop: 8, marginBottom: 0 }}>
                  <Link to="/forgot-password" className="btnLink">
                    {t("login.forgotPassword")}
                  </Link>
                </p>
              </div>
              <div
                className="g-recaptcha"
                data-sitekey="6Lfs_XosAAAAABBK7pvtTd5IG_IQ9dhlOsbkRxMk"
                style={{ marginTop: "15px", marginBottom: "15px" }}
              />
              <button
                type="submit"
                className="btn btnPrimary"
                style={{ width: "100%" }}
                disabled={loading}
              >
                {loading ? t("login.signingIn") : t("login.submit")}
              </button>
            </form>
          </>
        ) : (
          <>
            <h2 className="loginCardTitle">{t("login.otpTitle")}</h2>
            <p className="loginCardSub" style={{ marginBottom: 16 }}>
              {t("login.otpInstruction", { email_masked: emailMasked })}
            </p>
            <form onSubmit={onVerifyOtp}>
              <div className="formGroup">
                <label className="formLabel">{t("login.otpPlaceholder")}</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  className="input"
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                />
              </div>
              <button
                type="submit"
                className="btn btnPrimary"
                style={{ width: "100%", marginBottom: 12 }}
                disabled={loading}
              >
                {loading ? t("login.signingIn") : t("login.verifyOtp")}
              </button>
            </form>
            <p className="small" style={{ marginTop: 8, marginBottom: 4 }}>
              {t("login.resendOtp")}{" "}
              {resendCooldown > 0 ? (
                <span>{t("login.resendOtpIn", { count: resendCooldown })}</span>
              ) : (
                <button
                  type="button"
                  className="btnLink"
                  onClick={onResendOtp}
                  disabled={loading}
                >
                  {t("login.resendOtpButton")}
                </button>
              )}
            </p>
            <button
              type="button"
              className="btnLink"
              style={{ marginTop: 8 }}
              onClick={() => { setStep("login"); setMsg(""); setOtp(""); }}
            >
              {t("login.backToLogin")}
            </button>
          </>
        )}

        {msg && (
          <>
            <p ref={msgRef} className="err" role="alert" style={{ marginTop: 16 }}>
              {msg}
            </p>
            {msg === t("login.timeout") && (
              <p className="small" style={{ marginTop: 8, color: "var(--text-secondary, #666)" }}>
                {t("login.timeoutHint")}
              </p>
            )}
          </>
        )}
      </div>

      <p className="loginRegisterLink">
        {t("login.noAccount")}
        <Link to="/register">
          {t("login.registerLink")}
        </Link>
      </p>

    </div>
  );
}