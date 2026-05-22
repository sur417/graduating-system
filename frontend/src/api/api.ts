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
  if (!res.ok) {
    const txt = await res.text();
    const trimmed = txt.trim();
    let msg = trimmed;

    if (!msg) {
      msg = `Cannot reach the API (${res.status}${res.statusText ? ` ${res.statusText}` : ""}). Start the backend: from project root run npm run dev:all, or npm run backend in one terminal and npm run dev in frontend.`;
    } else {
      try {
        const json: unknown = JSON.parse(txt);
        if (typeof json === "object" && json !== null && "detail" in json) {
          const d = (json as { detail: unknown }).detail;
          if (typeof d === "string") msg = d;
          else if (Array.isArray(d)) {
            msg = d
              .map((item) => {
                if (typeof item === "object" && item !== null && "msg" in item && typeof (item as { msg: string }).msg === "string") {
                  return (item as { msg: string }).msg;
                }
                return JSON.stringify(item);
              })
              .join("; ");
          }
        }
      } catch {
        // keep raw body as msg
      }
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


/** verify-otp: DB only */
const AUTH_VERIFY_TIMEOUT_MS = 30000;
/** login / resend-otp / forgot / reset: reCAPTCHA + DB + SMTP (backend SMTP up to ~30s) */
const AUTH_SLOW_PATH_TIMEOUT_MS = 60000;

function isLikelyNetworkFailure(e: unknown): boolean {
  if (e instanceof TypeError) return true;
  if (e instanceof Error) {
    const m = e.message.toLowerCase();
    return (
      m.includes("failed to fetch") ||
      m.includes("networkerror") ||
      m.includes("load failed") ||
      m.includes("network request failed")
    );
  }
  return false;
}

/** Same as fetch, but clearer errors when the dev server proxy cannot reach the API. */
async function fetchApi(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await globalThis.fetch(url, init);
  } catch (e: unknown) {
    if (isLikelyNetworkFailure(e)) {
      throw new Error("FETCH_NETWORK");
    }
    throw e;
  }
}

/** Abort covers fetch + reading the response body via handle(). */
async function fetchWithTimeoutAndHandle<T>(url: string, init: RequestInit, timeoutMs: number): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchApi(url, { ...init, signal: controller.signal });
    return (await handle(res)) as T;
  } catch (e: unknown) {
    if (e instanceof Error && e.name === "AbortError") {
      throw new Error("LOGIN_TIMEOUT");
    }
    if (isLikelyNetworkFailure(e)) {
      throw new Error("FETCH_NETWORK");
    }
    throw e;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function loginApi(
  username: string,
  password: string,
  captcha_token: string,
  captcha_rendered: boolean
): Promise<LoginResponse> {
  const body = new URLSearchParams();
  body.append("username", username);
  body.append("password", password);
  body.append("captcha_token", captcha_token);
  body.append("captcha_rendered", captcha_rendered ? "1" : "0");

  return fetchWithTimeoutAndHandle<LoginResponse>(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  }, AUTH_SLOW_PATH_TIMEOUT_MS);
}

export async function verifyOtpApi(
  email: string,
  otp: string
): Promise<{ access_token: string; token_type: string; role: Role }> {
  return fetchWithTimeoutAndHandle<{ access_token: string; token_type: string; role: Role }>(
    `${API}/auth/verify-otp`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp }),
    },
    AUTH_VERIFY_TIMEOUT_MS
  );
}

export async function resendOtpApi(email: string): Promise<{ message?: string }> {
  return fetchWithTimeoutAndHandle<{ message?: string }>(
    `${API}/auth/resend-otp`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    },
    AUTH_SLOW_PATH_TIMEOUT_MS
  );
}

export async function forgotPasswordApi(
  email: string,
  captcha_token: string
): Promise<{ message: string }> {
  return fetchWithTimeoutAndHandle<{ message: string }>(
    `${API}/auth/forgot-password`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, captcha_token }),
    },
    AUTH_SLOW_PATH_TIMEOUT_MS
  );
}

export async function resetPasswordApi(
  email: string,
  code: string,
  new_password: string
): Promise<{ message: string }> {
  return fetchWithTimeoutAndHandle<{ message: string }>(
    `${API}/auth/reset-password`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code, new_password }),
    },
    AUTH_SLOW_PATH_TIMEOUT_MS
  );
}

export type RegisterResponse =
  | { message: string; id: number; email: string; role: Role }
  | { requires_otp: true; email_masked: string; role: Role };

/** Public registration: only students can register. With SMTP configured, returns requires_otp until email is verified. */
/** Public: faculties for student self-registration */
export async function registrationFaculties() {
  const res = await fetchApi(`${API}/auth/faculties`);
  return handle(res);
}

export async function registrationDepartments(facultyId: number) {
  const res = await fetchApi(`${API}/auth/departments?faculty_id=${facultyId}`);
  return handle(res);
}

export async function registrationStudentGroups(departmentId: number) {
  const res = await fetchApi(`${API}/auth/student-groups?department_id=${departmentId}`);
  return handle(res);
}

export async function registerApi(
  name: string,
  email: string,
  password: string,
  extras?: { phone?: string; group_id: number }
): Promise<RegisterResponse> {
  const body: Record<string, unknown> = {
    name,
    email,
    password,
    role: "student",
    group_id: extras?.group_id,
  };
  if (extras?.phone?.trim()) body.phone = extras.phone.trim();

  return fetchWithTimeoutAndHandle<RegisterResponse>(
    `${API}/auth/register`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    AUTH_SLOW_PATH_TIMEOUT_MS
  );
}

/** STUDENT */
export async function studentDashboard() {
  const res = await fetchApi(`${API}/student/dashboard`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function studentSubjects() {
  const res = await fetchApi(`${API}/student/subjects`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function studentGrades() {
  const res = await fetchApi(`${API}/student/grades`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function studentSubmissions() {
  const res = await fetchApi(`${API}/student/submissions`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function submitAssignment(file: File, subject_id?: number) {
  const form = new FormData();
  form.append("file", file);
  if (subject_id != null) form.append("subject_id", String(subject_id));

  const res = await fetchApi(`${API}/student/submit`, {
    method: "POST",
    headers: { ...authHeaders() },
    body: form,
  });
  return handle(res);
}

/** STUDENT + LECTURER — messaging (per subject; student must have a submission for that subject). */
export type ChatThreadRow = {
  id: number;
  subject_id: number;
  subject_name: string | null;
  other_user_id: number | null;
  other_user_name: string | null;
  other_user_email: string | null;
  updated_at: string | null;
};

export type ChatMessageRow = {
  id: number;
  sender_id: number;
  sender_name: string;
  body: string;
  created_at: string | null;
};

export async function chatThreads(): Promise<ChatThreadRow[]> {
  const res = await fetchApi(`${API}/chat/threads`, { headers: { ...authHeaders() } });
  return (await handle(res)) as ChatThreadRow[];
}

export async function chatOpenThread(subject_id: number, student_id?: number): Promise<ChatThreadRow> {
  const body: { subject_id: number; student_id?: number } = { subject_id };
  if (student_id != null) body.student_id = student_id;
  const res = await fetchApi(`${API}/chat/threads/open`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  return (await handle(res)) as ChatThreadRow;
}

export async function chatMessages(thread_id: number): Promise<ChatMessageRow[]> {
  const res = await fetchApi(`${API}/chat/threads/${thread_id}/messages`, { headers: { ...authHeaders() } });
  return (await handle(res)) as ChatMessageRow[];
}

export async function chatPostMessage(thread_id: number, body: string): Promise<ChatMessageRow> {
  const res = await fetchApi(`${API}/chat/threads/${thread_id}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ body }),
  });
  return (await handle(res)) as ChatMessageRow;
}

/** LECTURER */
export async function lecturerDashboard() {
  const res = await fetchApi(`${API}/lecturer/dashboard`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function lecturerSubmissions() {
  const res = await fetchApi(`${API}/lecturer/submissions`, { headers: { ...authHeaders() } });
  return handle(res);
}

/** Download submission file (returns blob for save-as). */
export async function lecturerDownloadSubmission(submissionId: number): Promise<Blob> {
  const res = await fetchApi(`${API}/lecturer/submission/${submissionId}/download`, {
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
  const res = await fetchApi(`${API}/lecturer/grade/${submission_id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ score: grade, comment }),
  });
  return handle(res);
}

/** Lecturer: one-time edit of own review grade. */
export async function lecturerEditMyGrade(submission_id: number, grade: number, comment: string) {
  const res = await fetchApi(`${API}/lecturer/grade/${submission_id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ score: grade, comment }),
  });
  return handle(res);
}

/** ADMIN */
export async function adminDashboard() {
  const res = await fetchApi(`${API}/admin/dashboard`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminUsers() {
  const res = await fetchApi(`${API}/admin/users`, { headers: { ...authHeaders() } });
  return handle(res);
}

/** Permanently delete a user account (submissions, grades, clears subject lecturer). */
export async function adminDeleteUser(userId: number) {
  const res = await fetchApi(`${API}/admin/users/${userId}`, {
    method: "DELETE",
    headers: { ...authHeaders() },
  });
  return handle(res);
}

export async function adminSubjects() {
  const res = await fetchApi(`${API}/admin/subjects`, { headers: { ...authHeaders() } });
  return handle(res);
}

export type WorkKind = "graduation" | "course";

export async function adminWorkKindSchedules() {
  const res = await fetchApi(`${API}/admin/work-kind-schedules`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminPutWorkKindSchedule(
  workKind: WorkKind,
  body: {
    first_tokosavorum_at: string | null;
    second_tokosavorum_at: string | null;
    third_tokosavorum_at: string | null;
    defense_deadline_at: string | null;
  }
) {
  const res = await fetchApi(`${API}/admin/work-kind-schedules/${workKind}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  return handle(res);
}

export async function committeeWorkKindSchedules() {
  const res = await fetchApi(`${API}/committee/work-kind-schedules`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function committeePutWorkKindSchedule(
  workKind: WorkKind,
  body: {
    first_tokosavorum_at: string | null;
    second_tokosavorum_at: string | null;
    third_tokosavorum_at: string | null;
    defense_deadline_at: string | null;
  }
) {
  const res = await fetchApi(`${API}/committee/work-kind-schedules/${workKind}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  return handle(res);
}

export async function adminCreateSubject(
  name: string | null,
  lecturer_id: number | null = null,
  department_id: number | null = null,
  work_kind: WorkKind = "graduation",
  group_id: number | null = null
) {
  const trimmed = name?.trim() ?? "";
  const res = await fetchApi(`${API}/admin/subjects`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({
      name: trimmed ? trimmed : null,
      lecturer_id,
      department_id,
      group_id,
      work_kind,
    }),
  });
  return handle(res);
}

export async function adminUpdateSubject(
  id: number,
  payload: {
    name?: string;
    lecturer_id?: number | null;
    department_id?: number | null;
    group_id?: number | null;
    work_kind?: WorkKind;
  }
) {
  const res = await fetchApi(`${API}/admin/subjects/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return handle(res);
}

/** Admin: faculties */
export async function adminFaculties() {
  const res = await fetchApi(`${API}/admin/faculties`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminCreateFaculty(name: string) {
  const res = await fetchApi(`${API}/admin/faculties`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name }),
  });
  return handle(res);
}

export async function adminUpdateFaculty(id: number, name: string) {
  const res = await fetchApi(`${API}/admin/faculties/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name }),
  });
  return handle(res);
}

export async function adminDeleteFaculty(id: number) {
  const res = await fetchApi(`${API}/admin/faculties/${id}`, { method: "DELETE", headers: { ...authHeaders() } });
  return handle(res);
}

/** Admin: departments */
export async function adminDepartments(facultyId?: number) {
  const url = facultyId != null ? `${API}/admin/departments?faculty_id=${facultyId}` : `${API}/admin/departments`;
  const res = await fetchApi(url, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminCreateDepartment(name: string, faculty_id: number) {
  const res = await fetchApi(`${API}/admin/departments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, faculty_id }),
  });
  return handle(res);
}

export async function adminUpdateDepartment(id: number, payload: { name?: string; faculty_id?: number }) {
  const res = await fetchApi(`${API}/admin/departments/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return handle(res);
}

export async function adminDeleteDepartment(id: number) {
  const res = await fetchApi(`${API}/admin/departments/${id}`, { method: "DELETE", headers: { ...authHeaders() } });
  return handle(res);
}

/** Admin: study groups (within department) */
export async function adminStudentGroups(opts?: { facultyId?: number; departmentId?: number }) {
  const params = new URLSearchParams();
  if (opts?.facultyId != null) params.set("faculty_id", String(opts.facultyId));
  if (opts?.departmentId != null) params.set("department_id", String(opts.departmentId));
  const q = params.toString();
  const url = q ? `${API}/admin/groups?${q}` : `${API}/admin/groups`;
  const res = await fetchApi(url, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminCreateStudentGroup(code: string, department_id: number) {
  const res = await fetchApi(`${API}/admin/groups`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ code, department_id }),
  });
  return handle(res);
}

export async function adminUpdateStudentGroup(
  id: number,
  payload: { code?: string; department_id?: number }
) {
  const res = await fetchApi(`${API}/admin/groups/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(payload),
  });
  return handle(res);
}

export async function adminDeleteStudentGroup(id: number) {
  const res = await fetchApi(`${API}/admin/groups/${id}`, { method: "DELETE", headers: { ...authHeaders() } });
  return handle(res);
}

/** Admin: committee members */
export async function adminCommitteeMembers() {
  const res = await fetchApi(`${API}/admin/committee`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function adminAddCommitteeMember(name: string, email: string, password: string) {
  const res = await fetchApi(`${API}/admin/committee`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, email, password }),
  });
  return handle(res);
}

export async function adminDeleteCommitteeMember(userId: number) {
  const res = await fetchApi(`${API}/admin/committee/${userId}`, { method: "DELETE", headers: { ...authHeaders() } });
  return handle(res);
}

/** Promote existing lecturer to committee (same user id; must have no subject assignments). */
export async function adminPromoteLecturerToCommittee(lecturerId: number) {
  const res = await fetchApi(`${API}/admin/committee/from-lecturer/${lecturerId}`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  return handle(res);
}

/** Committee member → lecturer again (does not delete the account). */
export async function adminDemoteCommitteeToLecturer(userId: number) {
  const res = await fetchApi(`${API}/admin/committee/${userId}/to-lecturer`, {
    method: "POST",
    headers: { ...authHeaders() },
  });
  return handle(res);
}

/** Assign committee member to a department (graduation work for subjects in that department). */
export async function adminPatchCommitteeDepartment(userId: number, department_id: number | null) {
  const res = await fetchApi(`${API}/admin/committee/${userId}/department`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ department_id }),
  });
  return handle(res);
}

/** Exactly one committee head: clears others when is_chair is true. */
export async function adminPatchCommitteeChair(userId: number, is_chair: boolean) {
  const res = await fetchApi(`${API}/admin/committee/${userId}/chair`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ is_chair }),
  });
  return handle(res);
}

/** COMMITTEE */
export async function committeeDashboard() {
  const res = await fetchApi(`${API}/committee/dashboard`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function committeeSubmissions() {
  const res = await fetchApi(`${API}/committee/submissions`, { headers: { ...authHeaders() } });
  return handle(res);
}

export async function committeeDownloadSubmission(submissionId: number): Promise<Blob> {
  const res = await fetchApi(`${API}/committee/submission/${submissionId}/download`, {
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

/** Committee: defense (pashtpanutyun) grade for a submission */
export async function committeeGradeDefense(submissionId: number, score: number, comment: string) {
  const res = await fetchApi(`${API}/committee/grade/${submissionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ score, comment }),
  });
  return handle(res);
}

/** Committee: one-time edit of own defense grade. */
export async function committeeEditMyDefense(submissionId: number, score: number, comment: string) {
  const res = await fetchApi(`${API}/committee/grade/${submissionId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ score, comment }),
  });
  return handle(res);
}

export type TokosavorumGradeBody = {
  milestone_number: number;
  /** Direct score in milestone range: M1 0-40, M2 40-70, M3 70-100. */
  score?: number;
  completion_percent?: number;
  /** Rubric level is enforced by milestone: M1->I, M2->II, M3->III. */
  level?: "I" | "II" | "III";
  /** Stagnation comparison uses raw rubric score (0-10). */
  previous_score?: number;
  comment?: string;
};

/** Committee: milestone grade (1–3), up to 5 graders; direct 0–100-in-band or rubric % + milestone level. */
export async function committeeTokosavorumGrade(submissionId: number, body: TokosavorumGradeBody) {
  const res = await fetchApi(`${API}/committee/tokosavorum/grade/${submissionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  return handle(res);
}

/** Committee: one-time edit of own committee tokosavorum grade (current open milestone only). */
export async function committeeEditMyTokosavorum(
  submissionId: number,
  milestone_number: number,
  body: TokosavorumGradeBody,
) {
  const res = await fetchApi(`${API}/committee/tokosavorum/grade/${submissionId}/${milestone_number}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify(body),
  });
  return handle(res);
}

/** Committee: lock milestone result (average vs env threshold), advance or mark failed. */
export async function committeeTokosavorumFinalize(submissionId: number, milestone_number: number) {
  const res = await fetchApi(`${API}/committee/tokosavorum/finalize/${submissionId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ milestone_number }),
  });
  return handle(res);
}

/** Admin: list students only */
export async function adminStudents() {
  const res = await fetchApi(`${API}/admin/students`, { headers: { ...authHeaders() } });
  return handle(res);
}

/** Admin: add a new student (name, email, password). Requires admin auth. */
export async function adminAddStudent(name: string, email: string, password: string, group_id: number) {
  const res = await fetchApi(`${API}/admin/students`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, email, password, group_id }),
  });
  return handle(res);
}

/** Admin: list lecturers only */
export async function adminLecturers() {
  const res = await fetchApi(`${API}/admin/lecturers`, { headers: { ...authHeaders() } });
  return handle(res);
}

/** Admin: add a new lecturer (name, email, password). Requires admin auth. */
export async function adminAddLecturer(name: string, email: string, password: string) {
  const res = await fetchApi(`${API}/admin/lecturers`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ name, email, password }),
  });
  return handle(res);
}
