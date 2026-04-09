import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Card from "../../components/Card";
import { lecturerSubmissions, lecturerDownloadSubmission } from "../../api/api";

type Row = {
  id: number;
  status: string;
  student_id: number;
  student_name?: string;
  subject_name?: string;
  filename?: string;
  score?: number | null;
  comment?: string;
  graded_by?: string | null;
};

function isLikelyImageFilename(name: string) {
  return /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(name);
}

export default function LecturerSubmissions() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState("Loading…");
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewName, setPreviewName] = useState("");
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  useEffect(() => {
    lecturerSubmissions()
      .then((data: unknown) => {
        setRows(Array.isArray(data) ? data : []);
        setMsg("");
      })
      .catch((e: unknown) => {
        setRows([]);
        const message = e instanceof Error ? e.message : "Could not load submissions.";
        setMsg(message.startsWith("Failed to load") ? message : `Could not load submissions. ${message}`);
      });
  }, []);

  async function handleDownload(r: Row) {
    if (!r.filename) return;
    setDownloadingId(r.id);
    try {
      const blob = await lecturerDownloadSubmission(r.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = r.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
    } finally {
      setDownloadingId(null);
    }
  }

  function closePreview() {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setPreviewName("");
  }

  async function handleOpen(r: Row) {
    if (!r.filename) return;
    setDownloadingId(r.id);
    try {
      const blob = await lecturerDownloadSubmission(r.id);
      const url = URL.createObjectURL(blob);
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = url;
      setPreviewUrl(url);
      setPreviewName(r.filename);
    } catch (e) {
      console.error(e);
    } finally {
      setDownloadingId(null);
    }
  }

  const loadFailed = msg === "Could not load submissions.";
  const isEmpty = !msg && rows.length === 0;

  return (
    <Card
      title="Submissions"
      right={<span className="badge">{rows.length} item{rows.length !== 1 ? "s" : ""}</span>}
    >
      {msg && <p className={loadFailed ? "err" : "small"}>{msg}</p>}
      {isEmpty && (
        <p className="small" style={{ marginBottom: 12 }}>
          No uploaded submissions yet. Students&apos; uploaded work will appear here.
        </p>
      )}
      {previewUrl && (
        <div className="cardPanel" style={{ marginTop: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <div>
              <strong>{t("submissionsPreview.title")}</strong>
              <span className="small" style={{ marginLeft: 8, color: "var(--muted)" }} title={previewName}>
                {previewName}
              </span>
            </div>
            <button type="button" className="btn btnSm" onClick={closePreview}>
              {t("submissionsPreview.close")}
            </button>
          </div>
          <p className="small" style={{ marginTop: 8, marginBottom: 0, color: "var(--muted)" }}>
            {t("submissionsPreview.hint")}
          </p>
          <div
            style={{
              marginTop: 12,
              minHeight: 420,
              maxHeight: "70vh",
              borderRadius: "var(--radius)",
              overflow: "hidden",
              border: "1px solid var(--border)",
              background: "var(--surface2)",
            }}
          >
            {isLikelyImageFilename(previewName) ? (
              <img src={previewUrl} alt={previewName} style={{ width: "100%", maxHeight: "70vh", objectFit: "contain", display: "block" }} />
            ) : (
              <iframe title={previewName} src={previewUrl} style={{ width: "100%", height: "min(70vh, 640px)", border: "none", display: "block" }} />
            )}
          </div>
        </div>
      )}

      <div className="tableWrap" style={{ marginTop: msg || isEmpty ? 8 : 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Student</th>
              <th>Subject</th>
              <th>File</th>
              <th>Status</th>
              <th>Score</th>
              <th>Graded by</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>#{r.id}</td>
                <td>{r.student_name ?? `#${r.student_id}`}</td>
                <td>{r.subject_name ?? "—"}</td>
                <td className="small">
                  {r.filename ? (
                    <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span title={r.filename} style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis" }}>
                        {r.filename}
                      </span>
                      <button
                        type="button"
                        className="btn btnSm"
                        onClick={() => handleDownload(r)}
                        disabled={downloadingId === r.id}
                        style={{ padding: "4px 8px", fontSize: "0.8rem", flexShrink: 0 }}
                      >
                        {downloadingId === r.id ? "…" : "Download"}
                      </button>
                      <button
                        type="button"
                        className="btn btnSm"
                        onClick={() => handleOpen(r)}
                        disabled={downloadingId === r.id}
                        style={{ padding: "4px 8px", fontSize: "0.8rem", flexShrink: 0 }}
                      >
                        {downloadingId === r.id ? "…" : "Open"}
                      </button>
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  <span className={r.status === "graded" ? "badge badgeSuccess" : "badge badgeMuted"}>
                    {r.status}
                  </span>
                </td>
                <td>{r.score != null ? <strong>{r.score}</strong> : "—"}</td>
                <td className="small">
                  <span style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
                    {r.graded_by && <span>{r.graded_by}</span>}
                    {r.filename && (
                      <>
                        <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>{r.filename}</span>
                        <button
                          type="button"
                          className="btn btnSm"
                          onClick={() => handleDownload(r)}
                          disabled={downloadingId === r.id}
                          style={{ padding: "4px 10px", fontSize: "0.8rem" }}
                        >
                          {downloadingId === r.id ? "…" : "Download"}
                        </button>
                        <button
                          type="button"
                          className="btn btnSm"
                          onClick={() => handleOpen(r)}
                          disabled={downloadingId === r.id}
                          style={{ padding: "4px 10px", fontSize: "0.8rem" }}
                        >
                          {downloadingId === r.id ? "…" : "Open"}
                        </button>
                      </>
                    )}
                    {!r.graded_by && !r.filename && "—"}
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
