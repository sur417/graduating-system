import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { registerApi } from "../api/api";

const EMAIL_RE = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;

export default function Register() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setIsSuccess(false);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedName) {
      setMsg(t("validation.nameRequired"));
      return;
    }
    if (!trimmedEmail) {
      setMsg(t("validation.emailRequired"));
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setMsg(t("validation.emailInvalid"));
      return;
    }
    if (password.length < 4) {
      setMsg(t("validation.passwordTooShort"));
      return;
    }

    setLoading(true);
    try {
      await registerApi(trimmedName, trimmedEmail, password);
      setIsSuccess(true);
      setMsg(t("register.created"));
      nav("/login");
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : t("register.failed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="authCard">
      <h1 className="pageTitle">{t("register.title")}</h1>
      <p className="pageSubtitle">{t("register.subtitleStudent")}</p>
      <p className="small" style={{ marginBottom: 16 }}>
        {t("register.studentOnly")}
      </p>

      <form onSubmit={onSubmit}>
        <div className="formGroup">
          <label className="formLabel" htmlFor="reg-name">{t("register.name")}</label>
          <input
            id="reg-name"
            type="text"
            className="input"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={1}
            maxLength={200}
          />
        </div>
        <div className="formGroup">
          <label className="formLabel" htmlFor="reg-email">{t("register.email")}</label>
          <input
            id="reg-email"
            type="email"
            className="input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="formGroup">
          <label className="formLabel" htmlFor="reg-password">{t("register.password")}</label>
          <input
            id="reg-password"
            type="password"
            className="input"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={4}
          />
        </div>
        <button type="submit" className="btn btnPrimary" style={{ width: "100%", marginTop: 8 }} disabled={loading}>
          {loading ? t("register.creating") : t("register.submit")}
        </button>
      </form>

      {msg && <p className={isSuccess ? "msgSuccess" : "err"} style={{ marginTop: 16, fontSize: "0.9rem" }}>{msg}</p>}
      <p className="small" style={{ marginTop: 20 }}>
        {t("register.hasAccount")} <Link to="/login">{t("register.loginLink")}</Link>
      </p>
      <p className="small" style={{ marginTop: 8, opacity: 0.9 }}>
        {t("register.useLoginIfAdmin")}
      </p>
    </div>
  );
}
