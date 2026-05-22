import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { studentDashboard } from "../../api/api";
import { apiErrorText } from "../../utils/apiErrorText";
import Card from "../../components/Card";

type ScheduleRow = {
  work_kind: string;
  first_tokosavorum_at: string | null;
  second_tokosavorum_at: string | null;
  third_tokosavorum_at: string | null;
  defense_deadline_at: string | null;
};
type DashboardNotification = {
  type: string;
  work_kind?: string;
  defense_deadline_at?: string | null;
};

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export default function StudentDashboard() {
  const { t } = useTranslation();
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [notifications, setNotifications] = useState<DashboardNotification[]>([]);
  const [dismissedNotificationKeys, setDismissedNotificationKeys] = useState<string[]>([]);
  const [loadErr, setLoadErr] = useState("");

  const loadSchedules = useCallback(async (withSpinner: boolean) => {
    if (withSpinner) setLoadErr("");
    try {
      const data = await studentDashboard();
      if (!data || typeof data !== "object") {
        setSchedules([]);
        return;
      }
      const w = (data as { work_kind_schedules?: unknown }).work_kind_schedules;
      const arr = Array.isArray(w) ? (w as ScheduleRow[]) : [];
      setSchedules(arr);
      const n = (data as { notifications?: unknown }).notifications;
      setNotifications(Array.isArray(n) ? (n as DashboardNotification[]) : []);
      setLoadErr("");
    } catch (e: unknown) {
      if (withSpinner) {
        setSchedules([]);
        setNotifications([]);
        setLoadErr(apiErrorText(e, t));
      }
    }
  }, []);

  useEffect(() => {
    void loadSchedules(true);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadSchedules(false);
    }, 30000);
    const onVis = () => {
      if (document.visibilityState === "visible") void loadSchedules(false);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loadSchedules]);

  const visibleNotifications = notifications.filter((n) => {
    const key = `${n.type}:${n.work_kind ?? ""}:${n.defense_deadline_at ?? ""}`;
    return !dismissedNotificationKeys.includes(key);
  });

  return (
    <div className="grid" style={{ gap: 24 }}>
      <div>
        <h1 className="pageTitle">{t("student.dashboardTitle")}</h1>
        <p className="pageSubtitle">{t("student.dashboardSubtitle")}</p>
      </div>

      <Card title={t("student.schedulesTitle")}>
        {visibleNotifications.length > 0 && (
          <div
            style={{
              marginBottom: 12,
              padding: 12,
              borderRadius: 10,
              border: "1px solid rgba(220,38,38,.35)",
              background: "rgba(220,38,38,.08)",
            }}
          >
            {visibleNotifications.map((n, idx) => {
              const key = `${n.type}:${n.work_kind ?? ""}:${n.defense_deadline_at ?? ""}`;
              return (
                <div
                  key={key}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 10,
                    marginTop: idx === 0 ? 0 : 8,
                  }}
                >
                  <p className="small" style={{ margin: 0 }}>
                    {n.type === "pre_deadline_no_submission"
                      ? t("student.preDeadlineInAppAlert", {
                          workKind: n.work_kind === "course" ? t("admin.workKindCourse") : t("admin.workKindGraduation"),
                          deadline: formatWhen(n.defense_deadline_at ?? null),
                        })
                      : t("student.preDeadlineInAppAlertGeneric")}
                  </p>
                  <button
                    type="button"
                    className="btn btnSm"
                    style={{ padding: "2px 8px", lineHeight: 1.2 }}
                    onClick={() =>
                      setDismissedNotificationKeys((prev) => (prev.includes(key) ? prev : [...prev, key]))
                    }
                    aria-label="Dismiss alert"
                    title="Dismiss"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <p className="small" style={{ marginBottom: 12 }}>
          {t("student.schedulesIntro")}
        </p>
        <p className="small" style={{ marginBottom: 12, color: "var(--muted)" }}>
          {t("student.schedulesAutoRefreshHint")}
        </p>
        <p className="small" style={{ marginBottom: 12, color: "var(--muted)" }}>
          {t("student.preDeadlineEmailHint")}
        </p>
        {loadErr && <p className="small err" style={{ marginBottom: 12 }}>{loadErr}</p>}
        {!loadErr &&
          schedules.length > 0 &&
          schedules.every((s) => !s.first_tokosavorum_at && !s.second_tokosavorum_at && !s.third_tokosavorum_at && !s.defense_deadline_at) && (
            <p className="small" style={{ marginBottom: 12, color: "var(--muted)" }}>
              {t("student.schedulesEmptyHint")}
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
              <div className="small" style={{ marginBottom: 4 }}>
                {t("student.thirdTokosavorum")}: {formatWhen(s.third_tokosavorum_at)}
              </div>
              <div className="small">
                {t("student.defenseDeadline")}: {formatWhen(s.defense_deadline_at)}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid2">
        <Link to="/student/submit" className="quickLink">
          <span className="quickLinkTitle">{t("nav.submit")}</span>
          <span className="quickLinkDesc">{t("student.submitDesc")}</span>
        </Link>
        <Link to="/student/submissions" className="quickLink">
          <span className="quickLinkTitle">{t("nav.submissions")}</span>
          <span className="quickLinkDesc">{t("student.submissionsDesc")}</span>
        </Link>
        <Link to="/student/grades" className="quickLink">
          <span className="quickLinkTitle">{t("nav.grades")}</span>
          <span className="quickLinkDesc">{t("student.gradesDesc")}</span>
        </Link>
        <Link to="/student/subjects" className="quickLink">
          <span className="quickLinkTitle">{t("nav.subjects")}</span>
          <span className="quickLinkDesc">{t("student.subjectsDesc")}</span>
        </Link>
      </div>
    </div>
  );
}
