import { Navigate } from "react-router-dom";
import { getRole, getToken } from "./auth";
import type { Role } from "./auth";

export default function ProtectedRoute({
  allow,
  children,
}: {
  allow: Role[];
  children: React.ReactNode;
}) {
  const token = getToken();
  const role = getRole();

  if (!token || !role) return <Navigate to="/login" replace />;
  if (!allow.includes(role)) return <Navigate to="/unauthorized" replace />;

  return <>{children}</>;
}
