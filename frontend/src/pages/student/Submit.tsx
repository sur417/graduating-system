import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { submitAssignment, studentSubjects } from "../../api/api";

type Subject = {
  id: number;
  name: string;
  work_kind?: string;
  committee_members?: Array<{ name: string }>;
  first_tokosavorum_at?: string | null;
  second_tokosavorum_at?: string | null;
  third_tokosavorum_at?: string | null;
  defense_deadline_at?: string | null;
};

function formatWhen(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(locale || "hy-AM", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

export default function Submit() {
  const { t, i18n } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const loadSubjects = useCallback(() => {
    studentSubjects()
      .then((data: unknown) => setSubjects(Array.isArray(data) ? data : []))
      .catch(() => setSubjects([]));
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  const selected = subjectId === "" ? null : subjects.find((s) => s.id === Number(subjectId)) ?? null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setMsg(t("student.submitErrChooseFile"));
      return;
    }
    setMsg("");
    setLoading(true);
    try {
      await submitAssignment(file, subjectId === "" ? undefined : Number(subjectId));
      setMsg(t("student.submitMsgUploaded"));
      setFile(null);
      setSubjectId("");
      loadSubjects();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : t("student.submitErrUploadFailed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cardPanel">
      <h1 className="pageTitle">{t("student.submitPageTitle")}</h1>
      <p className="pageSubtitle">{t("student.submitPageSubtitle")}</p>

      <form onSubmit={onSubmit}>
        <div className="formGroup">
          <label className="formLabel">{t("student.submitSubjectLabel")}</label>
          <select
            className="input"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value === "" ? "" : Number(e.target.value))}
          >
            <option value="">{t("student.submitSubjectPlaceholder")}</option>
            {subjects.map((s) => {
              const kind = s.work_kind === "course" ? t("admin.workKindCourse") : t("admin.workKindGraduation");
              return (
                <option key={s.id} value={s.id}>
                  {s.name} ({kind})
                </option>
              );
            })}
          </select>
        </div>

        {selected && (
          <div className="formGroup">
            <div className="cardPanel" style={{ padding: 14, background: "var(--panel)" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
                <strong>{t("student.submitInfoTitle")}</strong>
                <span className="badge badgeMuted">
                  {selected.work_kind === "course" ? t("admin.workKindCourse") : t("admin.workKindGraduation")}
                </span>
              </div>
              <div className="small" style={{ marginTop: 10, color: "var(--muted)", lineHeight: 1.55 }}>
                <div>
                  <strong style={{ color: "var(--text)" }}>{t("student.firstTokosavorum")}:</strong>{" "}
                  {formatWhen(selected.first_tokosavorum_at ?? null, i18n.language)}
                </div>
                <div style={{ marginTop: 4 }}>
                  <strong style={{ color: "var(--text)" }}>{t("student.secondTokosavorum")}:</strong>{" "}
                  {formatWhen(selected.second_tokosavorum_at ?? null, i18n.language)}
                </div>
                <div style={{ marginTop: 4 }}>
                  <strong style={{ color: "var(--text)" }}>{t("student.thirdTokosavorum")}:</strong>{" "}
                  {formatWhen(selected.third_tokosavorum_at ?? null, i18n.language)}
                </div>
                <div style={{ marginTop: 4 }}>
                  <strong style={{ color: "var(--text)" }}>{t("student.defenseDeadline")}:</strong>{" "}
                  {formatWhen(selected.defense_deadline_at ?? null, i18n.language)}
                </div>
                <div style={{ marginTop: 8 }}>
                  <strong style={{ color: "var(--text)" }}>{t("student.committeeMembers")}:</strong>{" "}
                  {(selected.committee_members ?? []).length
                    ? (selected.committee_members ?? []).map((m) => m.name).join(", ")
                    : "—"}
                </div>
                <div style={{ marginTop: 8 }}>
                  <span className="badge badgeSuccess">{t("student.submitBeforeDeadlineHint")}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="formGroup">
          <label className="formLabel">{t("student.submitFileLabel")}</label>
          <input
            type="file"
            accept=".pdf,application/pdf"
            className="input"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <button type="submit" className="btn btnPrimary" disabled={loading}>
          {loading ? t("student.submitButtonLoading") : t("student.submitButton")}
        </button>
      </form>

      {msg && (
        <p className={msg === t("student.submitMsgUploaded") ? "msgSuccess" : "err"} style={{ marginTop: 16 }}>
          {msg}
        </p>
      )}
    </div>
  );
}
