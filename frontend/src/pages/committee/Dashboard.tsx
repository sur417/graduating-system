import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { committeeDashboard, committeePutWorkKindSchedule, type WorkKind } from "../../api/api";
import Card from "../../components/Card";

type CommitteeScope = {
  department_id: number | null;
  department_name: string | null;
  submissions_filtered_by_department: boolean;
};

type ScheduleRow = {
  work_kind: string;
  first_tokosavorum_at: string | null;
  second_tokosavorum_at: string | null;
  third_tokosavorum_at: string | null;
  defense_deadline_at: string | null;
};

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDatetimeLocalValue(v: string): string | null {
  if (!v || !v.trim()) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export default function CommitteeDashboard() {
  const { t } = useTranslation();
  const [scope, setScope] = useState<CommitteeScope | null>(null);
  const [scopeErr, setScopeErr] = useState("");
  const [scopeLoading, setScopeLoading] = useState(true);
  const [showScopeHelp, setShowScopeHelp] = useState(false);
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [scheduleEdit, setScheduleEdit] = useState<Record<string, { first: string; second: string; third: string; defense: string }>>({});
  const [scheduleSaving, setScheduleSaving] = useState<string | null>(null);
  const [scheduleMsg, setScheduleMsg] = useState("");
  const [isChair, setIsChair] = useState(false);
  const [chairName, setChairName] = useState<string | null>(null);
  /** Prefer reading at Save time: DOM updates immediately; React state may lag one frame after picker closes. */
  const firstInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const secondInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const thirdInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const defenseInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    let cancelled = false;
    setScopeLoading(true);
    setScopeErr("");
    committeeDashboard()
      .then((data: unknown) => {
        if (cancelled || !data || typeof data !== "object") return;
        const d = data as Record<string, unknown>;
        setIsChair(Boolean(d.committee_is_chair));
        setChairName(typeof d.committee_chair_name === "string" ? d.committee_chair_name : null);
        setScope({
          department_id: typeof d.department_id === "number" ? d.department_id : d.department_id === null ? null : null,
          department_name: typeof d.department_name === "string" ? d.department_name : null,
          submissions_filtered_by_department: Boolean(d.submissions_filtered_by_department),
        });
        const w = d.work_kind_schedules;
        const arr = Array.isArray(w) ? (w as ScheduleRow[]) : [];
        setSchedules(arr);
        const next: Record<string, { first: string; second: string; third: string; defense: string }> = {};
        for (const r of arr) {
          next[r.work_kind] = {
            first: toDatetimeLocalValue(r.first_tokosavorum_at),
            second: toDatetimeLocalValue(r.second_tokosavorum_at),
            third: toDatetimeLocalValue(r.third_tokosavorum_at),
            defense: toDatetimeLocalValue(r.defense_deadline_at),
          };
        }
        setScheduleEdit(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) setScopeErr(e instanceof Error ? e.message : "Could not load committee scope.");
      })
      .finally(() => {
        if (!cancelled) setScopeLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const saveSchedule = useCallback(
    async (workKind: WorkKind) => {
      setScheduleMsg("");
      setScheduleSaving(workKind);
      try {
        const ed = scheduleEdit[workKind];
        if (!ed) {
          setScheduleMsg(t("committee.scheduleNotReady"));
          return;
        }
        const domFirst = firstInputRefs.current[workKind]?.value?.trim() ?? "";
        const domSecond = secondInputRefs.current[workKind]?.value?.trim() ?? "";
        const domThird = thirdInputRefs.current[workKind]?.value?.trim() ?? "";
        const domDefense = defenseInputRefs.current[workKind]?.value?.trim() ?? "";
        const firstSrc = domFirst || ed.first?.trim() || "";
        const secondSrc = domSecond || ed.second?.trim() || "";
        const thirdSrc = domThird || ed.third?.trim() || "";
        const defSrc = domDefense || ed.defense?.trim() || "";
        const bodyFirst = fromDatetimeLocalValue(firstSrc);
        const bodySecond = fromDatetimeLocalValue(secondSrc);
        const bodyThird = fromDatetimeLocalValue(thirdSrc);
        const bodyDef = fromDatetimeLocalValue(defSrc);
        if (!bodyFirst && !bodySecond && !bodyThird && !bodyDef) {
          setScheduleMsg(t("committee.scheduleNeedOneDate"));
          return;
        }
        await committeePutWorkKindSchedule(workKind, {
          first_tokosavorum_at: bodyFirst,
          second_tokosavorum_at: bodySecond,
          third_tokosavorum_at: bodyThird,
          defense_deadline_at: bodyDef,
        });
        const data = await committeeDashboard();
        const d = (data && typeof data === "object" ? (data as Record<string, unknown>) : {}) as Record<string, unknown>;
        setIsChair(Boolean(d.committee_is_chair));
        setChairName(typeof d.committee_chair_name === "string" ? d.committee_chair_name : null);
        const w = d.work_kind_schedules;
        const arr = Array.isArray(w) ? (w as ScheduleRow[]) : [];
        setSchedules(arr);
        const next: Record<string, { first: string; second: string; third: string; defense: string }> = {};
        for (const r of arr) {
          next[r.work_kind] = {
            first: toDatetimeLocalValue(r.first_tokosavorum_at),
            second: toDatetimeLocalValue(r.second_tokosavorum_at),
            third: toDatetimeLocalValue(r.third_tokosavorum_at),
            defense: toDatetimeLocalValue(r.defense_deadline_at),
          };
        }
        setScheduleEdit(next);
        setScheduleMsg(t("committee.scheduleSaved"));
      } catch (e: unknown) {
        setScheduleMsg(e instanceof Error ? e.message : t("committee.scheduleSaveFailed"));
      } finally {
        setScheduleSaving(null);
      }
    },
    [scheduleEdit, t]
  );

  return (
    <div className="grid" style={{ gap: 24 }}>
      <div>
        <h1 className="pageTitle">{t("committee.dashboardTitle")}</h1>
        <p className="pageSubtitle">{t("committee.dashboardSubtitle")}</p>
      </div>

      <Card
        title={t("committee.departmentScopeTitle")}
        right={
          <button
            type="button"
            className="btn btnSm"
            onClick={() => setShowScopeHelp((v) => !v)}
            aria-expanded={showScopeHelp}
          >
            {showScopeHelp ? t("committee.scopeHelpHide") : t("committee.scopeHelpToggle")}
          </button>
        }
      >
        {scopeLoading && <p className="small" style={{ margin: 0 }}>{t("committee.scopeLoading")}</p>}
        {scopeErr && !scopeLoading && <p className="err" style={{ margin: 0 }}>{scopeErr}</p>}
        {!scopeLoading && !scopeErr && scope && (
          <p style={{ margin: 0, lineHeight: 1.5 }}>
            {scope.submissions_filtered_by_department && scope.department_name
              ? t("committee.departmentScopeAssigned", { name: scope.department_name })
              : t("committee.departmentScopeGlobal")}
          </p>
        )}
        {showScopeHelp && (
          <p className="small" style={{ margin: "12px 0 0", lineHeight: 1.55 }}>
            {t("committee.departmentScopeAdminNote")}
          </p>
        )}
      </Card>

      <Card title={t("committee.schedulesTitle")}>
        <p className="small" style={{ marginBottom: 12 }}>
          {t("committee.schedulesIntro")}
        </p>
        <p className="small" style={{ marginBottom: 12, color: "var(--muted)" }}>
          {t("student.preDeadlineEmailHint")}
        </p>
        <div className="small" style={{ marginBottom: 10, color: "var(--muted)" }}>
          {isChair
            ? t("committee.schedulesEditHintChair")
            : t("committee.schedulesReadOnlyHint", { name: chairName ?? "—" })}
        </div>
        {scheduleMsg && (
          <p className={scheduleMsg === t("committee.scheduleSaved") ? "msgSuccess" : "err"} style={{ marginBottom: 12 }}>
            {scheduleMsg}
          </p>
        )}
        <div className="grid" style={{ gap: 14 }}>
          {schedules.map((s) => (
            <div
              key={s.work_kind}
              style={{
                border: "1px solid var(--border, #e5e7eb)",
                borderRadius: 8,
                padding: 12,
              }}
            >
              <strong style={{ display: "block", marginBottom: 8 }}>
                {s.work_kind === "course" ? t("admin.workKindCourse") : t("admin.workKindGraduation")}
              </strong>
              <p className="small" style={{ margin: "0 0 8px", color: "var(--muted)" }}>
                {t("student.tokosavorumRound1Caption")}
              </p>
              <div className="small" style={{ marginBottom: 4 }}>
                {t("student.firstTokosavorum")}: {formatWhen(s.first_tokosavorum_at)}
              </div>
              <div className="small" style={{ marginBottom: 4 }}>
                {t("student.secondTokosavorum")}: {formatWhen(s.second_tokosavorum_at)}
              </div>
              <div className="small">
                {t("student.thirdTokosavorum")}: {formatWhen(s.third_tokosavorum_at)}
              </div>
              <div className="small">
                {t("student.defenseDeadline")}: {formatWhen(s.defense_deadline_at)}
              </div>
              {isChair && (
                <>
                  <div
                    style={{
                      marginTop: 12,
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                      gap: 10,
                    }}
                  >
                    <div className="formGroup" style={{ marginBottom: 0 }}>
                      <label className="formLabel">{t("student.firstTokosavorum")}</label>
                      <input
                        type="datetime-local"
                        className="input"
                        ref={(el) => {
                          firstInputRefs.current[s.work_kind] = el;
                        }}
                        value={scheduleEdit[s.work_kind]?.first ?? ""}
                        onChange={(e) =>
                          setScheduleEdit((prev) => ({
                            ...prev,
                            [s.work_kind]: {
                              ...(prev[s.work_kind] ?? { first: "", second: "", third: "", defense: "" }),
                              first: e.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="formGroup" style={{ marginBottom: 0 }}>
                      <label className="formLabel">{t("student.secondTokosavorum")}</label>
                      <input
                        type="datetime-local"
                        className="input"
                        ref={(el) => {
                          secondInputRefs.current[s.work_kind] = el;
                        }}
                        value={scheduleEdit[s.work_kind]?.second ?? ""}
                        onChange={(e) =>
                          setScheduleEdit((prev) => ({
                            ...prev,
                            [s.work_kind]: {
                              ...(prev[s.work_kind] ?? { first: "", second: "", third: "", defense: "" }),
                              second: e.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="formGroup" style={{ marginBottom: 0 }}>
                      <label className="formLabel">{t("student.thirdTokosavorum")}</label>
                      <input
                        type="datetime-local"
                        className="input"
                        ref={(el) => {
                          thirdInputRefs.current[s.work_kind] = el;
                        }}
                        value={scheduleEdit[s.work_kind]?.third ?? ""}
                        onChange={(e) =>
                          setScheduleEdit((prev) => ({
                            ...prev,
                            [s.work_kind]: {
                              ...(prev[s.work_kind] ?? { first: "", second: "", third: "", defense: "" }),
                              third: e.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="formGroup" style={{ marginBottom: 0 }}>
                      <label className="formLabel">{t("student.defenseDeadline")}</label>
                      <input
                        type="datetime-local"
                        className="input"
                        ref={(el) => {
                          defenseInputRefs.current[s.work_kind] = el;
                        }}
                        value={scheduleEdit[s.work_kind]?.defense ?? ""}
                        onChange={(e) =>
                          setScheduleEdit((prev) => ({
                            ...prev,
                            [s.work_kind]: {
                              ...(prev[s.work_kind] ?? { first: "", second: "", third: "", defense: "" }),
                              defense: e.target.value,
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="btn btnSm"
                      disabled={scheduleSaving === s.work_kind}
                      onClick={() => void saveSchedule((s.work_kind === "course" ? "course" : "graduation") as WorkKind)}
                    >
                      {scheduleSaving === s.work_kind ? "…" : t("committee.saveSchedule")}
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid2">
        <Link to="/committee/submissions" className="quickLink">
          <span className="quickLinkTitle">{t("nav.submissions")}</span>
          <span className="quickLinkDesc">{t("committee.viewSubmissions")}</span>
        </Link>
        <Link to="/committee/tokosavorum" className="quickLink">
          <span className="quickLinkTitle">{t("nav.committeeTokosavorum")}</span>
          <span className="quickLinkDesc">{t("nav.committeeTokosavorumDesc")}</span>
        </Link>
      </div>
    </div>
  );
}
