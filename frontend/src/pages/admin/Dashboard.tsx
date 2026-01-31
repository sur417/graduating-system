import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Card from "../../components/Card";
import {
  adminUsers,
  adminSubjects,
  adminStudents,
  adminCreateSubject,
  adminUpdateSubject,
  adminAddStudent,
} from "../../api/api";

const EMAIL_RE = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;

type UserRow = { id: number; name: string; email: string; role: string };
type SubjectRow = { id: number; name: string; lecturer_id: number | null; lecturer_email: string | null };
type StudentRow = { id: number; name: string; email: string };

export default function AdminDashboard() {
  const { t } = useTranslation();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectLecturerId, setNewSubjectLecturerId] = useState<number | "">("");
  const [subjectMsg, setSubjectMsg] = useState("");
  const [subjectLoading, setSubjectLoading] = useState(false);
  const [newStudentName, setNewStudentName] = useState("");
  const [newStudentEmail, setNewStudentEmail] = useState("");
  const [newStudentPassword, setNewStudentPassword] = useState("");
  const [studentMsg, setStudentMsg] = useState("");
  const [studentLoading, setStudentLoading] = useState(false);

  useEffect(() => {
    adminUsers()
      .then((data: unknown) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]));
  }, []);

  useEffect(() => {
    adminSubjects()
      .then((data: unknown) => setSubjects(Array.isArray(data) ? data : []))
      .catch(() => setSubjects([]));
  }, []);

  useEffect(() => {
    adminStudents()
      .then((data: unknown) => setStudents(Array.isArray(data) ? data : []))
      .catch(() => setStudents([]));
  }, []);

  const lecturers = users.filter((u) => u.role === "lecturer");

  async function createSubject(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubjectName.trim()) {
      setSubjectMsg(t("validation.nameRequired"));
      return;
    }
    setSubjectMsg("");
    setSubjectLoading(true);
    try {
      await adminCreateSubject(
        newSubjectName.trim(),
        newSubjectLecturerId === "" ? null : newSubjectLecturerId
      );
      setNewSubjectName("");
      setNewSubjectLecturerId("");
      const data = await adminSubjects();
      setSubjects(Array.isArray(data) ? data : []);
      setSubjectMsg(t("admin.subjectCreated"));
    } catch (err: unknown) {
      setSubjectMsg(err instanceof Error ? err.message : t("admin.studentAddFailed"));
    } finally {
      setSubjectLoading(false);
    }
  }

  async function onAddStudent(e: React.FormEvent) {
    e.preventDefault();
    const name = newStudentName.trim();
    const email = newStudentEmail.trim().toLowerCase();
    const password = newStudentPassword;

    if (!name) {
      setStudentMsg(t("validation.nameRequired"));
      return;
    }
    if (!email) {
      setStudentMsg(t("validation.emailRequired"));
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setStudentMsg(t("validation.emailInvalid"));
      return;
    }
    if (password.length < 4) {
      setStudentMsg(t("validation.passwordTooShort"));
      return;
    }

    setStudentMsg("");
    setStudentLoading(true);
    try {
      await adminAddStudent(name, email, password);
      setNewStudentName("");
      setNewStudentEmail("");
      setNewStudentPassword("");
      const data = await adminStudents();
      setStudents(Array.isArray(data) ? data : []);
      setStudentMsg(t("admin.studentAdded"));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      setStudentMsg(
        msg.toLowerCase().includes("already") ? t("admin.emailAlreadyRegistered") : msg || t("admin.studentAddFailed")
      );
    } finally {
      setStudentLoading(false);
    }
  }

  async function assignLecturer(subjectId: number, lecturerId: number | null) {
    try {
      await adminUpdateSubject(subjectId, { lecturer_id: lecturerId });
      const data = await adminSubjects();
      setSubjects(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    }
  }

  return (
    <div className="grid" style={{ gap: 28 }}>
      <div>
        <h1 className="pageTitle">{t("admin.dashboardTitle")}</h1>
        <p className="pageSubtitle">{t("admin.dashboardSubtitle")}</p>
      </div>

      <Card title={t("admin.users")} right={<span className="badge">{users.length} {t("admin.users").toLowerCase()}</span>}>
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("register.name")}</th>
                <th>{t("register.email")}</th>
                <th>{t("register.role")}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.id}</td>
                  <td>{u.name}</td>
                  <td className="small">{u.email}</td>
                  <td><span className="badge badgeMuted">{u.role}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={t("admin.students")} right={<span className="badge">{students.length}</span>}>
        <form onSubmit={onAddStudent} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("admin.newStudentName")}</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. John Doe"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                maxLength={200}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 180px" }}>
              <label className="formLabel">{t("admin.newStudentEmail")}</label>
              <input
                type="email"
                className="input"
                placeholder="student@example.com"
                value={newStudentEmail}
                onChange={(e) => setNewStudentEmail(e.target.value)}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("admin.newStudentPassword")}</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={newStudentPassword}
                onChange={(e) => setNewStudentPassword(e.target.value)}
                minLength={4}
              />
            </div>
            <button type="submit" className="btn btnPrimary" disabled={studentLoading}>
              {studentLoading ? t("admin.creatingStudent") : t("admin.createStudent")}
            </button>
          </div>
        </form>
        {studentMsg && (
          <p className={studentMsg === t("admin.studentAdded") ? "msgSuccess" : "err"} style={{ marginBottom: 12 }}>
            {studentMsg}
          </p>
        )}
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("register.name")}</th>
                <th>{t("register.email")}</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td>{s.name}</td>
                  <td className="small">{s.email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {students.length === 0 && (
          <p className="small">{t("admin.noStudents")}</p>
        )}
      </Card>

      <Card title={t("admin.subjects")} right={<span className="badge">{subjects.length}</span>}>
        <form onSubmit={createSubject} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 200px" }}>
              <label className="formLabel">{t("admin.newSubjectName")}</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Mathematics"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 180 }}>
              <label className="formLabel">{t("admin.assignLecturer")}</label>
              <select
                className="input"
                value={newSubjectLecturerId}
                onChange={(e) => setNewSubjectLecturerId(e.target.value === "" ? "" : Number(e.target.value))}
              >
                <option value="">{t("admin.noLecturer")}</option>
                {lecturers.map((l) => (
                  <option key={l.id} value={l.id}>{l.name} ({l.email})</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btnPrimary" disabled={subjectLoading}>
              {subjectLoading ? t("admin.creatingSubject") : t("admin.createSubject")}
            </button>
          </div>
        </form>
        {subjectMsg && (
          <p className={subjectMsg === t("admin.subjectCreated") ? "msgSuccess" : "err"} style={{ marginBottom: 12 }}>
            {subjectMsg}
          </p>
        )}
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("register.name")}</th>
                <th>{t("admin.lecturer")}</th>
                <th>{t("admin.assignLecturer")}</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td><strong>{s.name}</strong></td>
                  <td className="small">{s.lecturer_email ?? "—"}</td>
                  <td>
                    <select
                      className="input"
                      style={{ width: "auto", minWidth: 160 }}
                      value={s.lecturer_id ?? ""}
                      onChange={(e) =>
                        assignLecturer(
                          s.id,
                          e.target.value === "" ? null : Number(e.target.value)
                        )
                      }
                    >
                      <option value="">{t("admin.noLecturer")}</option>
                      {lecturers.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {subjects.length === 0 && (
          <p className="small">{t("admin.noSubjects")}</p>
        )}
      </Card>
    </div>
  );
}
