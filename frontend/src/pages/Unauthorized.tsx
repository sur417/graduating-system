import { Link } from "react-router-dom";

export default function Unauthorized() {
  return (
    <div className="authCard" style={{ textAlign: "center" }}>
      <h1 className="pageTitle">Access denied</h1>
      <p className="pageSubtitle">You don’t have permission to view this page.</p>
      <Link to="/" className="btn btnPrimary">Go to home</Link>
    </div>
  );
}
