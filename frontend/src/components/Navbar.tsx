import { Link, useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getRole, getToken, logout } from "../auth/auth";

const LANGUAGES = [
  { code: "en", labelKey: "common.en" },
  { code: "ru", labelKey: "common.ru" },
  { code: "hy", labelKey: "common.hy" },
] as const;

export default function Navbar() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const location = useLocation();
  const token = getToken();
  const role = getRole();

  function isActive(path: string) {
    return location.pathname === path || location.pathname.startsWith(path + "/");
  }

  return (
    <header className="cardPanel" style={{ marginBottom: 0, borderRadius: "0", borderLeft: "none", borderRight: "none", borderTop: "none" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12, minHeight: 56 }}>
        <Link to="/" style={{ color: "var(--text)", textDecoration: "none", fontWeight: 700, fontSize: "1.1rem" }}>
          {t("nav.gradingSystem")}
        </Link>

        <nav className="navLinks">
          {/* Language switcher */}
          <span className="badge" style={{ marginRight: 4 }}>{t("common.language")}:</span>
          {LANGUAGES.map(({ code, labelKey }) => (
            <button
              key={code}
              type="button"
              className={i18n.language?.startsWith(code) ? "active" : ""}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: "8px 10px",
                borderRadius: "var(--radius)",
                fontSize: "0.9rem",
                color: i18n.language?.startsWith(code) ? "var(--brand2)" : "var(--muted)",
                fontWeight: i18n.language?.startsWith(code) ? 600 : 400,
              }}
              onClick={() => i18n.changeLanguage(code)}
              title={t(labelKey)}
            >
              {code.toUpperCase()}
            </button>
          ))}

          {!token ? (
            <>
              <Link to="/login" className={isActive("/login") ? "active" : ""}>{t("nav.login")}</Link>
              <Link to="/register" className={isActive("/register") ? "active" : ""}>{t("nav.register")}</Link>
            </>
          ) : (
            <>
              {role === "student" && (
                <>
                  <Link to="/student" className={isActive("/student") && location.pathname === "/student" ? "active" : ""}>{t("nav.dashboard")}</Link>
                  <Link to="/student/submit" className={isActive("/student/submit") ? "active" : ""}>{t("nav.submit")}</Link>
                  <Link to="/student/submissions" className={isActive("/student/submissions") ? "active" : ""}>{t("nav.submissions")}</Link>
                  <Link to="/student/grades" className={isActive("/student/grades") ? "active" : ""}>{t("nav.grades")}</Link>
                  <Link to="/student/subjects" className={isActive("/student/subjects") ? "active" : ""}>{t("nav.subjects")}</Link>
                </>
              )}
              {role === "lecturer" && (
                <>
                  <Link to="/lecturer" className={isActive("/lecturer") && location.pathname === "/lecturer" ? "active" : ""}>{t("nav.dashboard")}</Link>
                  <Link to="/lecturer/submissions" className={isActive("/lecturer/submissions") ? "active" : ""}>{t("nav.submissions")}</Link>
                  <Link to="/lecturer/grade" className={isActive("/lecturer/grade") ? "active" : ""}>{t("nav.grade")}</Link>
                </>
              )}
              {role === "admin" && (
                <>
                  <Link to="/admin" className={isActive("/admin") && location.pathname === "/admin" ? "active" : ""}>{t("nav.dashboard")}</Link>
                </>
              )}
              <span className="badge" style={{ marginLeft: 8 }}>{role}</span>
              <button
                type="button"
                className="btn btnSm btnDanger"
                onClick={() => { logout(); nav("/login"); }}
              >
                {t("nav.logout")}
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
