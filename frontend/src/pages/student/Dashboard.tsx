import { Link } from "react-router-dom";

export default function StudentDashboard() {
  return (
    <div className="grid" style={{ gap: 24 }}>
      <div>
        <h1 className="pageTitle">Student Dashboard</h1>
        <p className="pageSubtitle">Submit assignments, track submissions, and view your grades.</p>
      </div>

      <div className="grid grid2">
        <Link to="/student/submit" className="quickLink">
          <span className="quickLinkTitle">Submit assignment</span>
          <span className="quickLinkDesc">Upload a PDF for a subject</span>
        </Link>
        <Link to="/student/submissions" className="quickLink">
          <span className="quickLinkTitle">My submissions</span>
          <span className="quickLinkDesc">View submission history and status</span>
        </Link>
        <Link to="/student/grades" className="quickLink">
          <span className="quickLinkTitle">My grades</span>
          <span className="quickLinkDesc">See scores and feedback from lecturers</span>
        </Link>
        <Link to="/student/subjects" className="quickLink">
          <span className="quickLinkTitle">Subjects</span>
          <span className="quickLinkDesc">Browse available subjects</span>
        </Link>
      </div>
    </div>
  );
}
