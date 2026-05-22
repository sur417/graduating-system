import { useEffect, useState } from "react";
import Card from "../../components/Card";
import { studentSubmissions } from "../../api/api";

type Row = {
  id: number;
  status: string;
  filename?: string;
  subject?: string;
  subject_name?: string;
  grade?: number;
  final_score?: number | null;
  average_review?: number | null;
};

export default function StudentSubmissions() {
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState("Loading…");

  useEffect(() => {
    studentSubmissions()
      .then((data: unknown) => {
        setRows(Array.isArray(data) ? data : (data && typeof data === "object" && "items" in data ? (data as { items: Row[] }).items : []));
        setMsg("");
      })
      .catch((e: unknown) => setMsg(e instanceof Error ? e.message : "Failed"));
  }, []);

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div>
        <h1 className="pageTitle">My submissions</h1>
        <p className="pageSubtitle">History and status of your assignment submissions.</p>
      </div>
      <Card
      title="Submission history"
      right={<span className="badge">{rows.length} item{rows.length !== 1 ? "s" : ""}</span>}
    >
      {msg && <div className="small">{msg}</div>}
      <div className="tableWrap" style={{ marginTop: msg ? 8 : 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>File</th>
              <th>Subject</th>
              <th>Status</th>
              <th>Grade</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.filename ?? r.id ?? "—"}</td>
                <td>{r.subject ?? r.subject_name ?? "—"}</td>
                <td>
                  <span className={r.status === "graded" ? "badge badgeSuccess" : "badge badgeMuted"}>
                    {r.status}
                  </span>
                </td>
                <td>
                  <strong>{r.final_score ?? r.grade ?? "—"}</strong>
                  {r.average_review != null && (
                    <div className="small" style={{ marginTop: 4 }}>
                      Avg reviews: {r.average_review}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
    </div>
  );
}
