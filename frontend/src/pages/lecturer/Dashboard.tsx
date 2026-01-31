import { Link } from "react-router-dom";

export default function LecturerDashboard() {
  return (
    <div className="grid" style={{ gap: 24 }}>
      <div>
        <h1 className="pageTitle">Lecturer Dashboard</h1>
        <p className="pageSubtitle">Review submissions and assign grades.</p>
      </div>

      <div className="grid grid2">
        <Link to="/lecturer/submissions" className="quickLink">
          <span className="quickLinkTitle">Submissions</span>
          <span className="quickLinkDesc">View all student submissions and grade them</span>
        </Link>
        <Link to="/lecturer/grade" className="quickLink">
          <span className="quickLinkTitle">Grade submission</span>
          <span className="quickLinkDesc">Enter a score and comment for a submission</span>
        </Link>
      </div>
    </div>
  );
}
