import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Card from "../../components/Card";
import { lecturerSubmissions, lecturerDownloadSubmission } from "../../api/api";
import { openBlobInNewTab } from "../../utils/blobForOpenInTab";

type GradeLine = {
  score: number;
  comment?: string;
  graded_by?: string | null;
  kind?: string;
};

type Row = {
  id: number;
  status: string;
  student_id: number;
  student_name?: string;
  student_email?: string | null;
  student_group_code?: string | null;
  subject_name?: string;
  filename?: string;
  score?: number | null;
  comment?: string;
  graded_by?: string | null;
  final_score?: number | null;
  review_count?: number;
  can_add_review?: boolean;
  reviews?: GradeLine[];
  defenses?: GradeLine[];
  average_review?: number | null;
};

function dash(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return String(n);
}

export default function LecturerSubmissions() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState(t("lecturer.loading"));
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [expandedGroup, setExpandedGroup] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);

  useEffect(() => {
    lecturerSubmissions()
      .then((data: unknown) => {
        setRows(Array.isArray(data) ? data : []);
        setMsg("");
      })
      .catch((e: unknown) => {
        setRows([]);
        const baseMsg = t("lecturer.couldNotLoadSubmissions");
        const message = e instanceof Error ? e.message : baseMsg;
        setMsg(message.startsWith("Failed to load") ? message : `${baseMsg} ${message}`);
      });
  }, [t]);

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

  async function handleOpen(r: Row) {
    if (!r.filename) return;
    setDownloadingId(r.id);
    try {
      await openBlobInNewTab(() => lecturerDownloadSubmission(r.id), r.filename);
    } catch (e) {
      console.error(e);
    } finally {
      setDownloadingId(null);
    }
  }

  const loadingMsg = t("lecturer.loading");
  const loadFailed = msg !== "" && msg !== loadingMsg;
  const isEmpty = !msg && rows.length === 0;
  const groupMap = new Map<string, Map<number, { name: string; rows: Row[] }>>();
  for (const r of rows) {
    const g = (r.student_group_code || "").trim() || t("lecturer.groupNotSpecified");
    if (!groupMap.has(g)) groupMap.set(g, new Map());
    const studentMap = groupMap.get(g)!;
    if (!studentMap.has(r.student_id)) {
      studentMap.set(r.student_id, { name: r.student_name ?? `#${r.student_id}`, rows: [] });
    }
    studentMap.get(r.student_id)!.rows.push(r);
  }
  const groups = Array.from(groupMap.entries()).map(([group, studentsMap]) => ({
    group,
    students: Array.from(studentsMap.entries()).map(([studentId, v]) => ({
      studentId,
      name: v.name,
      rows: v.rows,
    })),
  }));
  const expandedBlock = groups.find((g) => g.group === expandedGroup) ?? null;

  const visibleRows = useMemo(() => {
    if (!expandedGroup) return [];
    return rows.filter((r) => {
      const g = (r.student_group_code || "").trim() || t("lecturer.groupNotSpecified");
      if (g !== expandedGroup) return false;
      if (selectedStudentId != null && r.student_id !== selectedStudentId) return false;
      return true;
    });
  }, [rows, expandedGroup, selectedStudentId, t]);

  return (
    <Card
      title={t("lecturer.submissionsCardTitle")}
      right={
        <span className="badge">
          {rows.length} {rows.length === 1 ? t("lecturer.rowSuffixOne") : t("lecturer.rowSuffix")}
        </span>
      }
    >
      <p className="small" style={{ marginBottom: 12 }}>
        {t("lecturer.submissionsHelp")}
      </p>
      {msg && <p className={loadFailed ? "err" : "small"}>{msg}</p>}
      {isEmpty && (
        <p className="small" style={{ marginBottom: 12 }}>
          {t("lecturer.noSubmissionsYet")}
        </p>
      )}
      {rows.length > 0 && (
        <div className="grid" style={{ gap: 10, marginBottom: 12 }}>
          <p className="small" style={{ margin: 0, color: "var(--muted)" }}>
            {t("lecturer.submissionsByGroupHint")}
          </p>
          {groups.map((g) => {
            const open = expandedGroup === g.group;
            const subCount = g.students.reduce((acc, s) => acc + s.rows.length, 0);
            return (
              <div
                key={g.group}
                style={{
                  border: "1px solid var(--border, #e5e7eb)",
                  borderRadius: 10,
                  overflow: "hidden",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setExpandedGroup((prev) => (prev === g.group ? "" : g.group));
                    setSelectedStudentId(null);
                  }}
                  className="btn"
                  style={{
                    width: "100%",
                    textAlign: "left",
                    justifyContent: "space-between",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 14px",
                    borderRadius: 0,
                    border: "none",
                    background: open ? "var(--panel)" : "transparent",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                  aria-expanded={open}
                >
                  <span style={{ flex: "1 1 auto", minWidth: 0 }}>{t("lecturer.groupLabel", { group: g.group })}</span>
                  <span className="small" style={{ fontWeight: 400, color: "var(--muted)", whiteSpace: "nowrap" }}>
                    {t("lecturer.groupSummary", { students: g.students.length, submissions: subCount })}
                  </span>
                  <span aria-hidden style={{ flex: "0 0 auto" }}>
                    {open ? "▼" : "▶"}
                  </span>
                </button>
                {open && (
                  <div style={{ padding: "0 14px 14px" }}>
                    <div className="small" style={{ marginBottom: 8, color: "var(--muted)" }}>
                      {t("lecturer.studentsInExpandedGroup")}
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      <button
                        type="button"
                        className={`btn btnSm ${selectedStudentId === null ? "btnPrimary" : ""}`}
                        onClick={() => setSelectedStudentId(null)}
                      >
                        {t("lecturer.allStudentsInGroup")}
                      </button>
                      {g.students.map((s) => (
                        <button
                          key={`${g.group}-${s.studentId}`}
                          type="button"
                          className={`btn btnSm ${selectedStudentId === s.studentId ? "btnPrimary" : ""}`}
                          onClick={() => setSelectedStudentId(s.studentId)}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                    <p className="small" style={{ margin: "10px 0 0", color: "var(--muted)" }}>
                      {selectedStudentId != null && expandedBlock
                        ? t("lecturer.filteredToStudent", {
                            name: expandedBlock.students.find((x) => x.studentId === selectedStudentId)?.name ?? "",
                          })
                        : t("lecturer.showingAllSubmissionsInGroup")}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {!expandedGroup && rows.length > 0 && (
        <p className="small" style={{ marginBottom: 12, color: "var(--muted)" }}>
          {t("lecturer.expandGroupToSeeTable")}
        </p>
      )}
      <div className="tableWrap" style={{ marginTop: msg || isEmpty ? 8 : 0 }}>
        <table className="table gradesRubricTable">
          <thead>
            <tr>
              <th>{t("lecturer.colId")}</th>
              <th>{t("lecturer.colStudent")}</th>
              <th>{t("lecturer.colSubject")}</th>
              <th>{t("lecturer.colFile")}</th>
              <th>{t("lecturer.colStatus")}</th>
              <th className="gradesNumCol">{t("lecturer.colReview1")}</th>
              <th className="gradesNumCol">{t("lecturer.colReview2")}</th>
              <th className="gradesNumCol">{t("lecturer.colAverage")}</th>
              <th className="gradesNumCol">{t("lecturer.colDefense")}</th>
              <th className="gradesNumCol">{t("lecturer.colFinal")}</th>
              <th>{t("lecturer.colAction")}</th>
            </tr>
          </thead>
          <tbody>
            {!expandedGroup && (
              <tr>
                <td colSpan={11} className="small" style={{ color: "var(--muted)" }}>
                  {t("lecturer.tablePlaceholderPickGroup")}
                </td>
              </tr>
            )}
            {expandedGroup && visibleRows.length === 0 && (
              <tr>
                <td colSpan={11} className="small" style={{ color: "var(--muted)" }}>
                  {t("lecturer.noRowsForFilter")}
                </td>
              </tr>
            )}
            {expandedGroup &&
              visibleRows.map((r) => {
              const reviews = r.reviews ?? [];
              const defenses = r.defenses ?? [];
              const t1 = reviews[0]?.score;
              const t2 = reviews[1]?.score;
              const avg = r.average_review ?? null;
              const lastDef =
                defenses.length > 0 ? defenses[defenses.length - 1]?.score : null;
              const hasAny = reviews.length > 0 || defenses.length > 0 || r.final_score != null;

              return (
                <tr key={r.id}>
                  <td>
                    <strong>#{r.id}</strong>
                  </td>
                  <td className="small">
                    <div>{r.student_name ?? `#${r.student_id}`}</div>
                    {r.student_email ? (
                      <div className="small" style={{ marginTop: 4, color: "var(--muted)" }}>
                        {r.student_email}
                      </div>
                    ) : null}
                  </td>
                  <td className="small">{r.subject_name ?? "—"}</td>
                  <td className="small">
                    {r.filename ? (
                      <span style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span
                          title={r.filename}
                          style={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}
                        >
                          {r.filename}
                        </span>
                        <button
                          type="button"
                          className="btn btnSm"
                          onClick={() => handleDownload(r)}
                          disabled={downloadingId === r.id}
                        >
                          {downloadingId === r.id ? "…" : t("lecturer.downloadBtn")}
                        </button>
                        <button
                          type="button"
                          className="btn btnSm"
                          onClick={() => handleOpen(r)}
                          disabled={downloadingId === r.id}
                        >
                          {downloadingId === r.id ? "…" : t("lecturer.openBtn")}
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
                  <td className="gradesNumCol">{hasAny ? dash(t1) : "—"}</td>
                  <td className="gradesNumCol">{hasAny ? dash(t2) : "—"}</td>
                  <td className="gradesNumCol">
                    <strong>{hasAny && avg != null ? dash(avg) : "—"}</strong>
                  </td>
                  <td className="gradesNumCol">
                    {hasAny && defenses.length > 0 ? (
                      <>
                        <strong>{dash(lastDef)}</strong>
                        {defenses.length > 1 && (
                          <div className="small" style={{ marginTop: 4 }}>
                            {t("lecturer.gradesCount", { count: defenses.length })}
                          </div>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="gradesNumCol">
                    {hasAny && (r.final_score != null || r.score != null) ? (
                      <strong>{r.final_score ?? r.score}</strong>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {(r.status !== "graded" || r.can_add_review) && (
                      <Link to={`/lecturer/grade?submission_id=${r.id}`} className="btn btnSm btnPrimary">
                        {r.can_add_review ? t("lecturer.secondReview") : t("lecturer.gradeAction")}
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
