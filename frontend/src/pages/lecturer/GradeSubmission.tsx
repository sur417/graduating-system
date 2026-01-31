import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { gradeSubmissionApi, lecturerSubmissions } from "../../api/api";

type SubRow = { id: number; status: string; subject_name?: string; filename?: string };

export default function GradeSubmission() {
  const [searchParams] = useSearchParams();
  const submissionIdFromUrl = searchParams.get("submission_id");

  const [submissions, setSubmissions] = useState<SubRow[]>([]);
  const [submissionId, setSubmissionId] = useState(submissionIdFromUrl ? Number(submissionIdFromUrl) : 0);
  const [grade, setGrade] = useState(85);
  const [comment, setComment] = useState("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    lecturerSubmissions()
      .then((data: unknown) => setSubmissions(Array.isArray(data) ? data : []))
      .catch(() => setSubmissions([]));
  }, []);

  useEffect(() => {
    if (submissionIdFromUrl) setSubmissionId(Number(submissionIdFromUrl));
  }, [submissionIdFromUrl]);

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    if (!submissionId) {
      setMsg("Select a submission.");
      return;
    }
    setMsg("");
    setLoading(true);
    try {
      await gradeSubmissionApi(submissionId, grade, comment);
      setMsg("Grade saved.");
      setComment("");
      setSubmissions((prev) =>
        prev.map((s) => (s.id === submissionId ? { ...s, status: "graded" } : s))
      );
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  const ungraded = submissions.filter((s) => s.status !== "graded");
  const selected = submissions.find((s) => s.id === submissionId);

  return (
    <div className="cardPanel">
      <h1 className="pageTitle">Grade submission</h1>
      <p className="pageSubtitle">Choose a submission, enter score (0–100) and comment.</p>

      <form onSubmit={onSend}>
        <div className="formGroup">
          <label className="formLabel">Submission</label>
          <select
            className="input"
            value={submissionId || ""}
            onChange={(e) => setSubmissionId(Number(e.target.value))}
          >
            <option value="">— Select —</option>
            {ungraded.map((s) => (
              <option key={s.id} value={s.id}>
                #{s.id} {s.subject_name ? ` · ${s.subject_name}` : ""} {s.filename ? ` · ${s.filename}` : ""}
              </option>
            ))}
            {ungraded.length === 0 && <option value="" disabled>No ungraded submissions</option>}
          </select>
          {selected && (
            <p className="small" style={{ marginTop: 6 }}>
              Subject: {selected.subject_name ?? "—"} · File: {selected.filename ?? "—"}
            </p>
          )}
        </div>
        <div className="formGroup">
          <label className="formLabel">Score (0–100)</label>
          <input
            type="number"
            min={0}
            max={100}
            className="input"
            value={grade}
            onChange={(e) => setGrade(Number(e.target.value))}
          />
        </div>
        <div className="formGroup">
          <label className="formLabel">Comment</label>
          <textarea
            className="input"
            rows={3}
            placeholder="Feedback for the student"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btnPrimary" disabled={loading || ungraded.length === 0}>
          {loading ? "Saving…" : "Save grade"}
        </button>
      </form>

      {msg && (
        <p className={msg.includes("saved") ? "msgSuccess" : "err"} style={{ marginTop: 16 }}>
          {msg}
        </p>
      )}
    </div>
  );
}
