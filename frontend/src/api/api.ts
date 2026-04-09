// In dev: always use /api (Vite proxy to http://localhost:8000) so frontend and backend work together without CORS.
// In production: use VITE_API_URL from .env or fallback.
const API = import.meta.env.DEV
  ? "/api"
  : ((import.meta.env.VITE_API_URL as string) || "http://localhost:8000");

export type Role = "student" | "lecturer" | "admin" | "committee";

export type LoginResponse =
  | { access_token: string; token_type: string; role: Role }
  | { requires_otp: true; email_masked: string; role: Role };

async function handle(res: Response) {
  // #region agent log
  if (!res.ok) {
    fetch("http://127.0.0.1:7243/ingest/cb5a33d0-3ea9-4059-b47a-478c5451cf77", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: "api.ts:handle", message: "API response not ok", data: { status: res.status, statusText: res.statusText, url: res.url }, hypothesisId: "H1", timestamp: Date.now() }) }).catch(() => {});
  }
  // #endregion
  if (!res.ok) {
    const txt = await res.text();
    let msg = txt || "Request failed";
    try {
      const json = JSON.parse(txt);
      if (typeof json.detail === "string") msg = json.detail;
    } catch {
      // keep msg as txt
    }
    // #region agent log
    fetch("http://127.0.0.1:7243/ingest/cb5a33d0-3ea9-4059-b47a-478c5451cf77", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: "api.ts:handle", message: "API not ok", data: { status: res.status, msg }, hypothesisId: "H1", timestamp: Date.now() }) }).catch(() => {});
    // #endregion
    throw new Error(msg);
  }
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) return res.json();
  return res.text();
}

function authHeaders(): Record<string, string> {
  const token = localStorage.getItem("access_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}


const LOGIN_TIMEOUT_MS = 15000;

export async function loginApi(
  username: string,
  password: string,
  captcha_token: string
): Promise<LoginResponse> {
  const url = `${API}/auth/login`;
  const body = new URLSearchParams();
  body.append("username", username);
  body.append("password", password);
  body.append("captcha_token", captcha_token);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), LOGIN_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: controller.signal,
    });
  } catch (e: unknown) {
    clearTimeout(timeoutId);
    if (e instanceof Error && e.name === "AbortError") {
      // #region agent log
      fetch("http://127.0.0.1:7243/ingest/cb5a33d0-3ea9-4059-b47a-478c5451cf77", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ location: "api.ts:loginApi", message: "login aborted (timeout)", hypothesisId: "H5", timestamp: Date.now() }) }).catch(() => {});
      // #endregion
      throw new Error("LOGIN_TIMEOUT");
    }
    throw e;
  }
  clearTimeout(timeoutId);

  return handle(res) as Promise<LoginResponse>;
}

export async function verifyOtpApi(
  email: string,
  otp: string
): Promise<{ access_token: string; token_type: string; role: Role }> {
  const res = await fetch(`${API}/auth/verify-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, otp }),
  });
  return handle(res) as Promise<{ access_token: string; token_type: string; role: Role }>;
}

export async function resendOtpApi(email: string): Promise<{ message?: string }> {
  const res = await fetch(`${API}/auth/resend-otp`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  return handle(res) as Promise<{ message?: string }>;
}

export type RegisterResponse =
  | { message: string; id: number; email: string; role: Role }
  | { requires_otp: true; email_masked: string; role: Role };

/** Public registration: only students can register. With SMTP configured, returns requires_otp until email is verified. */
export async function registerApi(
  name: string,
  email: string,
  password: string,
  extras?: { phone?: string; group_code?: string }
): Promise<RegisterResponse> {
  const body: Record<string, unknown> = {
    name,
    email,
    password,
    role: "student",
  };
  if (extras?.phone?.trim()) body.phone = extras.phone.trim();
  if (extras?.group_code?.trim()) body.group_code = extras.group_code.trim();

  const res = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return handle(res) as Promise<RegisterResponse>;
}

/** STUDENT */
export async function studentDashboard() {
  const res = await fetch(`${API}/student/dashboard`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function studentSubjects() {
  const res = await fetch(`${API}/student/subjects`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function studentGrades() {
  const res = await fetch(`${API}/student/grades`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function studentSubmissions() {
  const res = await fetch(`${API}/student/submissions`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function submitAssignment(file: File, subject_id?: number) {
  const form = new FormData();
  form.append("file", file);
  if (subject_id != null) form.append("subject_id", String(subject_id));

  const res = await fetch(`${API}/student/submit`, {
    method: "POST",
    headers: { ...authHeaders() },
    body: form,
  });
  return handle(res);
}

/** LECTURER */
export async function lecturerDashboard() {
  const res = await fetch(`${API}/lecturer/dashboard`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function lecturerSubmissions() {
  const res = await fetch(`${API}/lecturer/submissions`, { headers: { ...authHeaders() } });
  return handle(res);
}

/** Download submission file (returns blob for save-as). */
export async function lecturerDownloadSubmission(submissionId: number): Promise<Blob> {
  const res = await fetch(`${API}/lecturer/submission/${submissionId}/download`, {
    headers: { ...authHeaders() },
  });
  if (!res.ok) {
    const txt = await res.text();
    let msg = txt || "Download failed";
    try {
      const json = JSON.parse(txt);
      if (typeof json.detail === "string") msg = json.detail;
    } catch {
      // keep msg
    }
    throw new Error(msg);
  }
  return res.blob();
}

export async function gradeSubmissionApi(submission_id: number, grade: number, comment: string) {
  const res = await fetch(`${API}/lecturer/grade/${submission_id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ score: grade, comment }),
  });
  return handle(res);
}

/** ADMIN */
export async function adminDashboard() {
  const res = await fetch(`${API}/admin/dashboard`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminUsers() {
  const res = await fetch(`${API}/admin/users`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminSubjects() {
  const res = await fetch(`${API}/admin/subjects`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminCreateSubject(
  name: string,
  lecturer_id: number | null = null,
  department_id: number | null = null
) {
  const res = await fetch(`${API}/admin/subjects`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, lecturer_id, department_id }),
  });
  return handle(res);
}

export async function adminUpdateSubject(
  id: number,
  payload: { name?: string; lecturer_id?: number | null; department_id?: number | null }
) {
  const res = await fetch(`${API}/admin/subjects/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return handle(res);
}

/** Admin: faculties */
export async function adminFaculties() {
  const res = await fetch(`${API}/admin/faculties`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminCreateFaculty(name: string) {
  const res = await fetch(`${API}/admin/faculties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name }),
  });
  return handle(res);
}

export async function adminUpdateFaculty(id: number, name: string) {
  const res = await fetch(`${API}/admin/faculties/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name }),
  });
  return handle(res);
}

export async function adminDeleteFaculty(id: number) {
  const res = await fetch(`${API}/admin/faculties/${id}`, { method: "DELETE", headers: { ...authHeaders() } });
  return handle(res);
}

/** Admin: departments */
export async function adminDepartments(facultyId?: number) {
  const url = facultyId != null ? `${API}/admin/departments?faculty_id=${facultyId}` : `${API}/admin/departments`;
  const res = await fetch(url, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminCreateDepartment(name: string, faculty_id: number) {
  const res = await fetch(`${API}/admin/departments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, faculty_id }),
  });
  return handle(res);
}

export async function adminUpdateDepartment(id: number, payload: { name?: string; faculty_id?: number }) {
  const res = await fetch(`${API}/admin/departments/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return handle(res);
}

export async function adminDeleteDepartment(id: number) {
  const res = await fetch(`${API}/admin/departments/${id}`, { method: "DELETE", headers: { ...authHeaders() } });
  return handle(res);
}

/** Admin: committee members */
export async function adminCommitteeMembers() {
  const res = await fetch(`${API}/admin/committee`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminAddCommitteeMember(name: string, email: string, password: string) {
  const res = await fetch(`${API}/admin/committee`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, email, password }),
  });
  return handle(res);
}

export async function adminDeleteCommitteeMember(userId: number) {
  const res = await fetch(`${API}/admin/committee/${userId}`, { method: "DELETE", headers: { ...authHeaders() } });
  return handle(res);
}

/** COMMITTEE */
export async function committeeDashboard() {
  const res = await fetch(`${API}/committee/dashboard`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function committeeSubmissions() {
  const res = await fetch(`${API}/committee/submissions`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function committeeDownloadSubmission(submissionId: number): Promise<Blob> {
  const res = await fetch(`${API}/committee/submission/${submissionId}/download`, {
    headers: { ...authHeaders() },
  });
  if (!res.ok) {
    const txt = await res.text();
    let msg = txt || "Download failed";
    try {
      const json = JSON.parse(txt);
      if (typeof json.detail === "string") msg = json.detail;
    } catch {
      // keep msg
    }
    throw new Error(msg);
  }
  return res.blob();
}

/** Admin: list students only */
export async function adminStudents() {
  const res = await fetch(`${API}/admin/students`, { headers: { ...authHeaders() } });
  return handle(res);
}

/** Admin: add a new student (name, email, password). Requires admin auth. */
export async function adminAddStudent(name: string, email: string, password: string) {
  const res = await fetch(`${API}/admin/students`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, email, password }),
  });
  return handle(res);
}

/** Admin: list lecturers only */
export async function adminLecturers() {
  const res = await fetch(`${API}/admin/lecturers`, { headers: { ...authHeaders() } });
  return handle(res);
}

/** Admin: add a new lecturer (name, email, password). Requires admin auth. */
export async function adminAddLecturer(name: string, email: string, password: string) {
  const res = await fetch(`${API}/admin/lecturers`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, email, password }),
  });
  return handle(res);
}
