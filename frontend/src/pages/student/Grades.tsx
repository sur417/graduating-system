import { Fragment, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { studentGrades } from "../../api/api";

type GradeEntry = {
  score: number;
  comment: string;
  graded_by: string | null;
  kind: string;
};

type TimelineStep = {
  graded_at: string | null;
  step_kind: string;
  score: number;
  milestone_number?: number;
  graded_by: string | null;
  comment: string;
  review_scores_so_far: number[];
  average_review: number | null;
  tokosavorum_part?: number | null;
  defense_part?: number | null;
  final_score: number | null;
  edited_at?: string | null;
};

type TokosMilestoneRow = {
  milestone_number: number;
  scores: number[];
  count: number;
  average: number | null;
  grades: GradeEntry[];
};

type SubmissionGrades = {
  submission_id: number;
  subject_name: string | null;
  work_kind?: string;
  filename: string | null;
  status: string;
  reviews: GradeEntry[];
  defenses: GradeEntry[];
  average_review: number | null;
  average_defense?: number | null;
  tokosavorum_part?: number | null;
  defense_part?: number | null;
  tokosavorum_part_max?: number;
  defense_part_max?: number;
  defense_score_cap?: number;
  final_score: number | null;
  final_score_max?: number;
  applicable_milestones?: number[];
  grading_timeline?: TimelineStep[];
  committee_tokosavorum_by_milestone?: TokosMilestoneRow[];
  tokosavorum_highest_passed?: number;
  tokosavorum_last_failed_milestone?: number | null;
  open_tokosavorum_milestone?: number | null;
};

function dash(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return String(n);
}

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString("hy-AM", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return iso;
  }
}

function toRawOutOfTen(milestone: number, scaled: number): number {
  if (!Number.isFinite(scaled)) return 0;
  if (milestone === 1) return Math.max(0, Math.min(10, Math.round(scaled / 4)));
  if (milestone === 2) return Math.max(0, Math.min(10, Math.round((scaled - 40) / 3)));
  return Math.max(0, Math.min(10, Math.round((scaled - 70) / 3)));
}

export default function Grades() {
  const { t } = useTranslation();
  const [items, setItems] = useState<SubmissionGrades[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  const refresh = useCallback(async (withSpinner: boolean) => {
    if (withSpinner) setLoading(true);
    try {
      const data = await studentGrades();
      setItems(Array.isArray(data) ? (data as SubmissionGrades[]) : []);
      setMsg("");
    } catch {
      if (withSpinner) {
        setItems([]);
        setMsg("Could not load grades.");
      }
    } finally {
      if (withSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh(true);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh(false);
    }, 55000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const noteParts = (s: SubmissionGrades): string[] => {
    const parts: string[] = [];
    s.reviews.forEach((r, i) => {
      const who = r.graded_by || `Տոկոսավորում ${i + 1}`;
      if (r.comment?.trim()) parts.push(`${who}: ${r.comment.trim()}`);
    });
    s.defenses.forEach((d) => {
      const who = d.graded_by || "Հանձնաժողով";
      if (d.comment?.trim()) parts.push(`${who}: ${d.comment.trim()}`);
    });
    (s.committee_tokosavorum_by_milestone ?? []).forEach((m) => {
      m.grades.forEach((g) => {
        const who = g.graded_by || `Հանձնաժողով (քայլ ${m.milestone_number})`;
        if (g.comment?.trim()) parts.push(`${who}: ${g.comment.trim()}`);
      });
    });
    return parts;
  };

  return (
    <div className="cardPanel">
      <h1 className="pageTitle">Հանձնաժողովի / տոկոսավորման գնահատում</h1>
      <p className="pageSubtitle">
        Վերջնական գնահատականը հաշվարկվում է երկու մասով՝ <strong>տոկոսավորման մաս</strong>
        (հանձնաժողովի փուլային քայլերի միջինը՝ սանդղակված) + <strong>պաշտպանության մաս</strong>
        (հանձնաժողովի անդամների միջին միավորը)։ Ավարտականի դեպքում սանդղակները՝ <strong>0–30 + 0–70 = 0–100</strong>,
        իսկ կուրսայինի դեպքում՝ <strong>0–20 + 0–80 = 0–100</strong>։ Էջը ինքն թարմացվում է ~1
        րոպեը մեկ (երբ ներդիրը բաց է)։
      </p>

      {loading && <p className="small">Loading…</p>}
      {msg && <p className="err">{msg}</p>}

      {!loading && !msg && items.length === 0 && <p className="small">Դեռ ներկայացումներ չկան։</p>}

      {!loading && items.length > 0 && (
        <div className="tableWrap" style={{ marginTop: 16 }}>
          <table className="table gradesRubricTable">
            <thead>
              <tr>
                <th>ID</th>
                <th>Առարկա / ֆայլ</th>
                <th className="gradesNumCol">Տոկոսավորում 1</th>
                <th className="gradesNumCol">Տոկոսավորում 2</th>
                <th className="gradesNumCol">Տոկոսավորման մաս</th>
                <th className="gradesNumCol">Պաշտպանության մաս</th>
                <th className="gradesNumCol">Վերջնական գնահատական</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => {
                const t1 = s.reviews[0]?.score;
                const t2 = s.reviews[1]?.score;
                const tokosPartMax = s.tokosavorum_part_max ?? (s.work_kind === "course" ? 20 : 30);
                const defensePartMax = s.defense_part_max ?? (s.work_kind === "course" ? 80 : 70);
                const finalMax = s.final_score_max ?? (tokosPartMax + defensePartMax);
                const hasTokos =
                  (s.committee_tokosavorum_by_milestone ?? []).some((m) => m.count > 0);
                const hasAny =
                  s.reviews.length > 0 ||
                  s.defenses.length > 0 ||
                  s.final_score != null ||
                  hasTokos;
                const workTitle = [s.subject_name, s.filename].filter(Boolean).join(" · ") || "—";
                const notes = noteParts(s);
                const timeline = s.grading_timeline ?? [];

                return (
                  <Fragment key={s.submission_id}>
                    <tr>
                      <td>
                        <strong>#{s.submission_id}</strong>
                        <div className="small" style={{ marginTop: 4 }}>
                          <span className="badge badgeMuted">{s.status}</span>
                        </div>
                      </td>
                      <td className="small" style={{ maxWidth: 280 }}>
                        {workTitle}
                        <div className="small" style={{ marginTop: 4 }}>
                          <span className="badge badgeMuted">
                            {s.work_kind === "course" ? t("admin.workKindCourse") : t("admin.workKindGraduation")}
                          </span>
                        </div>
                      </td>
                      <td className="gradesNumCol">{hasAny ? dash(t1) : "—"}</td>
                      <td className="gradesNumCol">{hasAny ? dash(t2) : "—"}</td>
                      <td className="gradesNumCol">
                        {hasAny && s.tokosavorum_part != null ? (
                          <>
                            <strong>{dash(s.tokosavorum_part)}</strong>
                            <div className="small" style={{ marginTop: 4, color: "var(--muted)" }}>/ {tokosPartMax}</div>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="gradesNumCol">
                        {hasAny && s.defense_part != null ? (
                          <>
                            <strong>{dash(s.defense_part)}</strong>
                            <div className="small" style={{ marginTop: 4, color: "var(--muted)" }}>/ {defensePartMax}</div>
                            {s.defenses.length > 1 && (
                              <div className="small" style={{ marginTop: 4 }}>
                                ({s.defenses.length} գնահ.)
                              </div>
                            )}
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="gradesNumCol">
                        {hasAny && s.final_score != null ? (
                          <>
                            <strong style={{ fontSize: "1.05rem" }}>{s.final_score}</strong>
                            <div className="small" style={{ marginTop: 4, color: "var(--muted)" }}>/ {finalMax}</div>
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                    {notes.length > 0 && (
                      <tr className="gradesRubricNoteRow">
                        <td colSpan={7} className="small" style={{ paddingTop: 6, paddingBottom: 14 }}>
                          {notes.join(" · ")}
                        </td>
                      </tr>
                    )}
                    {hasTokos && (
                      <tr className="gradesRubricNoteRow">
                        <td colSpan={7} className="small" style={{ paddingTop: 6, paddingBottom: 8 }}>
                          <strong>
                            Հանձնաժողովի տոկոսավորում
                            {s.work_kind === "course"
                              ? " (M1: 0–40, M2: 40–70)"
                              : " (M1: 0–40, M2: 40–70, M3: 70–100)"}.
                          </strong>{" "}
                          Անցած քայլեր՝{" "}
                          {s.tokosavorum_highest_passed ?? 0}
                          {s.tokosavorum_last_failed_milestone != null && (
                            <>
                              {" "}
                              · վերջին ձախողում՝ քայլ {s.tokosavorum_last_failed_milestone}
                            </>
                          )}
                          {s.open_tokosavorum_milestone != null && (
                            <> · ընթացիկ բաց քայլ՝ {s.open_tokosavorum_milestone}</>
                          )}
                          <div style={{ marginTop: 6 }}>
                            {(s.committee_tokosavorum_by_milestone ?? []).map((m) => (
                              <span key={m.milestone_number} style={{ marginRight: 12 }}>
                                Քայլ {m.milestone_number}:{" "}
                                {m.scores
                                  .map((x) => `${x} (${toRawOutOfTen(m.milestone_number, Number(x))}/10)`)
                                  .join(", ")}{" "}
                                → միջին {dash(m.average)}
                                {m.average != null ? ` (${toRawOutOfTen(m.milestone_number, Number(m.average))}/10)` : ""}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                    {timeline.length > 0 && (
                      <tr className="gradesTimelineWrap">
                        <td colSpan={7}>
                          <div className="gradesTimeline">
                            <div className="gradesTimelineTitle">Ժամանակագրություն (քայլ առ քայլ)</div>
                            {timeline.map((step, idx) => {
                              const isDefense = step.step_kind === "defense";
                              const edited = !!step.edited_at;
                              return (
                                <div
                                  key={idx}
                                  className={[
                                    "gradesTimelineStep",
                                    isDefense ? "isDefense" : "isReview",
                                    edited ? "isEdited" : "",
                                  ]
                                    .filter(Boolean)
                                    .join(" ")}
                                >
                                  <span className="gradesTimelineDot" aria-hidden />
                                  <div className="gradesTimelineMeta">
                                    <span className={isDefense ? "badge badgeSuccess" : "badge badgeMuted"}>
                                      {isDefense ? "Պաշտպանություն" : "Տոկոսավորում"}
                                    </span>
                                    <time dateTime={step.graded_at ?? undefined}>{formatWhen(step.graded_at)}</time>
                                    {edited && (
                                      <span
                                        className="gradesTimelineEditedBadge"
                                        title={`Խմբագրվել է ${formatWhen(step.edited_at ?? null)}`}
                                      >
                                        ✎ խմբագրված
                                      </span>
                                    )}
                                  </div>
                                  <div className="gradesTimelineScoreRow">
                                    <span className="gradesTimelineScoreBig">+{step.score}</span>
                                    <span className="small">{step.graded_by ?? "—"}</span>
                                  </div>
                                  {step.comment ? (
                                    <div className="gradesTimelineComment">{step.comment}</div>
                                  ) : null}
                                  <div className="gradesTimelineStats">
                                    <div className="gradesTimelineStat">
                                      <span>Միջին (այս քայլից հետո)</span>
                                      <strong>{dash(step.average_review)}</strong>
                                    </div>
                                    <div className="gradesTimelineStat isFinal">
                                      <span>Վերջնական (այս քայլից հետո)</span>
                                      <strong>{dash(step.final_score)}</strong>
                                    </div>
                                  </div>
                                  {step.review_scores_so_far.length > 0 && (
                                    <div className="gradesTimelineScores">
                                      Տոկոսավորումների միավորներ այս պահին՝ {step.review_scores_so_far.join(", ")}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!loading &&
        items.length > 0 &&
        !items.some(
          (s) =>
            s.reviews.length ||
            s.defenses.length ||
            (s.committee_tokosavorum_by_milestone ?? []).some((m) => m.count > 0)
        ) &&
        !msg && (
        <p className="small" style={{ marginTop: 12 }}>
          Գնահատականներ դեռ չկան։ Սպասեք դասախոսների և հանձնաժողովի գնահատումներին։
        </p>
      )}
    </div>
  );
}
