import { useEffect, useState } from "react";
import Card from "../../components/Card";
import { committeeSubmissions, committeeDownloadSubmission } from "../../api/api";
import { useTranslation } from "react-i18next";
import { blobForOpenInTab } from "../../utils/blobForOpenInTab";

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

  async function handleOpen(r: Row) {
    if (!r.filename) return;
    setDownloadingId(r.id);
    try {
      const raw = await committeeDownloadSubmission(r.id);
      const blob = blobForOpenInTab(raw, r.filename);
      const url = URL.createObjectURL(blob);
      const opened = window.open(url, "_blank", "noopener,noreferrer");
      if (!opened) {
        const a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noreferrer";
        a.click();
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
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
