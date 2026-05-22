import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { gradeSubmissionApi, lecturerEditMyGrade, lecturerSubmissions } from "../../api/api";

type SubRow = {
  id: number;
  status: string;
  subject_name?: string;
  filename?: string;
  can_add_review?: boolean;
  my_review_score?: number | null;
  my_review_comment?: string | null;
  my_review_edited_at?: string | null;
  can_edit_my_review?: boolean;
};

export default function GradeSubmission() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const submissionIdFromUrl = searchParams.get("submission_id");

  const [submissions, setSubmissions] = useState<SubRow[]>([]);
  const [submissionId, setSubmissionId] = useState(submissionIdFromUrl ? Number(submissionIdFromUrl) : 0);
  const [grade, setGrade] = useState(85);
  const [comment, setComment] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);

  function loadSubmissions() {
    return lecturerSubmissions()
      .then((data: unknown) => setSubmissions(Array.isArray(data) ? (data as SubRow[]) : []))
      .catch(() => setSubmissions([]));
  }

  useEffect(() => {
    void loadSubmissions();
  }, []);

  useEffect(() => {
    if (submissionIdFromUrl) setSubmissionId(Number(submissionIdFromUrl));
  }, [submissionIdFromUrl]);

  useEffect(() => {
    setEditing(false);
    setMsg("");
  }, [submissionId]);

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    if (!submissionId) {
      setMsg(t("lecturer.errSelectSubmission"));
      return;
    }
    const gradable = submissions.find(
      (s) => s.id === submissionId && (s.status !== "graded" || s.can_add_review)
    );
    if (!gradable) {
      setMsg(t("lecturer.errNotOpenForReview"));
      return;
    }
    setMsg("");
    setLoading(true);
    try {
      await gradeSubmissionApi(submissionId, grade, comment);
      setMsg(t("lecturer.msgGradeSaved"));
      setComment("");
      await loadSubmissions();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : t("lecturer.errGenericFail"));
    } finally {
      setLoading(false);
    }
  }

  async function onSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!submissionId) return;
    setMsg("");
    setLoading(true);
    try {
      await lecturerEditMyGrade(submissionId, grade, comment);
      setMsg(t("lecturer.msgGradeEdited"));
      setEditing(false);
      await loadSubmissions();
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : t("lecturer.errGenericFail"));
    } finally {
      setLoading(false);
    }
  }

  function startEditing(s: SubRow) {
    setGrade(typeof s.my_review_score === "number" ? s.my_review_score : 85);
    setComment(s.my_review_comment ?? "");
    setEditing(true);
    setMsg("");
  }

  function cancelEditing() {
    setEditing(false);
    setComment("");
    setMsg("");
  }

  const canGradeList = submissions.filter((s) => s.status !== "graded" || s.can_add_review);
  const selectOptions = (() => {
    const m = new Map(canGradeList.map((s) => [s.id, s]));
    const extra = submissions.find((s) => s.id === submissionId && !m.has(s.id));
    if (extra) m.set(extra.id, extra);
    return [...m.values()];
  })();
  const selected = submissions.find((s) => s.id === submissionId);
  const selectedGradable = submissions.find(
    (s) => s.id === submissionId && (s.status !== "graded" || s.can_add_review)
  );
  const alreadyGraded =
    selected && typeof selected.my_review_score === "number" ? selected.my_review_score : null;
  const canEdit = !!(selected && selected.can_edit_my_review);
  const alreadyEdited = !!(selected && selected.my_review_edited_at);

  return (
    <div className="cardPanel">
      <h1 className="pageTitle">{t("lecturer.gradeSubmissionTitle")}</h1>
      <p className="pageSubtitle">{t("lecturer.gradeSubmissionDesc")}</p>

      <form onSubmit={editing ? onSaveEdit : onSend}>
        <div className="formGroup">
          <label className="formLabel">{t("lecturer.gradeSelectLabel")}</label>
          <select
            className="input"
            value={submissionId || ""}
            onChange={(e) => setSubmissionId(Number(e.target.value))}
          >
            <option value="">{t("lecturer.gradeSelectPlaceholder")}</option>
            {selectOptions.map((s) => (
              <option key={s.id} value={s.id}>
                #{s.id} {s.subject_name ? ` · ${s.subject_name}` : ""} {s.filename ? ` · ${s.filename}` : ""}
              </option>
            ))}
            {selectOptions.length === 0 && (
              <option value="" disabled>
                {t("lecturer.gradeNoPending")}
              </option>
            )}
          </select>
          {selected && (
            <p className="small" style={{ marginTop: 6 }}>
              {t("lecturer.gradeSubjectFileLine", {
                subject: selected.subject_name ?? "—",
                file: selected.filename ?? "—",
              })}
            </p>
          )}
          {alreadyGraded != null && !editing && (
            <p
              className="small"
              style={{
                marginTop: 8,
                padding: "8px 12px",
                borderRadius: 8,
                background: "var(--panel)",
                border: "1px solid var(--border)",
              }}
            >
              {t("lecturer.gradeAlreadyGraded", { score: alreadyGraded })}{" "}
              {alreadyEdited
                ? t("lecturer.gradeAlreadyEditedHint")
                : canEdit
                ? t("lecturer.gradeEditOnceHint")
                : ""}
            </p>
          )}
        </div>
        <div className="formGroup">
          <label className="formLabel">{t("lecturer.gradeScoreLabel")}</label>
          <input
            type="number"
            min={0}
            max={100}
            className="input"
            value={grade}
            onChange={(e) => setGrade(Number(e.target.value))}
            disabled={!editing && !selectedGradable}
          />
        </div>
        <div className="formGroup">
          <label className="formLabel">{t("lecturer.gradeCommentLabel")}</label>
          <textarea
            className="input"
            rows={3}
            placeholder={t("lecturer.gradeFeedbackPlaceholder")}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            disabled={!editing && !selectedGradable}
          />
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {editing ? (
            <>
              <button type="submit" className="btn btnPrimary" disabled={loading}>
                {loading ? t("lecturer.gradeSaving") : t("lecturer.gradeEditSaveButton")}
              </button>
              <button type="button" className="btn" onClick={cancelEditing} disabled={loading}>
                {t("lecturer.gradeEditCancelButton")}
              </button>
            </>
          ) : selectedGradable ? (
            <button type="submit" className="btn btnPrimary" disabled={loading}>
              {loading ? t("lecturer.gradeSaving") : t("lecturer.gradeSaveButton")}
            </button>
          ) : canEdit && selected ? (
            <button
              type="button"
              className="btn btnPrimary"
              onClick={() => startEditing(selected)}
              disabled={loading}
            >
              {t("lecturer.gradeEditButton")}
            </button>
          ) : null}
        </div>
      </form>

      {msg && (
        <p
          className={
            msg === t("lecturer.msgGradeSaved") || msg === t("lecturer.msgGradeEdited") ? "msgSuccess" : "err"
          }
          style={{ marginTop: 16 }}
        >
          {msg}
        </p>
      )}
    </div>
  );
}
