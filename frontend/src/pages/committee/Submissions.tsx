import { useEffect, useState, useCallback } from "react";
import Card from "../../components/Card";
import {
  committeeSubmissions,
  committeeDownloadSubmission,
  committeeGradeDefense,
  committeeEditMyDefense,
} from "../../api/api";
import { useTranslation } from "react-i18next";
import { openBlobInNewTab } from "../../utils/blobForOpenInTab";

type GradeLine = {
  score: number;
  comment: string;
  graded_by?: string | null;
  kind?: string;
};

type Row = {
  id: number;
  status: string;
  student_id: number;
  student_name?: string;
  student_group_code?: string | null;
  subject_name?: string;
  work_kind?: "graduation" | "course";
  defense_part_max?: number;
  tokosavorum_part_max?: number;
  final_score_max?: number;
  filename?: string;
  score?: number | null;
  final_score?: number | null;
  review_count?: number;
  comment?: string;
  graded_by?: string | null;
  can_add_defense?: boolean;
  my_defense_score?: number | null;
  my_defense_comment?: string | null;
  my_defense_edited_at?: string | null;
  can_edit_my_defense?: boolean;
  reviews?: GradeLine[];
  defenses?: GradeLine[];
};

function defenseCapForWorkKind(workKind: "graduation" | "course" | undefined): number {
  return workKind === "course" ? 80 : 70;
}

function DefenseCell({
  submissionId,
  mode,
  initialScore,
  initialComment,
  maxScore,
  onSaved,
  onCancel,
}: {
  submissionId: number;
  mode: "create" | "edit";
  initialScore?: number;
  initialComment?: string;
  maxScore: number;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const { t } = useTranslation();
  const defaultScore = Math.min(maxScore, typeof initialScore === "number" ? initialScore : Math.round(maxScore * 0.85));
  const [score, setScore] = useState<number>(defaultScore);
  const [comment, setComment] = useState<string>(initialComment ?? "");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState("");

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    setMsg("");
    setLoading(true);
    try {
      if (mode === "edit") {
        await committeeEditMyDefense(submissionId, score, comment);
      } else {
        await committeeGradeDefense(submissionId, score, comment);
      }
      if (mode === "create") setComment("");
      onSaved();
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="small" style={{ minWidth: 200 }} onSubmit={onSave} onClick={(e) => e.stopPropagation()}>
      <div className="small" style={{ marginBottom: 4, color: "var(--muted)" }}>
        {t("committee.defenseRangeHint", { max: maxScore })}
      </div>
      <input
        type="number"
        min={0}
        max={maxScore}
        className="input"
        style={{ marginBottom: 6, width: "100%" }}
        value={score}
        onChange={(e) => setScore(Number(e.target.value))}
      />
      <textarea
        className="input"
        rows={2}
        placeholder="Comment"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        style={{ marginBottom: 6, width: "100%" }}
      />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="submit" className="btn btnSm btnPrimary" disabled={loading}>
          {loading ? "…" : mode === "edit" ? t("lecturer.gradeEditSaveButton") : "Save defense"}
        </button>
        {mode === "edit" && onCancel && (
          <button type="button" className="btn btnSm" onClick={onCancel} disabled={loading}>
            {t("lecturer.gradeEditCancelButton")}
          </button>
        )}
      </div>
      {msg && (
        <div className="err" style={{ marginTop: 6 }}>
          {msg}
        </div>
      )}
    </form>
  );
}

export default function CommitteeSubmissions() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState("Loading…");
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const [editingDefenseId, setEditingDefenseId] = useState<number | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string>("");
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);

  const load = useCallback(() => {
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

  useEffect(() => {
    load();
  }, [load]);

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
      await openBlobInNewTab(() => committeeDownloadSubmission(r.id), r.filename);
    } catch (e) {
      console.error(e);
    } finally {
      setDownloadingId(null);
    }
  }

  const loadFailed = msg !== "" && msg !== "Loading…";
  const isEmpty = !msg && rows.length === 0;
  const groupMap = new Map<string, Map<number, { name: string; rows: Row[] }>>();
  for (const r of rows) {
    const g = (r.student_group_code || "").trim() || "Խումբ նշված չէ";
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
  const selectedGroupBlock = groups.find((g) => g.group === selectedGroup) ?? groups[0];
  const selectedStudentBlock =
    selectedGroupBlock?.students.find((s) => s.studentId === selectedStudentId) ?? null;
  const visibleRows = selectedStudentBlock?.rows ?? [];

  useEffect(() => {
    if (!selectedGroup && groups.length > 0) {
      setSelectedGroup(groups[0].group);
      setSelectedStudentId(null);
    }
  }, [groups, selectedGroup]);

  return (
    <Card
      title={t("nav.submissions")}
      right={
        <span className="badge">
          {rows.length} {rows.length === 1 ? t("committee.item") : t("committee.items")}
        </span>
      }
    >
      {msg && <p className={loadFailed ? "err" : "small"}>{msg}</p>}
      {isEmpty && (
        <p className="small" style={{ marginBottom: 12 }}>
          {t("committee.noSubmissions")}
        </p>
      )}
      {rows.length > 0 && (
        <div className="grid" style={{ gap: 12, marginBottom: 12 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {groups.map((g) => (
              <button
                key={g.group}
                type="button"
                className={`btn btnSm ${selectedGroupBlock?.group === g.group ? "btnPrimary" : ""}`}
                onClick={() => {
                  setSelectedGroup(g.group);
                  setSelectedStudentId(null);
                }}
              >
                Խումբ՝ {g.group}
              </button>
            ))}
          </div>
          <div className="cardPanel" style={{ padding: 12 }}>
            <div className="small" style={{ marginBottom: 8, color: "var(--muted)" }}>
              Ուսանողներ ({selectedGroupBlock?.group ?? "—"})
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {(selectedGroupBlock?.students ?? []).map((s) => (
                <button
                  key={`${selectedGroupBlock?.group}-${s.studentId}`}
                  type="button"
                  className={`btn btnSm ${selectedStudentBlock?.studentId === s.studentId ? "btnPrimary" : ""}`}
                  onClick={() => setSelectedStudentId(s.studentId)}
                >
                  {s.name}
                </button>
              ))}
            </div>
          </div>
          <p className="small" style={{ margin: 0, color: "var(--muted)" }}>
            {selectedStudentBlock ? `Ընտրված ուսանող՝ ${selectedStudentBlock.name}` : "Սեղմեք ուսանողի անունը՝ աշխատանքները բացելու համար։"}
          </p>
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
              <th>Final / reviews</th>
              <th>Defense</th>
              <th>{t("committee.gradedBy")}</th>
              <th>{t("committee.action")}</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => (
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
                <td>
                  {r.final_score != null || r.score != null ? (
                    <>
                      <strong>{r.final_score ?? r.score}</strong>
                      {typeof r.review_count === "number" && r.review_count > 0 && (
                        <div className="small" style={{ marginTop: 4 }}>
                          Reviews: {r.review_count}
                        </div>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td style={{ verticalAlign: "top" }}>
                  {r.can_add_defense ? (
                    <DefenseCell
                      submissionId={r.id}
                      mode="create"
                      maxScore={r.defense_part_max ?? defenseCapForWorkKind(r.work_kind)}
                      onSaved={load}
                    />
                  ) : editingDefenseId === r.id ? (
                    <DefenseCell
                      submissionId={r.id}
                      mode="edit"
                      maxScore={r.defense_part_max ?? defenseCapForWorkKind(r.work_kind)}
                      initialScore={r.my_defense_score ?? Math.round((r.defense_part_max ?? defenseCapForWorkKind(r.work_kind)) * 0.85)}
                      initialComment={r.my_defense_comment ?? ""}
                      onSaved={() => {
                        setEditingDefenseId(null);
                        load();
                      }}
                      onCancel={() => setEditingDefenseId(null)}
                    />
                  ) : (
                    <div className="small" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <span>
                        {r.my_defense_score != null ? `Your score: ${r.my_defense_score}` : "—"}
                      </span>
                      {r.my_defense_edited_at && (
                        <span className="badge badgeMuted" style={{ alignSelf: "flex-start" }}>
                          {t("lecturer.gradeAlreadyEditedHint")}
                        </span>
                      )}
                      {r.can_edit_my_defense && (
                        <button
                          type="button"
                          className="btn btnSm"
                          style={{ alignSelf: "flex-start" }}
                          onClick={() => setEditingDefenseId(r.id)}
                        >
                          {t("lecturer.gradeEditButton")}
                        </button>
                      )}
                    </div>
                  )}
                </td>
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
