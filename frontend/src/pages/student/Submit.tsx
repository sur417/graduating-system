import { useState, useEffect } from "react";
import { submitAssignment, studentSubjects } from "../../api/api";

type Subject = { id: number; name: string };

export default function Submit() {
  const [file, setFile] = useState<File | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState<number | "">("");
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    studentSubjects()
      .then((data: unknown) => setSubjects(Array.isArray(data) ? data : []))
      .catch(() => setSubjects([]));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setMsg("Please choose a PDF file.");
      return;
    }
    setMsg("");
    setLoading(true);
    try {
      await submitAssignment(file, subjectId === "" ? undefined : Number(subjectId));
      setMsg("Uploaded successfully.");
      setFile(null);
      setSubjectId("");
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cardPanel">
      <h1 className="pageTitle">Submit assignment</h1>
      <p className="pageSubtitle">Upload a PDF. Optionally select a subject.</p>

      <form onSubmit={onSubmit}>
        <div className="formGroup">
          <label className="formLabel">Subject (optional)</label>
          <select
            className="input"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value === "" ? "" : Number(e.target.value))}
          >
            <option value="">— No subject —</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="formGroup">
          <label className="formLabel">PDF file</label>
          <input
            type="file"
            accept=".pdf"
            className="input"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <button type="submit" className="btn btnPrimary" disabled={loading}>
          {loading ? "Uploading…" : "Upload"}
        </button>
      </form>

      {msg && (
        <p className={msg.includes("success") ? "msgSuccess" : "err"} style={{ marginTop: 16 }}>
          {msg}
        </p>
      )}
    </div>
  );
}
