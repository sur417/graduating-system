import { useEffect, useRef, useState } from "react";
import Card from "../../components/Card";
import { committeeSubmissions, committeeDownloadSubmission } from "../../api/api";
import { useTranslation } from "react-i18next";

function isLikelyImageFilename(name: string) {
  return /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(name);
}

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

export default function CommitteeSubmissions() {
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
    committeeSubmissions()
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
      const blob = await committeeDownloadSubmission(r.id);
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
      const blob = await committeeDownloadSubmission(r.id);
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

  const loadFailed = msg !== "" && msg !== "Loading…";
  const isEmpty = !msg && rows.length === 0;

  return (
    <Card
      title={t("nav.submissions")}
      right={<span className="badge">{rows.length} {rows.length === 1 ? t("committee.item") : t("committee.items")}</span>}
    >
      {msg && <p className={loadFailed ? "err" : "small"}>{msg}</p>}
      {isEmpty && (
        <p className="small" style={{ marginBottom: 12 }}>
          {t("committee.noSubmissions")}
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
              <th>{t("committee.student")}</th>
              <th>{t("committee.subject")}</th>
              <th>{t("committee.file")}</th>
              <th>{t("committee.status")}</th>
              <th>{t("committee.score")}</th>
              <th>{t("committee.gradedBy")}</th>
              <th>{t("committee.action")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>#{r.id}</td>
                <td>{r.student_name ?? `#${r.student_id}`}</td>
                <td>{r.subject_name ?? "—"}</td>
                <td className="small">{r.filename ?? "—"}</td>
                <td>
                  <span className={r.status === "graded" ? "badge badgeSuccess" : "badge badgeMuted"}>
                    {r.status}
                  </span>
                </td>
                <td>{r.score != null ? <strong>{r.score}</strong> : "—"}</td>
                <td className="small">{r.graded_by ?? "—"}</td>
                <td>
                  {r.filename && (
                    <span style={{ display: "inline-flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btnSm"
                        onClick={() => handleDownload(r)}
                        disabled={downloadingId === r.id}
                      >
                        {downloadingId === r.id ? "…" : t("committee.download")}
                      </button>
                      <button
                        type="button"
                        className="btn btnSm"
                        onClick={() => handleOpen(r)}
                        disabled={downloadingId === r.id}
                      >
                        {downloadingId === r.id ? "…" : t("committee.open")}
                      </button>
                    </span>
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
