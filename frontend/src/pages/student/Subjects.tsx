import { useEffect, useState } from "react";
import { studentSubjects } from "../../api/api";

type Subject = { id: number; name: string };

export default function Subjects() {
  const [list, setList] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    studentSubjects()
      .then((data: unknown) => {
        setList(Array.isArray(data) ? data : []);
        setMsg("");
      })
      .catch(() => {
        setList([]);
        setMsg("Could not load subjects.");
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="cardPanel">
      <h1 className="pageTitle">Subjects</h1>
      <p className="pageSubtitle">Subjects available for assignment submission.</p>

      {loading && <p className="small">Loading…</p>}
      {msg && <p className="err">{msg}</p>}

      {!loading && list.length === 0 && !msg && (
        <p className="small">No subjects yet. An admin can create subjects.</p>
      )}

      {!loading && list.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: "16px 0 0", display: "flex", flexDirection: "column", gap: 8 }}>
          {list.map((s) => (
            <li
              key={s.id}
              className="cardPanel"
              style={{ padding: "14px 18px", margin: 0 }}
            >
              <span style={{ fontWeight: 600 }}>{s.name}</span>
              <span className="small" style={{ marginLeft: 8 }}>ID: {s.id}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
