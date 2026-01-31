import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Card from "../../components/Card";
import { lecturerSubmissions } from "../../api/api";

type Row = { id: number; status: string; student_id: number; subject_name?: string; filename?: string };

export default function LecturerSubmissions() {
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState("Loading…");

  useEffect(() => {
    lecturerSubmissions()
      .then((data: unknown) => {
        setRows(Array.isArray(data) ? data : []);
        setMsg("");
      })
      .catch(() => {
        setRows([]);
        setMsg("Could not load submissions.");
      });
  }, []);

  return (
    <Card
      title="Submissions"
      right={<span className="badge">{rows.length} item{rows.length !== 1 ? "s" : ""}</span>}
    >
      {msg && <p className="small">{msg}</p>}
      <div className="tableWrap" style={{ marginTop: msg ? 8 : 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Student ID</th>
              <th>Subject</th>
              <th>File</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>#{r.id}</td>
                <td>{r.student_id}</td>
                <td>{r.subject_name ?? "—"}</td>
                <td className="small">{r.filename ?? "—"}</td>
                <td>
                  <span className={r.status === "graded" ? "badge badgeSuccess" : "badge badgeMuted"}>
                    {r.status}
                  </span>
                </td>
                <td>
                  {r.status !== "graded" && (
                    <Link to={`/lecturer/grade?submission_id=${r.id}`} className="btn btnSm btnPrimary">
                      Grade
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
