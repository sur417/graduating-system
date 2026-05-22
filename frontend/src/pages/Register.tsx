import { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  registerApi,
  verifyOtpApi,
  resendOtpApi,
  registrationFaculties,
  registrationDepartments,
  registrationStudentGroups,
} from "../api/api";
import { setAuth } from "../auth/auth";

const EMAIL_RE = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;

function validatePassword(pwd: string): string | null {
  if (pwd.length < 8) return "passwordMinLength";
  if (!/[A-Z]/.test(pwd)) return "passwordMustHaveUppercase";
  if (!/[a-z]/.test(pwd)) return "passwordMustHaveLowercase";
  return null;
}

function focusField(ref: React.RefObject<HTMLElement | null>) {
  requestAnimationFrame(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

export default function Register() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const msgRef = useRef<HTMLParagraphElement>(null);
  const refFirstName = useRef<HTMLInputElement>(null);
  const refLastName = useRef<HTMLInputElement>(null);
  const refEmail = useRef<HTMLInputElement>(null);
  const refPassword = useRef<HTMLInputElement>(null);
  const refConfirm = useRef<HTMLInputElement>(null);
  const refOtp = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<"form" | "otp">("form");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [faculties, setFaculties] = useState<{ id: number; name: string }[]>([]);
  const [departments, setDepartments] = useState<{ id: number; name: string; faculty_id: number }[]>([]);
  const [groups, setGroups] = useState<{ id: number; code: string; department_id: number }[]>([]);
  const [facultyId, setFacultyId] = useState<number | "">("");
  const [departmentId, setDepartmentId] = useState<number | "">("");
  const [groupId, setGroupId] = useState<number | "">("");

  const [emailForOtp, setEmailForOtp] = useState("");
  const [emailMasked, setEmailMasked] = useState("");
  const [otp, setOtp] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const [msg, setMsg] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (msg)
      msgRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [msg]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setInterval(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  useEffect(() => {
    if (step === "otp") focusField(refOtp);
  }, [step]);

  useEffect(() => {
    registrationFaculties()
      .then((data: unknown) => setFaculties(Array.isArray(data) ? (data as { id: number; name: string }[]) : []))
      .catch(() => setFaculties([]));
  }, []);

  useEffect(() => {
    if (facultyId === "") {
      setDepartments([]);
      setDepartmentId("");
      setGroups([]);
      setGroupId("");
      return;
    }
    registrationDepartments(facultyId)
      .then((data: unknown) =>
        setDepartments(Array.isArray(data) ? (data as { id: number; name: string; faculty_id: number }[]) : [])
      )
      .catch(() => setDepartments([]));
    setDepartmentId("");
    setGroups([]);
    setGroupId("");
  }, [facultyId]);

  useEffect(() => {
    if (departmentId === "") {
      setGroups([]);
      setGroupId("");
      return;
    }
    registrationStudentGroups(departmentId)
      .then((data: unknown) =>
        setGroups(Array.isArray(data) ? (data as { id: number; code: string; department_id: number }[]) : [])
      )
      .catch(() => setGroups([]));
    setGroupId("");
  }, [departmentId]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setIsSuccess(false);

    const fn = firstName.trim();
    const ln = lastName.trim();
    const fullName = `${fn} ${ln}`.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!fn) {
      setMsg(t("register.firstNameRequired"));
      focusField(refFirstName);
      return;
    }
    if (!ln) {
      setMsg(t("register.lastNameRequired"));
      focusField(refLastName);
      return;
    }
    if (!trimmedEmail) {
      setMsg(t("validation.emailRequired"));
      focusField(refEmail);
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setMsg(t("validation.emailInvalid"));
      focusField(refEmail);
      return;
    }
    const pwdError = validatePassword(password);
    if (pwdError) {
      setMsg(t(`validation.${pwdError}`));
      focusField(refPassword);
      return;
    }
    if (password !== confirmPassword) {
      setMsg(t("validation.confirmPasswordMismatch"));
      focusField(refConfirm);
      return;
    }
    if (groupId === "") {
      setMsg(t("register.groupRequired"));
      return;
    }

    setLoading(true);
    try {
      const data = await registerApi(fullName, trimmedEmail, password, {
        phone: phone.trim() || undefined,
        group_id: groupId,
      });

      if ("requires_otp" in data && data.requires_otp) {
        setEmailForOtp(trimmedEmail);
        setEmailMasked(data.email_masked);
        setStep("otp");
        setOtp("");
        setMsg("");
      } else {
        setIsSuccess(true);
        setMsg(t("register.created"));
        nav("/login");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : t("register.failed");
      if (typeof message === "string" && message.toLowerCase().includes("already registered")) {
        setMsg(t("validation.emailAlreadyRegistered"));
      } else {
        setMsg(message);
      }
    } finally {
      setLoading(false);
    }
  }

  async function onVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (!otp.trim()) {
      setMsg(t("register.otpRequired"));
      focusField(refOtp);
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
      const message =
        err instanceof Error ? err.message : typeof err === "string" ? err : t("login.invalidOrExpiredCode");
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
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`authCard authCardWide`}>
      {step === "form" ? (
        <>
          <h1 className="pageTitle" style={{ textAlign: "center" }}>
            {t("register.title")}
          </h1>
          <p className="pageSubtitle" style={{ textAlign: "center", marginBottom: 8 }}>
            {t("register.heroSubtitle")}
          </p>
          <p className="small" style={{ marginBottom: 20, textAlign: "center" }}>
            {t("register.studentOnly")}
          </p>

          <form onSubmit={onSubmit} noValidate>
            <div className="registerGrid">
              {/* Left column: email, password, confirm, first name */}
              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-email">
                  {t("register.email")}
                </label>
                <input
                  ref={refEmail}
                  id="reg-email"
                  type="email"
                  className="input"
                  placeholder={t("register.placeholderEmail")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-lastname">
                  {t("register.lastName")}
                </label>
                <input
                  ref={refLastName}
                  id="reg-lastname"
                  type="text"
                  className="input"
                  placeholder={t("register.placeholderLastName")}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  autoComplete="family-name"
                  required
                  maxLength={120}
                />
              </div>

              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-password">
                  {t("register.password")}
                </label>
                <input
                  ref={refPassword}
                  id="reg-password"
                  type="password"
                  className="input"
                  placeholder={t("register.placeholderPassword")}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  minLength={8}
                />
              </div>
              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-phone">
                  {t("register.phone")}
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  className="input"
                  placeholder={t("register.placeholderPhone")}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  maxLength={50}
                />
              </div>

              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-confirm-password">
                  {t("register.confirmPassword")}
                </label>
                <input
                  ref={refConfirm}
                  id="reg-confirm-password"
                  type="password"
                  className="input"
                  placeholder={t("register.placeholderConfirmPassword")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  minLength={8}
                />
              </div>
              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-faculty">
                  {t("admin.faculty")}
                </label>
                <select
                  id="reg-faculty"
                  className="input"
                  value={facultyId}
                  onChange={(e) => setFacultyId(e.target.value === "" ? "" : Number(e.target.value))}
                  required
                >
                  <option value="">{t("admin.selectFaculty")}</option>
                  {faculties.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-department">
                  {t("admin.department")}
                </label>
                <select
                  id="reg-department"
                  className="input"
                  value={departmentId}
                  disabled={facultyId === ""}
                  onChange={(e) => setDepartmentId(e.target.value === "" ? "" : Number(e.target.value))}
                  required
                >
                  <option value="">{t("admin.selectDepartment")}</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-group">
                  {t("register.group")}
                </label>
                <select
                  id="reg-group"
                  className="input"
                  value={groupId}
                  disabled={departmentId === ""}
                  onChange={(e) => setGroupId(e.target.value === "" ? "" : Number(e.target.value))}
                  required
                >
                  <option value="">{t("admin.selectGroup")}</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.code}</option>
                  ))}
                </select>
              </div>

              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-firstname">
                  {t("register.firstName")}
                </label>
                <input
                  ref={refFirstName}
                  id="reg-firstname"
                  type="text"
                  className="input"
                  placeholder={t("register.placeholderFirstName")}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  autoComplete="given-name"
                  required
                  maxLength={120}
                />
              </div>
              <div className="formGroup">
                <label className="formLabel" htmlFor="reg-role">
                  {t("register.role")}
                </label>
                <select id="reg-role" className="input" value="student" disabled aria-readonly>
                  <option value="student">{t("register.roleStudent")}</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="btn btnPrimary registerFullRow"
              style={{ width: "100%", marginTop: 20 }}
              disabled={loading}
            >
              {loading ? t("register.creating") : t("register.submit")}
            </button>
          </form>
        </>
      ) : (
        <>
          <h1 className="pageTitle" style={{ textAlign: "center" }}>
            {t("register.otpTitle")}
          </h1>
          <p className="pageSubtitle" style={{ textAlign: "center", marginBottom: 16 }}>
            {t("register.otpInstruction", { email_masked: emailMasked })}
          </p>
          <form onSubmit={onVerifyOtp}>
            <div className="formGroup">
              <label className="formLabel" htmlFor="reg-otp">
                {t("login.otpPlaceholder")}
              </label>
              <input
                ref={refOtp}
                id="reg-otp"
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
            <button type="submit" className="btn btnPrimary" style={{ width: "100%", marginBottom: 12 }} disabled={loading}>
              {loading ? t("register.verifying") : t("register.verifyOtp")}
            </button>
          </form>
          <p className="small" style={{ marginTop: 8, marginBottom: 4 }}>
            {t("login.resendOtp")}{" "}
            {resendCooldown > 0 ? (
              <span>{t("login.resendOtpIn", { count: resendCooldown })}</span>
            ) : (
              <button type="button" className="btnLink" onClick={onResendOtp} disabled={loading}>
                {t("login.resendOtpButton")}
              </button>
            )}
          </p>
          <button
            type="button"
            className="btnLink"
            style={{ marginTop: 8 }}
            onClick={() => {
              setStep("form");
              setMsg("");
              setOtp("");
            }}
          >
            {t("register.backToForm")}
          </button>
        </>
      )}

      {msg && (
        <p
          ref={msgRef}
          className={isSuccess ? "msgSuccess" : "err"}
          style={{ marginTop: 16, fontSize: "0.9rem", textAlign: "center" }}
        >
          {msg}
        </p>
      )}

      {step === "form" && (
        <>
          <p className="small" style={{ marginTop: 20, textAlign: "center" }}>
            {t("register.hasAccount")} <Link to="/login">{t("register.loginLink")}</Link>
          </p>
          <p className="small" style={{ marginTop: 8, opacity: 0.9, textAlign: "center" }}>
            {t("register.useLoginIfAdmin")}
          </p>
        </>
      )}
    </div>
  );
}
