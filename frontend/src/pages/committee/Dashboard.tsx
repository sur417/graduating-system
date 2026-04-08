import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

export default function CommitteeDashboard() {
  const { t } = useTranslation();
  return (
    <div className="grid" style={{ gap: 24 }}>
      <div>
        <h1 className="pageTitle">{t("committee.dashboardTitle")}</h1>
        <p className="pageSubtitle">{t("committee.dashboardSubtitle")}</p>
      </div>

      <div className="grid grid2">
        <Link to="/committee/submissions" className="quickLink">
          <span className="quickLinkTitle">{t("nav.submissions")}</span>
          <span className="quickLinkDesc">{t("committee.viewSubmissions")}</span>
        </Link>
      </div>
    </div>
  );
}
