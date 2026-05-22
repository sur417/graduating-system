import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

export default function LecturerDashboard() {
  const { t } = useTranslation();
  return (
    <div className="grid" style={{ gap: 24 }}>
      <div>
        <h1 className="pageTitle">{t("lecturer.dashboardTitle")}</h1>
        <p className="pageSubtitle">{t("lecturer.dashboardSubtitle")}</p>
      </div>

      <div className="grid grid2">
        <Link to="/lecturer/submissions" className="quickLink">
          <span className="quickLinkTitle">{t("nav.submissions")}</span>
          <span className="quickLinkDesc">{t("lecturer.submissionsDesc")}</span>
        </Link>
        <Link to="/lecturer/grade" className="quickLink">
          <span className="quickLinkTitle">{t("lecturer.gradeSubmissionTitle")}</span>
          <span className="quickLinkDesc">{t("lecturer.gradeSubmissionDesc")}</span>
        </Link>
      </div>
    </div>
  );
}
