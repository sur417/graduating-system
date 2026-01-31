// In dev: always use /api (Vite proxy to http://localhost:8000) so frontend and backend work together without CORS.
// In production: use VITE_API_URL from .env or fallback.
const API = import.meta.env.DEV
  ? "/api"
  : ((import.meta.env.VITE_API_URL as string) || "http://localhost:8000");

type Role = "student" | "lecturer" | "admin";

async function handle(res: Response) {
  if (!res.ok) {
    const txt = await res.text();
    let msg = txt || "Request failed";
    try {
      const json = JSON.parse(txt);
      if (typeof json.detail === "string") msg = json.detail;
    } catch {
      // keep msg as txt
    }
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


export async function loginApi(username: string, password: string): Promise<{ access_token: string; token_type: string; role: Role }> {
  const body = new URLSearchParams();
  body.append("username", username);
  body.append("password", password);

  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  return handle(res) as any;
}

/** Public registration: only students can register. Admins and lecturers are added by admin. */
export async function registerApi(name: string, email: string, password: string) {
  const res = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password, role: "student" }),
  });
  return handle(res);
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

export async function adminCreateSubject(name: string, lecturer_id: number | null = null) {
  const res = await fetch(`${API}/admin/subjects`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, lecturer_id }),
  });
  return handle(res);
}

export async function adminUpdateSubject(
  id: number,
  payload: { name?: string; lecturer_id?: number | null }
) {
  const res = await fetch(`${API}/admin/subjects/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return handle(res);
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
