import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { loginApi } from "../api/api";
import { setAuth } from "../auth/auth";

export default function Login() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setLoading(true);
    const emailTrimmed = email.trim().toLowerCase();
    const passwordTrimmed = password.trim();
    if (!emailTrimmed) {
      setMsg(t("validation.emailRequired"));
      setLoading(false);
      return;
    }
    try {
      const data = await loginApi(emailTrimmed, passwordTrimmed);
      setAuth(data.access_token, data.role);
      if (data.role === "student") nav("/student");
      else if (data.role === "lecturer") nav("/lecturer");
      else nav("/admin");
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : t("login.submit") + " failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="authCard">
      <h1 className="pageTitle">{t("login.title")}</h1>
      <p className="pageSubtitle">{t("login.subtitle")}</p>
      <p className="small" style={{ marginBottom: 16 }}>
        {t("login.adminNote")}
      </p>

      <form onSubmit={onSubmit}>
        <div className="formGroup">
          <label className="formLabel" htmlFor="login-email">{t("login.email")}</label>
          <input
            id="login-email"
            type="email"
            className="input"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="formGroup">
          <label className="formLabel" htmlFor="login-password">{t("login.password")}</label>
          <input
            id="login-password"
            type="password"
            className="input"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btnPrimary" style={{ width: "100%", marginTop: 8 }} disabled={loading}>
          {loading ? t("login.signingIn") : t("login.submit")}
        </button>
      </form>

      {msg && <p className="err" style={{ marginTop: 16, fontSize: "0.9rem" }}>{msg}</p>}
      <p className="small" style={{ marginTop: 20 }}>
        {t("login.noAccount")} <Link to="/register">{t("login.registerLink")}</Link>
      </p>
    </div>
  );
}
