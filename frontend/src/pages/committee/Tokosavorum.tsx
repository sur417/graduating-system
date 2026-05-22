import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Card from "../../components/Card";
import {
  committeeSubmissions,
  committeeTokosavorumGrade,
  committeeTokosavorumFinalize,
  committeeEditMyTokosavorum,
} from "../../api/api";

type TokosMilestone = {
  milestone_number: number;
  grades: Array<{
    score: number;
    comment: string;
    graded_by?: string | null;
    kind?: string;
    milestone_number?: number;
  }>;
  scores: number[];
  count: number;
  average: number | null;
};

type Row = {
  id: number;
  student_id: number;
  student_name?: string;
  subject_name?: string;
  work_kind?: "graduation" | "course";
  applicable_milestones?: number[];
  open_tokosavorum_milestone?: number | null;
  tokosavorum_highest_passed?: number;
  tokosavorum_last_failed_milestone?: number | null;
  tokosavorum_by_milestone?: TokosMilestone[];
  can_add_committee_tokosavorum?: boolean;
  my_committee_tokosavorum_score?: number | null;
  my_committee_tokosavorum_comment?: string | null;
  my_committee_tokosavorum_edited_at?: string | null;
  can_edit_my_committee_tokosavorum?: boolean;
};

const MIN_GRADES_TO_FINALIZE = 3;

function rowMilestones(row: Row): number[] {
  const fallback = row.work_kind === "course" ? [1, 2] : [1, 2, 3];
  return row.applicable_milestones && row.applicable_milestones.length > 0
    ? row.applicable_milestones
    : fallback;
}

function milestoneRange(milestone: number): { min: number; max: number } {
  if (milestone === 1) return { min: 0, max: 40 };
  if (milestone === 2) return { min: 40, max: 70 };
  return { min: 70, max: 100 };
}

function toRawOutOfTen(milestone: number, scaled: number): number {
  if (!Number.isFinite(scaled)) return 0;
  if (milestone === 1) return Math.max(0, Math.min(10, Math.round(scaled / 4)));
  if (milestone === 2) return Math.max(0, Math.min(10, Math.round((scaled - 40) / 3)));
  return Math.max(0, Math.min(10, Math.round((scaled - 70) / 3)));
}

function milestoneState(row: Row, m: number): "passed" | "failed" | "open" | "blocked" | "pending" {
  const lf = row.tokosavorum_last_failed_milestone;
  if (lf != null && m > lf) return "blocked";
  if (lf === m) return "failed";
  const hp = row.tokosavorum_highest_passed ?? 0;
  if (hp >= m) return "passed";
  if (row.open_tokosavorum_milestone === m) return "open";
  return "pending";
}

function TokosavorumGradeCell({ row, onDone }: { row: Row; onDone: () => void }) {
  const { t } = useTranslation();
  const m = row.open_tokosavorum_milestone;
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(false);
  const canCreate = typeof m === "number" && !!row.can_add_committee_tokosavorum;
  const canEdit = typeof m === "number" && !!row.can_edit_my_committee_tokosavorum;
  const milestoneNumber: number = typeof m === "number" ? m : 1;
  const range = milestoneRange(milestoneNumber);

  useEffect(() => {
    if (!editing) setScore(range.min);
  }, [range.min, editing]);

  useEffect(() => {
    if (editing) {
      setScore(typeof row.my_committee_tokosavorum_score === "number" ? row.my_committee_tokosavorum_score : range.min);
      setComment(row.my_committee_tokosavorum_comment ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  if (!canCreate && !canEdit && !editing) {
    return (
      <div className="small" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span>
          {row.my_committee_tokosavorum_score != null
            ? t("committee.tokosYourScore", { score: row.my_committee_tokosavorum_score })
            : "—"}
        </span>
        {row.my_committee_tokosavorum_edited_at && (
          <span className="badge badgeMuted" style={{ alignSelf: "flex-start" }}>
            {t("lecturer.gradeAlreadyEditedHint")}
          </span>
        )}
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      if (editing) {
        await committeeEditMyTokosavorum(row.id, milestoneNumber, {
          milestone_number: milestoneNumber,
          score,
          comment,
        });
        setEditing(false);
      } else {
        await committeeTokosavorumGrade(row.id, { milestone_number: milestoneNumber, score, comment });
        setComment("");
      }
      onDone();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : t("committee.tokosErrorGeneric"));
    } finally {
      setLoading(false);
    }
  }

  if (!editing && canEdit && !canCreate) {
    return (
      <div className="small" style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 180 }}>
        <span>
          {row.my_committee_tokosavorum_score != null
            ? t("committee.tokosYourScore", { score: row.my_committee_tokosavorum_score })
            : "—"}
        </span>
        <button
          type="button"
          className="btn btnSm"
          style={{ alignSelf: "flex-start" }}
          onClick={() => setEditing(true)}
        >
          {t("lecturer.gradeEditButton")}
        </button>
      </div>
    );
  }

  return (
    <form className="small" style={{ minWidth: 200, maxWidth: 320 }} onSubmit={onSubmit}>
      <div className="small" style={{ marginBottom: 6, color: "var(--muted)" }}>
        {t("committee.tokosOpenMilestone", { n: milestoneNumber, min: range.min, max: range.max })}
      </div>
      <input
        type="number"
        min={range.min}
        max={range.max}
        className="input"
        style={{ marginBottom: 8, width: "100%" }}
        value={score}
        onChange={(e) => setScore(Number(e.target.value))}
      />
      <textarea
        className="input"
        rows={2}
        placeholder={t("committee.tokosCommentPh")}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        style={{ marginBottom: 8, width: "100%" }}
      />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="submit" className="btn btnSm btnPrimary" disabled={loading}>
          {loading ? "…" : editing ? t("lecturer.gradeEditSaveButton") : t("committee.tokosSaveGrade")}
        </button>
        {editing && (
          <button
            type="button"
            className="btn btnSm"
            onClick={() => {
              setEditing(false);
              setErr("");
            }}
            disabled={loading}
          >
            {t("lecturer.gradeEditCancelButton")}
          </button>
        )}
      </div>
      {err && (
        <div className="err" style={{ marginTop: 6 }}>
          {err}
        </div>
      )}
    </form>
  );
}

function FinalizeCell({ row, onDone }: { row: Row; onDone: () => void }) {
  const { t } = useTranslation();
  const m = row.open_tokosavorum_milestone;
  const block = row.tokosavorum_by_milestone?.find((x) => x.milestone_number === m);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  if (typeof m !== "number" || !block || block.count < 1) {
    return <span className="small">—</span>;
  }
  const milestoneNumber: number = m;

  async function onClick() {
    setErr("");
    setLoading(true);
    try {
      await committeeTokosavorumFinalize(row.id, milestoneNumber);
      onDone();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : t("committee.tokosErrorGeneric"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="small" style={{ minWidth: 200, maxWidth: 320 }}>
      <div style={{ marginBottom: 6 }}>
        {t("committee.tokosDraftAvg", { avg: block.average ?? "—", count: block.count })}
      </div>
      {block.count < MIN_GRADES_TO_FINALIZE && (
        <div className="small" style={{ marginBottom: 8, color: "var(--muted)" }}>
          {t("committee.tokosNeedNGradesToFinalize", { n: MIN_GRADES_TO_FINALIZE })}
        </div>
      )}
      <button
        type="button"
        className="btn btnSm"
        disabled={loading || block.count < MIN_GRADES_TO_FINALIZE}
        onClick={onClick}
      >
        {loading ? "…" : t("committee.tokosFinalizeMilestone", { n: milestoneNumber })}
      </button>
      {err && (
        <div className="err" style={{ marginTop: 6 }}>
          {err}
        </div>
      )}
    </div>
  );
}

function MilestoneColumn({
  row,
  m,
}: {
  row: Row;
  m: number;
}) {
  const { t } = useTranslation();
  const block = row.tokosavorum_by_milestone?.find((x) => x.milestone_number === m);
  const st = milestoneState(row, m);

  const border =
    st === "blocked" ? "1px dashed rgba(255,255,255,.18)" : "1px solid var(--border)";

  const label =
    st === "passed"
      ? t("committee.tokosStatusPassed")
      : st === "failed"
        ? t("committee.tokosStatusFailed")
        : st === "open"
          ? t("committee.tokosStatusOpen")
          : st === "blocked"
            ? t("committee.tokosStatusBlocked")
            : t("committee.tokosStatusPending");

  return (
    <div
      className="committeeTokosMilestoneCard"
      style={{
        border,
        borderLeftWidth: 4,
        borderLeftStyle: "solid",
        borderTopColor: "var(--border)",
        borderRightColor: "var(--border)",
        borderBottomColor: "var(--border)",
        borderLeftColor:
          st === "passed"
            ? "rgba(52,211,153,.75)"
            : st === "failed"
              ? "rgba(255,77,109,.75)"
              : st === "open"
                ? "rgba(45,226,230,.85)"
                : st === "blocked"
                  ? "rgba(255,255,255,.12)"
                  : "rgba(255,255,255,.08)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <strong style={{ fontSize: "0.95rem" }}>{t("committee.tokosMilestoneTitle", { n: m })}</strong>
        <span className={`badge ${st === "open" ? "badgeSuccess" : st === "failed" ? "badgeDanger" : "badgeMuted"}`}>
          {label}
        </span>
      </div>
      {block && block.count > 0 ? (
        <>
          <div className="small" style={{ color: "var(--muted)" }}>
            {t("committee.tokosAverage")}:{" "}
            <strong style={{ color: "var(--text)" }}>
              {block.average ?? "—"}
              {block.average != null ? ` (${toRawOutOfTen(m, Number(block.average))}/10)` : ""}
            </strong>
            {" · "}
            {t("committee.tokosScoresRaw", { scores: block.scores.join(", ") })}
          </div>
          <ul className="committeeTokosMilestoneList">
            {(block.grades ?? []).map((g, idx) => (
              <li key={`${m}-${idx}-${g.graded_by ?? ""}-${g.score}`}>
                <span style={{ color: "var(--text)" }}>{g.graded_by ?? "—"}</span>
                {" — "}
                <strong>
                  {g.score} ({toRawOutOfTen(m, Number(g.score))}/10)
                </strong>
                {g.comment?.trim() ? (
                  <div style={{ marginTop: 2, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{g.comment}</div>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="small" style={{ margin: 0, color: "var(--muted)" }}>
          {st === "blocked" ? t("committee.tokosNoAccess") : t("committee.tokosNoGradesYet")}
        </p>
      )}
    </div>
  );
}

function SubmissionTokosPanel({ row, onDone }: { row: Row; onDone: () => void }) {
  const { t } = useTranslation();
  const hp = row.tokosavorum_highest_passed ?? 0;
  const lf = row.tokosavorum_last_failed_milestone;

  return (
    <div className="cardPanel committeeTokosSubmission">
      <div className="committeeTokosHeader">
        <div>
          <div className="committeeTokosTitleRow">
            <span style={{ color: "var(--muted)", fontWeight: 600 }}>#{row.id}</span>
            {" · "}
            <span>{row.student_name ?? `#${row.student_id}`}</span>
          </div>
          <div className="committeeTokosSubjectRow">
            <span className="committeeTokosMetaLabel">{t("committee.tokosSubjectLabel")}</span>
            {row.subject_name ?? "—"}
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "flex-end" }}>
          <span className="badge badgeMuted">
            {t("committee.tokosPassedM", { n: hp })}
          </span>
          {lf != null && (
            <span className="badge badgeDanger">
              {t("committee.tokosLastFailM", { n: lf })}
            </span>
          )}
          {typeof row.open_tokosavorum_milestone === "number" ? (
            <span className="badge badgeSuccess">
              {t("committee.tokosOpenMNumber", { n: row.open_tokosavorum_milestone })}
            </span>
          ) : (
            <span className="badge badgeMuted">{t("committee.tokosOpenNone")}</span>
          )}
        </div>
      </div>

      <div className="committeeTokosMilestoneGrid">
        {rowMilestones(row).map((m) => (
          <MilestoneColumn key={m} row={row} m={m} />
        ))}
      </div>

      <div className="committeeTokosActions">
        <div>
          <div className="small" style={{ marginBottom: 8, fontWeight: 600, color: "var(--muted)" }}>
            {t("committee.tokosYourGrade")}
          </div>
          <TokosavorumGradeCell row={row} onDone={onDone} />
        </div>
        <div>
          <div className="small" style={{ marginBottom: 8, fontWeight: 600, color: "var(--muted)" }}>
            {t("committee.tokosFinalize")}
          </div>
          <FinalizeCell row={row} onDone={onDone} />
        </div>
      </div>
    </div>
  );
}

export default function CommitteeTokosavorum() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Row[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errMsg, setErrMsg] = useState("");

  const load = useCallback(() => {
    setIsLoading(true);
    setErrMsg("");
    committeeSubmissions()
      .then((data: unknown) => {
        setRows(Array.isArray(data) ? data : []);
      })
      .catch((e: unknown) => {
        setRows([]);
        setErrMsg(e instanceof Error ? e.message : t("committee.tokosLoadFailed"));
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <Card
      title={t("committee.tokosPageTitle")}
      right={
        <button type="button" className="btn btnSm" onClick={load} disabled={isLoading}>
          {t("committee.tokosRefresh")}
        </button>
      }
    >
      <p className="small" style={{ marginBottom: 16, lineHeight: 1.55 }}>
        {t("committee.tokosPageHint")}
      </p>
      {isLoading && <p className="small" style={{ marginBottom: 12 }}>{t("committee.tokosLoading")}</p>}
      {errMsg && <p className="small err" style={{ marginBottom: 12 }}>{errMsg}</p>}
      {!isLoading && !errMsg && rows.length === 0 && <p className="small">{t("committee.noSubmissions")}</p>}
      {!isLoading &&
        rows.map((r) => (
          <SubmissionTokosPanel key={r.id} row={r} onDone={load} />
        ))}
    </Card>
  );
}
