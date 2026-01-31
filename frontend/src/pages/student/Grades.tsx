import { useEffect, useState } from "react";
import { studentGrades } from "../../api/api";

type GradeRow = { submission_id: number; subject_name: string | null; score: number; comment: string };

export default function Grades() {
  const [rows, setRows] = useState<GradeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    studentGrades()
      .then((data: unknown) => {
        setRows(Array.isArray(data) ? data : []);
        setMsg("");
      })
      .catch(() => {
        setRows([]);
        setMsg("Could not load grades.");
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="cardPanel">
      <h1 className="pageTitle">My grades</h1>
      <p className="pageSubtitle">Scores and feedback from your lecturers.</p>

      {loading && <p className="small">Loading…</p>}
      {msg && <p className="err">{msg}</p>}

      {!loading && rows.length === 0 && !msg && (
        <p className="small">No grades yet. Submit assignments and wait for lecturer feedback.</p>
      )}

      {!loading && rows.length > 0 && (
        <div className="tableWrap" style={{ marginTop: 16 }}>
          <table className="table">
            <thead>
              <tr>
                <th>Submission</th>
                <th>Subject</th>
                <th>Score</th>
                <th>Comment</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>#{r.submission_id}</td>
                  <td>{r.subject_name ?? "—"}</td>
                  <td><strong>{r.score}</strong></td>
                  <td className="small">{r.comment || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
