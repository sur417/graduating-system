import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import Unauthorized from "./pages/Unauthorized";
import ProtectedRoute from "./auth/ProtectedRoute";

import StudentDashboard from "./pages/student/Dashboard";
import Submit from "./pages/student/Submit";
import StudentSubmissions from "./pages/student/Submissions";
import Grades from "./pages/student/Grades";
import Subjects from "./pages/student/Subjects";

import LecturerDashboard from "./pages/lecturer/Dashboard";
import Submissions from "./pages/lecturer/Submissions";
import GradeSubmission from "./pages/lecturer/GradeSubmission";

import AdminDashboard from "./pages/admin/Dashboard";
import CommitteeDashboard from "./pages/committee/Dashboard";
import CommitteeSubmissions from "./pages/committee/Submissions";
import CommitteeTokosavorum from "./pages/committee/Tokosavorum";
import ChatPage from "./pages/Chat";

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        {/* Student */}
        <Route
          path="/student"
          element={
            <ProtectedRoute allow={["student"]}>
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/submit"
          element={
            <ProtectedRoute allow={["student"]}>
              <Submit />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/submissions"
          element={
            <ProtectedRoute allow={["student"]}>
              <StudentSubmissions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/grades"
          element={
            <ProtectedRoute allow={["student"]}>
              <Grades />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/subjects"
          element={
            <ProtectedRoute allow={["student"]}>
              <Subjects />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/chat"
          element={
            <ProtectedRoute allow={["student"]}>
              <ChatPage />
            </ProtectedRoute>
          }
        />

        {/* Lecturer */}
        <Route
          path="/lecturer"
          element={
            <ProtectedRoute allow={["lecturer"]}>
              <LecturerDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lecturer/submissions"
          element={
            <ProtectedRoute allow={["lecturer"]}>
              <Submissions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lecturer/grade"
          element={
            <ProtectedRoute allow={["lecturer"]}>
              <GradeSubmission />
            </ProtectedRoute>
          }
        />
        <Route
          path="/lecturer/chat"
          element={
            <ProtectedRoute allow={["lecturer"]}>
              <ChatPage />
            </ProtectedRoute>
          }
        />

        {/* Admin */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allow={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* Committee */}
        <Route
          path="/committee"
          element={
            <ProtectedRoute allow={["committee"]}>
              <CommitteeDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/committee/submissions"
          element={
            <ProtectedRoute allow={["committee"]}>
              <CommitteeSubmissions />
            </ProtectedRoute>
          }
        />
        <Route
          path="/committee/tokosavorum"
          element={
            <ProtectedRoute allow={["committee"]}>
              <CommitteeTokosavorum />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Layout>
  );
}
