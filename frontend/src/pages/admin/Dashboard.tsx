import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Card from "../../components/Card";
import {
  adminUsers,
  adminDeleteUser,
  adminSubjects,
  adminStudents,
  adminCreateSubject,
  adminUpdateSubject,
  adminAddStudent,
  adminAddLecturer,
  adminFaculties,
  adminCreateFaculty,
  adminUpdateFaculty,
  adminDeleteFaculty,
  adminDepartments,
  adminCreateDepartment,
  adminUpdateDepartment,
  adminDeleteDepartment,
  adminStudentGroups as fetchAdminStudentGroups,
  adminCreateStudentGroup,
  adminUpdateStudentGroup,
  adminDeleteStudentGroup,
  adminCommitteeMembers,
  adminAddCommitteeMember,
  adminDeleteCommitteeMember,
  adminPromoteLecturerToCommittee,
  adminDemoteCommitteeToLecturer,
  adminPatchCommitteeDepartment,
  adminPatchCommitteeChair,
  adminWorkKindSchedules,
  adminPutWorkKindSchedule,
  type WorkKind,
} from "../../api/api";
import { apiErrorText } from "../../utils/apiErrorText";

const EMAIL_RE = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;

function getSelfEmailFromToken(): string | null {
  const token = localStorage.getItem("access_token");
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    let b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4;
    if (pad) b64 += "=".repeat(4 - pad);
    const payload = JSON.parse(atob(b64)) as { sub?: string };
    return typeof payload.sub === "string" ? payload.sub.toLowerCase() : null;
  } catch {
    return null;
  }
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** datetime-local value → ISO for API (matches committee schedule save). */
function fromDatetimeLocalValue(v: string): string | null {
  if (!v || !v.trim()) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function formatIsoBrief(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleString(locale || "hy-AM", { dateStyle: "short", timeStyle: "short" });
  } catch {
    return "—";
  }
}

function validatePassword(pwd: string): string | null {
  if (pwd.length < 8) return "passwordMinLength";
  if (!/[A-Z]/.test(pwd)) return "passwordMustHaveUppercase";
  if (!/[a-z]/.test(pwd)) return "passwordMustHaveLowercase";
  return null;
}

type UserRow = { id: number; name: string; email: string; role: string };
type SubjectRow = {
  id: number;
  name: string;
  lecturer_id: number | null;
  lecturer_email: string | null;
  department_id: number | null;
  department_name: string | null;
  group_id?: number | null;
  group_code?: string | null;
  work_kind?: WorkKind;
};
type ScheduleRow = {
  work_kind: string;
  first_tokosavorum_at: string | null;
  second_tokosavorum_at: string | null;
  third_tokosavorum_at: string | null;
  defense_deadline_at: string | null;
};
type StudentSubmissionRow = {
  id: number;
  subject_name?: string | null;
  filename?: string | null;
  status?: string;
  created_at?: string | null;
};
type StudentRow = {
  id: number;
  name: string;
  email: string;
  group_id?: number | null;
  group_code?: string | null;
  faculty_id?: number | null;
  faculty_name?: string | null;
  department_id?: number | null;
  department_name?: string | null;
  phone?: string | null;
  submissions?: StudentSubmissionRow[];
};
type FacultyRow = { id: number; name: string };
type DepartmentRow = { id: number; name: string; faculty_id: number; faculty_name?: string };
type StudentGroupRow = {
  id: number;
  code: string;
  department_id: number;
  department_name?: string | null;
  faculty_id?: number | null;
  faculty_name?: string | null;
};
type CommitteeRow = {
  id: number;
  name: string;
  email: string;
  department_id?: number | null;
  department_name?: string | null;
  committee_is_chair?: boolean;
};

export default function AdminDashboard() {
  const { t, i18n } = useTranslation();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectLecturerId, setNewSubjectLecturerId] = useState<number | "">("");
  const [subjectMsg, setSubjectMsg] = useState("");
  const [subjectLoading, setSubjectLoading] = useState(false);
  const [newStudentName, setNewStudentName] = useState("");
  const [newStudentEmail, setNewStudentEmail] = useState("");
  const [newStudentPassword, setNewStudentPassword] = useState("");
  const [newStudentConfirmPassword, setNewStudentConfirmPassword] = useState("");
  const [newStudentFacultyId, setNewStudentFacultyId] = useState<number | "">("");
  const [newStudentDepartmentId, setNewStudentDepartmentId] = useState<number | "">("");
  const [newStudentGroupId, setNewStudentGroupId] = useState<number | "">("");
  const [studentMsg, setStudentMsg] = useState("");
  const [studentLoading, setStudentLoading] = useState(false);
  const [newLecturerName, setNewLecturerName] = useState("");
  const [newLecturerEmail, setNewLecturerEmail] = useState("");
  const [newLecturerPassword, setNewLecturerPassword] = useState("");
  const [newLecturerConfirmPassword, setNewLecturerConfirmPassword] = useState("");
  const [lecturerMsg, setLecturerMsg] = useState("");
  const [lecturerLoading, setLecturerLoading] = useState(false);

  const [faculties, setFaculties] = useState<FacultyRow[]>([]);
  const [newFacultyName, setNewFacultyName] = useState("");
  const [facultyMsg, setFacultyMsg] = useState("");
  const [facultyLoading, setFacultyLoading] = useState(false);
  const [editingFacultyId, setEditingFacultyId] = useState<number | null>(null);
  const [editingFacultyName, setEditingFacultyName] = useState("");

  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [newDepartmentName, setNewDepartmentName] = useState("");
  const [newDepartmentFacultyId, setNewDepartmentFacultyId] = useState<number | "">("");
  const [departmentMsg, setDepartmentMsg] = useState("");
  const [departmentLoading, setDepartmentLoading] = useState(false);
  const [editingDepartmentId, setEditingDepartmentId] = useState<number | null>(null);
  const [editingDepartmentName, setEditingDepartmentName] = useState("");
  const [editingDepartmentFacultyId, setEditingDepartmentFacultyId] = useState<number | "">("");

  const [studentGroups, setStudentGroups] = useState<StudentGroupRow[]>([]);
  const [newGroupCode, setNewGroupCode] = useState("");
  const [newGroupFacultyId, setNewGroupFacultyId] = useState<number | "">("");
  const [newGroupDepartmentId, setNewGroupDepartmentId] = useState<number | "">("");
  const [groupMsg, setGroupMsg] = useState("");
  const [groupLoading, setGroupLoading] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<number | null>(null);
  const [editingGroupCode, setEditingGroupCode] = useState("");
  const [, setEditingGroupFacultyId] = useState<number | "">("");
  const [editingGroupDepartmentId, setEditingGroupDepartmentId] = useState<number | "">("");

  const [committeeMembers, setCommitteeMembers] = useState<CommitteeRow[]>([]);
  const [newCommitteeName, setNewCommitteeName] = useState("");
  const [newCommitteeEmail, setNewCommitteeEmail] = useState("");
  const [newCommitteePassword, setNewCommitteePassword] = useState("");
  const [newCommitteeConfirmPassword, setNewCommitteeConfirmPassword] = useState("");
  const [committeeMsg, setCommitteeMsg] = useState("");
  const [committeeLoading, setCommitteeLoading] = useState(false);
  const [promoteLecturerId, setPromoteLecturerId] = useState<number | "">("");
  const [committeeDeptSavingId, setCommitteeDeptSavingId] = useState<number | null>(null);
  const [committeeChairSavingId, setCommitteeChairSavingId] = useState<number | null>(null);

  const [newSubjectDepartmentId, setNewSubjectDepartmentId] = useState<number | "">("");
  const [newSubjectGroupId, setNewSubjectGroupId] = useState<number | "">("");
  const [newSubjectWorkKind, setNewSubjectWorkKind] = useState<WorkKind>("graduation");
  const [scheduleRows, setScheduleRows] = useState<ScheduleRow[]>([]);
  const [scheduleEdit, setScheduleEdit] = useState<Record<string, { first: string; second: string; third: string; defense: string }>>({});
  const [scheduleMsg, setScheduleMsg] = useState("");
  const [scheduleSaving, setScheduleSaving] = useState<string | null>(null);
  const adminScheduleFirstRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const adminScheduleDefenseRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [userAccountsMsg, setUserAccountsMsg] = useState("");
  const [userDeleteLoadingId, setUserDeleteLoadingId] = useState<number | null>(null);
  const [promotingLecturerId, setPromotingLecturerId] = useState<number | null>(null);
  const [expandedAdminStudentGroups, setExpandedAdminStudentGroups] = useState<Set<string>>(() => new Set());

  const studentsGroupedByCode = useMemo(() => {
    const map = new Map<string, StudentRow[]>();
    for (const s of students) {
      const trimmed = (s.group_code ?? "").trim();
      const key = trimmed || "__ungrouped__";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => {
        if (a === "__ungrouped__") return 1;
        if (b === "__ungrouped__") return -1;
        return a.localeCompare(b, undefined, { sensitivity: "base" });
      })
      .map(([key, members]) => ({
        key,
        members: [...members].sort((x, y) =>
          x.name.localeCompare(y.name, undefined, { sensitivity: "base" }),
        ),
      }));
  }, [students]);

  function toggleAdminStudentGroup(gkey: string) {
    setExpandedAdminStudentGroups((prev) => {
      const n = new Set(prev);
      if (n.has(gkey)) n.delete(gkey);
      else n.add(gkey);
      return n;
    });
  }

  useEffect(() => {
    adminUsers()
      .then((data: unknown) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]));
  }, []);

  useEffect(() => {
    adminSubjects()
      .then((data: unknown) => setSubjects(Array.isArray(data) ? data : []))
      .catch(() => setSubjects([]));
  }, []);

  useEffect(() => {
    adminStudents()
      .then((data: unknown) => setStudents(Array.isArray(data) ? data : []))
      .catch(() => setStudents([]));
  }, []);

  useEffect(() => {
    adminFaculties()
      .then((data: unknown) => {
        const arr = Array.isArray(data) ? data : [];
        setFaculties(arr);
      })
      .catch(() => {
        setFaculties([]);
      });
  }, []);

  useEffect(() => {
    adminDepartments()
      .then((data: unknown) => setDepartments(Array.isArray(data) ? data : []))
      .catch(() => {
        setDepartments([]);
      });
  }, []);

  useEffect(() => {
    fetchAdminStudentGroups()
      .then((data: unknown) => setStudentGroups(Array.isArray(data) ? data : []))
      .catch(() => setStudentGroups([]));
  }, []);

  const departmentsForFaculty = useCallback(
    (facultyId: number | "") => {
      if (facultyId === "") return [];
      return departments.filter((d) => d.faculty_id === facultyId);
    },
    [departments]
  );

  const groupsForDepartment = useCallback(
    (departmentId: number | "") => {
      if (departmentId === "") return [];
      return studentGroups.filter((g) => g.department_id === departmentId);
    },
    [studentGroups]
  );

  useEffect(() => {
    adminWorkKindSchedules()
      .then((data: unknown) => setScheduleRows(Array.isArray(data) ? (data as ScheduleRow[]) : []))
      .catch(() => setScheduleRows([]));
  }, []);

  useEffect(() => {
    const next: Record<string, { first: string; second: string; third: string; defense: string }> = {};
    for (const r of scheduleRows) {
      next[r.work_kind] = {
        first: toDatetimeLocalValue(r.first_tokosavorum_at),
        second: toDatetimeLocalValue(r.second_tokosavorum_at),
        third: toDatetimeLocalValue(r.third_tokosavorum_at),
        defense: toDatetimeLocalValue(r.defense_deadline_at),
      };
    }
    setScheduleEdit(next);
  }, [scheduleRows]);

  useEffect(() => {
    adminCommitteeMembers()
      .then((data: unknown) => setCommitteeMembers(Array.isArray(data) ? data : []))
      .catch(() => {
        setCommitteeMembers([]);
      });
  }, []);

  const lecturers = users.filter((u) => u.role === "lecturer");

  async function createSubject(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = newSubjectName.trim();
    if (newSubjectWorkKind === "course" && !trimmedName) {
      setSubjectMsg(t("validation.nameRequired"));
      return;
    }
    if (newSubjectWorkKind === "graduation" && !trimmedName && newSubjectDepartmentId === "") {
      setSubjectMsg(t("admin.graduationSubjectNeedsDepartment"));
      return;
    }
    setSubjectMsg("");
    setSubjectLoading(true);
    try {
      await adminCreateSubject(
        trimmedName || null,
        newSubjectLecturerId === "" ? null : newSubjectLecturerId,
        newSubjectDepartmentId === "" ? null : newSubjectDepartmentId,
        newSubjectWorkKind,
        newSubjectGroupId === "" ? null : newSubjectGroupId
      );
      setNewSubjectName("");
      setNewSubjectLecturerId("");
      setNewSubjectDepartmentId("");
      setNewSubjectGroupId("");
      setNewSubjectWorkKind("graduation");
      const data = await adminSubjects();
      setSubjects(Array.isArray(data) ? data : []);
      setSubjectMsg(t("admin.subjectCreated"));
    } catch (err: unknown) {
      setSubjectMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.studentAddFailed"));
    } finally {
      setSubjectLoading(false);
    }
  }

  async function assignDepartment(subjectId: number, departmentId: number | null) {
    try {
      await adminUpdateSubject(subjectId, { department_id: departmentId });
      const data = await adminSubjects();
      setSubjects(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    }
  }

  async function assignGroup(subjectId: number, groupId: number | null) {
    try {
      await adminUpdateSubject(subjectId, { group_id: groupId });
      const data = await adminSubjects();
      setSubjects(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    }
  }

  async function createFaculty(e: React.FormEvent) {
    e.preventDefault();
    if (!newFacultyName.trim()) {
      setFacultyMsg(t("validation.nameRequired"));
      return;
    }
    setFacultyMsg("");
    setFacultyLoading(true);
    try {
      await adminCreateFaculty(newFacultyName.trim());
      setNewFacultyName("");
      const data = await adminFaculties();
      setFaculties(Array.isArray(data) ? data : []);
      setFacultyMsg(t("admin.facultyCreated"));
    } catch (err: unknown) {
      setFacultyMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.facultyCreateFailed"));
    } finally {
      setFacultyLoading(false);
    }
  }

  async function updateFaculty(id: number) {
    if (!editingFacultyName.trim()) return;
    setFacultyLoading(true);
    try {
      await adminUpdateFaculty(id, editingFacultyName.trim());
      setEditingFacultyId(null);
      setEditingFacultyName("");
      const data = await adminFaculties();
      setFaculties(Array.isArray(data) ? data : []);
      setFacultyMsg(t("admin.facultyUpdated"));
    } catch (err: unknown) {
      setFacultyMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.facultyUpdateFailed"));
    } finally {
      setFacultyLoading(false);
    }
  }

  async function deleteFaculty(id: number) {
    if (!window.confirm(t("admin.confirmDeleteFaculty"))) return;
    try {
      await adminDeleteFaculty(id);
      const data = await adminFaculties();
      setFaculties(Array.isArray(data) ? data : []);
      setFacultyMsg(t("admin.facultyDeleted"));
    } catch (err: unknown) {
      setFacultyMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.facultyDeleteFailed"));
    }
  }

  async function createDepartment(e: React.FormEvent) {
    e.preventDefault();
    if (!newDepartmentName.trim()) {
      setDepartmentMsg(t("validation.nameRequired"));
      return;
    }
    if (newDepartmentFacultyId === "") {
      setDepartmentMsg(t("admin.selectFaculty"));
      return;
    }
    setDepartmentMsg("");
    setDepartmentLoading(true);
    try {
      await adminCreateDepartment(newDepartmentName.trim(), newDepartmentFacultyId);
      setNewDepartmentName("");
      setNewDepartmentFacultyId("");
      const data = await adminDepartments();
      setDepartments(Array.isArray(data) ? data : []);
      setDepartmentMsg(t("admin.departmentCreated"));
    } catch (err: unknown) {
      setDepartmentMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.departmentCreateFailed"));
    } finally {
      setDepartmentLoading(false);
    }
  }

  async function updateDepartment(id: number) {
    if (!editingDepartmentName.trim()) return;
    if (editingDepartmentFacultyId === "") return;
    setDepartmentLoading(true);
    try {
      await adminUpdateDepartment(id, { name: editingDepartmentName.trim(), faculty_id: editingDepartmentFacultyId });
      setEditingDepartmentId(null);
      setEditingDepartmentName("");
      setEditingDepartmentFacultyId("");
      const data = await adminDepartments();
      setDepartments(Array.isArray(data) ? data : []);
      setDepartmentMsg(t("admin.departmentUpdated"));
    } catch (err: unknown) {
      setDepartmentMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.departmentUpdateFailed"));
    } finally {
      setDepartmentLoading(false);
    }
  }

  async function deleteDepartment(id: number) {
    if (!window.confirm(t("admin.confirmDeleteDepartment"))) return;
    try {
      await adminDeleteDepartment(id);
      const data = await adminDepartments();
      setDepartments(Array.isArray(data) ? data : []);
      const gdata = await fetchAdminStudentGroups();
      setStudentGroups(Array.isArray(gdata) ? gdata : []);
      setDepartmentMsg(t("admin.departmentDeleted"));
    } catch (err: unknown) {
      setDepartmentMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.departmentDeleteFailed"));
    }
  }

  async function createStudentGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!newGroupCode.trim()) {
      setGroupMsg(t("validation.nameRequired"));
      return;
    }
    if (newGroupDepartmentId === "") {
      setGroupMsg(t("admin.selectDepartment"));
      return;
    }
    setGroupMsg("");
    setGroupLoading(true);
    try {
      await adminCreateStudentGroup(newGroupCode.trim(), newGroupDepartmentId);
      setNewGroupCode("");
      setNewGroupDepartmentId("");
      setNewGroupFacultyId("");
      const data = await fetchAdminStudentGroups();
      setStudentGroups(Array.isArray(data) ? data : []);
      setGroupMsg(t("admin.groupCreated"));
    } catch (err: unknown) {
      setGroupMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.groupCreateFailed"));
    } finally {
      setGroupLoading(false);
    }
  }

  async function updateStudentGroup(id: number) {
    if (!editingGroupCode.trim() || editingGroupDepartmentId === "") return;
    setGroupLoading(true);
    try {
      await adminUpdateStudentGroup(id, {
        code: editingGroupCode.trim(),
        department_id: editingGroupDepartmentId,
      });
      setEditingGroupId(null);
      setEditingGroupCode("");
      setEditingGroupFacultyId("");
      setEditingGroupDepartmentId("");
      const data = await fetchAdminStudentGroups();
      setStudentGroups(Array.isArray(data) ? data : []);
      const sdata = await adminStudents();
      setStudents(Array.isArray(sdata) ? sdata : []);
      setGroupMsg(t("admin.groupUpdated"));
    } catch (err: unknown) {
      setGroupMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.groupUpdateFailed"));
    } finally {
      setGroupLoading(false);
    }
  }

  async function deleteStudentGroup(id: number) {
    if (!window.confirm(t("admin.confirmDeleteGroup"))) return;
    try {
      await adminDeleteStudentGroup(id);
      const data = await fetchAdminStudentGroups();
      setStudentGroups(Array.isArray(data) ? data : []);
      setGroupMsg(t("admin.groupDeleted"));
    } catch (err: unknown) {
      setGroupMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.groupDeleteFailed"));
    }
  }

  async function onAddCommitteeMember(e: React.FormEvent) {
    e.preventDefault();
    const name = newCommitteeName.trim();
    const email = newCommitteeEmail.trim().toLowerCase();
    const password = newCommitteePassword;
    if (!name) {
      setCommitteeMsg(t("validation.nameRequired"));
      return;
    }
    if (!email) {
      setCommitteeMsg(t("validation.emailRequired"));
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setCommitteeMsg(t("validation.emailInvalid"));
      return;
    }
    const pwdError = validatePassword(password);
    if (pwdError) {
      setCommitteeMsg(t(`validation.${pwdError}`));
      return;
    }
    if (password !== newCommitteeConfirmPassword) {
      setCommitteeMsg(t("validation.confirmPasswordMismatch"));
      return;
    }
    setCommitteeMsg("");
    setCommitteeLoading(true);
    try {
      await adminAddCommitteeMember(name, email, password);
      setNewCommitteeName("");
      setNewCommitteeEmail("");
      setNewCommitteePassword("");
      setNewCommitteeConfirmPassword("");
      const [data, u] = await Promise.all([adminCommitteeMembers(), adminUsers()]);
      setCommitteeMembers(Array.isArray(data) ? data : []);
      setUsers(Array.isArray(u) ? u : []);
      setCommitteeMsg(t("admin.committeeMemberAdded"));
    } catch (err: unknown) {
      setCommitteeMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.committeeMemberAddFailed"));
    } finally {
      setCommitteeLoading(false);
    }
  }

  async function deleteCommitteeMember(userId: number) {
    if (!window.confirm(t("admin.confirmDeleteCommitteeMember"))) return;
    try {
      await adminDeleteCommitteeMember(userId);
      const data = await adminCommitteeMembers();
      setCommitteeMembers(Array.isArray(data) ? data : []);
      const u = await adminUsers();
      setUsers(Array.isArray(u) ? u : []);
      setCommitteeMsg(t("admin.committeeMemberDeleted"));
    } catch (err: unknown) {
      setCommitteeMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.committeeMemberDeleteFailed"));
    }
  }

  async function promoteLecturerToCommittee() {
    if (promoteLecturerId === "") {
      setCommitteeMsg(t("admin.selectLecturerForCommittee"));
      return;
    }
    setCommitteeMsg("");
    setCommitteeLoading(true);
    try {
      await adminPromoteLecturerToCommittee(promoteLecturerId as number);
      setPromoteLecturerId("");
      const [data, u] = await Promise.all([adminCommitteeMembers(), adminUsers()]);
      setCommitteeMembers(Array.isArray(data) ? data : []);
      setUsers(Array.isArray(u) ? u : []);
      setCommitteeMsg(t("admin.committeeMemberPromotedFromLecturer"));
    } catch (err: unknown) {
      setCommitteeMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.committeePromoteFailed"));
    } finally {
      setCommitteeLoading(false);
    }
  }

  async function demoteCommitteeMember(userId: number) {
    if (!window.confirm(t("admin.confirmDemoteCommitteeMember"))) return;
    setCommitteeMsg("");
    try {
      await adminDemoteCommitteeToLecturer(userId);
      const [data, u] = await Promise.all([adminCommitteeMembers(), adminUsers()]);
      setCommitteeMembers(Array.isArray(data) ? data : []);
      setUsers(Array.isArray(u) ? u : []);
      setCommitteeMsg(t("admin.committeeMemberDemotedToLecturer"));
    } catch (err: unknown) {
      setCommitteeMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.committeeDemoteFailed"));
    }
  }

  async function saveCommitteeMemberDepartment(userId: number, departmentId: number | null) {
    setCommitteeDeptSavingId(userId);
    setCommitteeMsg("");
    try {
      await adminPatchCommitteeDepartment(userId, departmentId);
      const data = await adminCommitteeMembers();
      setCommitteeMembers(Array.isArray(data) ? data : []);
      setCommitteeMsg(t("admin.committeeDepartmentSaved"));
    } catch (err: unknown) {
      setCommitteeMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.committeeDepartmentSaveFailed"));
    } finally {
      setCommitteeDeptSavingId(null);
    }
  }

  async function saveCommitteeChair(userId: number, isChair: boolean) {
    setCommitteeChairSavingId(userId);
    setCommitteeMsg("");
    try {
      await adminPatchCommitteeChair(userId, isChair);
      const data = await adminCommitteeMembers();
      setCommitteeMembers(Array.isArray(data) ? data : []);
      setCommitteeMsg(t("admin.committeeChairSaved"));
    } catch (err: unknown) {
      setCommitteeMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.committeeChairSaveFailed"));
    } finally {
      setCommitteeChairSavingId(null);
    }
  }

  async function deleteUserAccount(userId: number, userEmail: string) {
    const self = getSelfEmailFromToken();
    if (self && userEmail.toLowerCase() === self) {
      setUserAccountsMsg(t("admin.cannotDeleteOwnAccount"));
      return;
    }
    if (!window.confirm(t("admin.confirmDeleteUserAccount"))) return;
    setUserAccountsMsg("");
    setUserDeleteLoadingId(userId);
    try {
      await adminDeleteUser(userId);
      const [u, st, c, subj] = await Promise.all([
        adminUsers(),
        adminStudents(),
        adminCommitteeMembers(),
        adminSubjects(),
      ]);
      setUsers(Array.isArray(u) ? u : []);
      setStudents(Array.isArray(st) ? st : []);
      setCommitteeMembers(Array.isArray(c) ? c : []);
      setSubjects(Array.isArray(subj) ? subj : []);
      setUserAccountsMsg(t("admin.userDeleted"));
    } catch (err: unknown) {
      setUserAccountsMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.userDeleteFailed"));
    } finally {
      setUserDeleteLoadingId(null);
    }
  }

  async function addLecturerToCommitteeFromRow(lecturerId: number) {
    setLecturerMsg("");
    setPromotingLecturerId(lecturerId);
    try {
      await adminPromoteLecturerToCommittee(lecturerId);
      const [u, c] = await Promise.all([adminUsers(), adminCommitteeMembers()]);
      setUsers(Array.isArray(u) ? u : []);
      setCommitteeMembers(Array.isArray(c) ? c : []);
      setLecturerMsg(t("admin.committeeMemberPromotedFromLecturer"));
    } catch (err: unknown) {
      setLecturerMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.committeePromoteFailed"));
    } finally {
      setPromotingLecturerId(null);
    }
  }

  async function onAddStudent(e: React.FormEvent) {
    e.preventDefault();
    const name = newStudentName.trim();
    const email = newStudentEmail.trim().toLowerCase();
    const password = newStudentPassword;

    if (!name) {
      setStudentMsg(t("validation.nameRequired"));
      return;
    }
    if (!email) {
      setStudentMsg(t("validation.emailRequired"));
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setStudentMsg(t("validation.emailInvalid"));
      return;
    }
    const pwdError = validatePassword(password);
    if (pwdError) {
      setStudentMsg(t(`validation.${pwdError}`));
      return;
    }
    if (password !== newStudentConfirmPassword) {
      setStudentMsg(t("validation.confirmPasswordMismatch"));
      return;
    }
    if (newStudentGroupId === "") {
      setStudentMsg(t("admin.selectGroup"));
      return;
    }

    setStudentMsg("");
    setStudentLoading(true);
    try {
      await adminAddStudent(name, email, password, newStudentGroupId);
      setNewStudentName("");
      setNewStudentEmail("");
      setNewStudentPassword("");
      setNewStudentConfirmPassword("");
      setNewStudentFacultyId("");
      setNewStudentDepartmentId("");
      setNewStudentGroupId("");
      const data = await adminStudents();
      setStudents(Array.isArray(data) ? data : []);
      setStudentMsg(t("admin.studentAdded"));
    } catch (err: unknown) {
      const msg = apiErrorText(err, t);
      if (msg.toLowerCase().includes("already")) {
        setStudentMsg(t("validation.emailAlreadyRegistered"));
      } else if (msg.toLowerCase().includes("password") && (msg.includes("8") || msg.includes("uppercase") || msg.includes("lowercase"))) {
        const pwdErr = validatePassword(password);
        setStudentMsg(pwdErr ? t(`validation.${pwdErr}`) : msg || t("admin.studentAddFailed"));
      } else {
        setStudentMsg(msg || t("admin.studentAddFailed"));
      }
    } finally {
      setStudentLoading(false);
    }
  }

  async function onAddLecturer(e: React.FormEvent) {
    e.preventDefault();
    const name = newLecturerName.trim();
    const email = newLecturerEmail.trim().toLowerCase();
    const password = newLecturerPassword;

    if (!name) {
      setLecturerMsg(t("validation.nameRequired"));
      return;
    }
    if (!email) {
      setLecturerMsg(t("validation.emailRequired"));
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setLecturerMsg(t("validation.emailInvalid"));
      return;
    }
    const pwdError = validatePassword(password);
    if (pwdError) {
      setLecturerMsg(t(`validation.${pwdError}`));
      return;
    }
    if (password !== newLecturerConfirmPassword) {
      setLecturerMsg(t("validation.confirmPasswordMismatch"));
      return;
    }

    setLecturerMsg("");
    setLecturerLoading(true);
    try {
      await adminAddLecturer(name, email, password);
      setNewLecturerName("");
      setNewLecturerEmail("");
      setNewLecturerPassword("");
      setNewLecturerConfirmPassword("");
      const data = await adminUsers();
      setUsers(Array.isArray(data) ? data : []);
      setLecturerMsg(t("admin.lecturerAdded"));
    } catch (err: unknown) {
      const msg = apiErrorText(err, t);
      if (msg.toLowerCase().includes("already")) {
        setLecturerMsg(t("validation.emailAlreadyRegistered"));
      } else if (msg.toLowerCase().includes("password") && (msg.includes("8") || msg.includes("uppercase") || msg.includes("lowercase"))) {
        const pwdErr = validatePassword(password);
        setLecturerMsg(pwdErr ? t(`validation.${pwdErr}`) : msg || t("admin.lecturerAddFailed"));
      } else {
        setLecturerMsg(msg || t("admin.lecturerAddFailed"));
      }
    } finally {
      setLecturerLoading(false);
    }
  }

  async function assignLecturer(subjectId: number, lecturerId: number | null) {
    try {
      await adminUpdateSubject(subjectId, { lecturer_id: lecturerId });
      const data = await adminSubjects();
      setSubjects(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    }
  }

  async function assignWorkKind(subjectId: number, workKind: WorkKind) {
    try {
      await adminUpdateSubject(subjectId, { work_kind: workKind });
      const data = await adminSubjects();
      setSubjects(Array.isArray(data) ? data : []);
    } catch {
      // ignore
    }
  }

  const saveWorkKindSchedule = useCallback(
    async (workKind: WorkKind) => {
      const ed = scheduleEdit[workKind];
      if (!ed) return;
      const domFirst = adminScheduleFirstRefs.current[workKind]?.value?.trim() ?? "";
      const domDefense = adminScheduleDefenseRefs.current[workKind]?.value?.trim() ?? "";
      const firstSrc = domFirst || ed.first?.trim() || "";
      const defSrc = domDefense || ed.defense?.trim() || "";
      const secondSrc = ed.second?.trim() || "";
      const thirdSrc = ed.third?.trim() || "";
      const bodyFirst = fromDatetimeLocalValue(firstSrc);
      const bodySecond = fromDatetimeLocalValue(secondSrc);
      const bodyThird = fromDatetimeLocalValue(thirdSrc);
      const bodyDef = fromDatetimeLocalValue(defSrc);
      if (!bodyFirst && !bodyDef) {
        setScheduleMsg(t("admin.workKindScheduleNeedOneDate"));
        return;
      }
      setScheduleSaving(workKind);
      setScheduleMsg("");
      try {
        await adminPutWorkKindSchedule(workKind, {
          first_tokosavorum_at: bodyFirst,
          second_tokosavorum_at: bodySecond,
          third_tokosavorum_at: bodyThird,
          defense_deadline_at: bodyDef,
        });
        const data = await adminWorkKindSchedules();
        setScheduleRows(Array.isArray(data) ? (data as ScheduleRow[]) : []);
        setScheduleMsg(t("admin.workKindScheduleSaved"));
      } catch (err: unknown) {
        setScheduleMsg(err instanceof Error ? apiErrorText(err, t) : t("admin.workKindScheduleSaveFailed"));
      } finally {
        setScheduleSaving(null);
      }
    },
    [scheduleEdit, t]
  );

  return (
    <div className="grid" style={{ gap: 28 }}>
      <div>
        <h1 className="pageTitle">{t("admin.dashboardTitle")}</h1>
        <p className="pageSubtitle">{t("admin.dashboardSubtitle")}</p>
      </div>

      <Card title={t("admin.users")} right={<span className="badge">{users.length} {t("admin.users").toLowerCase()}</span>}>
        <p className="small" style={{ marginBottom: 12 }}>
          {t("admin.usersDeleteHint")}
        </p>
        {userAccountsMsg && (
          <p
            className={userAccountsMsg === t("admin.userDeleted") ? "msgSuccess" : "err"}
            style={{ marginBottom: 12 }}
          >
            {userAccountsMsg}
          </p>
        )}
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("register.name")}</th>
                <th>{t("register.email")}</th>
                <th>{t("register.role")}</th>
                <th>{t("admin.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const selfEmail = getSelfEmailFromToken();
                const isSelf = selfEmail != null && u.email.toLowerCase() === selfEmail;
                return (
                  <tr key={u.id}>
                    <td>{u.id}</td>
                    <td>{u.name}</td>
                    <td className="small">{u.email}</td>
                    <td>
                      <span className="badge badgeMuted">{u.role}</span>
                    </td>
                    <td>
                      {isSelf ? (
                        <span className="small">{t("admin.you")}</span>
                      ) : (
                        <button
                          type="button"
                          className="btn btnSm btnDanger"
                          disabled={userDeleteLoadingId === u.id}
                          onClick={() => void deleteUserAccount(u.id, u.email)}
                        >
                          {userDeleteLoadingId === u.id ? "…" : t("admin.deleteUserAccount")}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={t("admin.students")} right={<span className="badge">{students.length}</span>}>
        <form onSubmit={onAddStudent} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("admin.newStudentName")}</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. John Doe"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
                maxLength={200}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 180px" }}>
              <label className="formLabel">{t("admin.newStudentEmail")}</label>
              <input
                type="email"
                className="input"
                placeholder="student@example.com"
                value={newStudentEmail}
                onChange={(e) => setNewStudentEmail(e.target.value)}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("admin.newStudentPassword")}</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={newStudentPassword}
                onChange={(e) => setNewStudentPassword(e.target.value)}
                minLength={8}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("register.confirmPassword")}</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={newStudentConfirmPassword}
                onChange={(e) => setNewStudentConfirmPassword(e.target.value)}
                minLength={8}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 160 }}>
              <label className="formLabel">{t("admin.faculty")}</label>
              <select
                className="input"
                value={newStudentFacultyId}
                onChange={(e) => {
                  const v = e.target.value === "" ? "" : Number(e.target.value);
                  setNewStudentFacultyId(v);
                  setNewStudentDepartmentId("");
                  setNewStudentGroupId("");
                }}
              >
                <option value="">{t("admin.selectFaculty")}</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 160 }}>
              <label className="formLabel">{t("admin.department")}</label>
              <select
                className="input"
                value={newStudentDepartmentId}
                disabled={newStudentFacultyId === ""}
                onChange={(e) => {
                  const v = e.target.value === "" ? "" : Number(e.target.value);
                  setNewStudentDepartmentId(v);
                  setNewStudentGroupId("");
                }}
              >
                <option value="">{t("admin.selectDepartment")}</option>
                {departmentsForFaculty(newStudentFacultyId).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 160 }}>
              <label className="formLabel">{t("register.group")}</label>
              <select
                className="input"
                value={newStudentGroupId}
                disabled={newStudentDepartmentId === ""}
                onChange={(e) => setNewStudentGroupId(e.target.value === "" ? "" : Number(e.target.value))}
              >
                <option value="">{t("admin.selectGroup")}</option>
                {groupsForDepartment(newStudentDepartmentId).map((g) => (
                  <option key={g.id} value={g.id}>{g.code}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btnPrimary" disabled={studentLoading}>
              {studentLoading ? t("admin.creatingStudent") : t("admin.createStudent")}
            </button>
          </div>
        </form>
        {studentMsg && (
          <p className={studentMsg === t("admin.studentAdded") ? "msgSuccess" : "err"} style={{ marginBottom: 12 }}>
            {studentMsg}
          </p>
        )}
        <p className="small" style={{ marginBottom: 12, color: "var(--muted)" }}>
          {t("admin.studentsByGroupHint")}
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {studentsGroupedByCode.map((g) => {
            const open = expandedAdminStudentGroups.has(g.key);
            const title = g.key === "__ungrouped__" ? t("admin.groupNotSpecifiedShort") : g.key;
            const subTotal = g.members.reduce((acc, st) => acc + (st.submissions?.length ?? 0), 0);
            return (
              <div
                key={g.key}
                style={{
                  border: "1px solid var(--border, #e5e7eb)",
                  borderRadius: 10,
                  overflow: "hidden",
                }}
              >
                <button
                  type="button"
                  onClick={() => toggleAdminStudentGroup(g.key)}
                  className="btn"
                  style={{
                    width: "100%",
                    textAlign: "left",
                    justifyContent: "space-between",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 14px",
                    borderRadius: 0,
                    border: "none",
                    background: open ? "var(--panel)" : "transparent",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                  aria-expanded={open}
                >
                  <span style={{ flex: "1 1 auto", minWidth: 0 }}>{title}</span>
                  <span className="small" style={{ fontWeight: 400, color: "var(--muted)", whiteSpace: "nowrap" }}>
                    {t("admin.studentsGroupMeta", { count: g.members.length, subs: subTotal })}
                  </span>
                  <span aria-hidden style={{ flex: "0 0 auto" }}>
                    {open ? "▼" : "▶"}
                  </span>
                </button>
                {open && (
                  <div style={{ padding: "0 12px 12px" }}>
                    {g.members.map((st) => (
                      <div
                        key={st.id}
                        className="cardPanel"
                        style={{ marginTop: 10, padding: 12, background: "var(--bg)" }}
                      >
                        <div style={{ marginBottom: 8 }}>
                          <strong>{st.name}</strong>
                          <span className="small" style={{ marginLeft: 8, color: "var(--muted)" }}>
                            ID {st.id}
                          </span>
                        </div>
                        <div className="small" style={{ color: "var(--muted)", marginBottom: 4 }}>
                          {st.email}
                        </div>
                        {(st.faculty_name || st.department_name) ? (
                          <div className="small" style={{ color: "var(--muted)", marginBottom: 4 }}>
                            {[st.faculty_name, st.department_name].filter(Boolean).join(" · ")}
                          </div>
                        ) : null}
                        {st.phone ? (
                          <div className="small" style={{ color: "var(--muted)", marginBottom: 8 }}>
                            {t("admin.studentColPhone")}: {st.phone}
                          </div>
                        ) : null}
                        <div className="small" style={{ marginTop: 8, fontWeight: 600 }}>
                          {t("admin.studentSubmissions")}
                        </div>
                        {(st.submissions ?? []).length === 0 ? (
                          <p className="small" style={{ margin: "8px 0 0", color: "var(--muted)" }}>
                            {t("admin.noSubmissionsForStudent")}
                          </p>
                        ) : (
                          <div className="tableWrap" style={{ marginTop: 8 }}>
                            <table className="table">
                              <thead>
                                <tr>
                                  <th>ID</th>
                                  <th>{t("admin.submissionColSubject")}</th>
                                  <th>{t("admin.submissionColFile")}</th>
                                  <th>{t("admin.submissionColStatus")}</th>
                                  <th>{t("admin.submissionColWhen")}</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(st.submissions ?? []).map((sub) => (
                                  <tr key={sub.id}>
                                    <td>{sub.id}</td>
                                    <td className="small">{sub.subject_name ?? "—"}</td>
                                    <td className="small">{sub.filename ?? "—"}</td>
                                    <td>
                                      <span className="badge badgeMuted">{sub.status ?? "—"}</span>
                                    </td>
                                    <td className="small">{formatIsoBrief(sub.created_at ?? null, i18n.language)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {students.length === 0 && (
          <p className="small">{t("admin.noStudents")}</p>
        )}
      </Card>

      <Card title={t("admin.faculties")} right={<span className="badge">{faculties.length}</span>}>
        <form onSubmit={createFaculty} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 200px" }}>
              <label className="formLabel">{t("admin.facultyName")}</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Engineering"
                value={newFacultyName}
                onChange={(e) => setNewFacultyName(e.target.value)}
                maxLength={200}
              />
            </div>
            <button type="submit" className="btn btnPrimary" disabled={facultyLoading}>
              {facultyLoading ? t("admin.creating") : t("admin.addFaculty")}
            </button>
          </div>
        </form>
        {facultyMsg && (
          <p className={facultyMsg.includes("created") || facultyMsg.includes("updated") || facultyMsg.includes("deleted") ? "msgSuccess" : "err"} style={{ marginBottom: 12 }}>
            {facultyMsg}
          </p>
        )}
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("admin.facultyName")}</th>
                <th>{t("admin.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {faculties.map((f) => (
                <tr key={f.id}>
                  <td>{f.id}</td>
                  <td>
                    {editingFacultyId === f.id ? (
                      <input
                        type="text"
                        className="input"
                        value={editingFacultyName}
                        onChange={(e) => setEditingFacultyName(e.target.value)}
                        style={{ maxWidth: 200 }}
                        autoFocus
                      />
                    ) : (
                      f.name
                    )}
                  </td>
                  <td>
                    {editingFacultyId === f.id ? (
                      <>
                        <button type="button" className="btn btnSm btnPrimary" onClick={() => updateFaculty(f.id)}>{t("admin.save")}</button>
                        <button type="button" className="btn btnSm" onClick={() => { setEditingFacultyId(null); setEditingFacultyName(""); }}>{t("admin.cancel")}</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="btn btnSm" onClick={() => { setEditingFacultyId(f.id); setEditingFacultyName(f.name); }}>{t("admin.edit")}</button>
                        <button type="button" className="btn btnSm btnDanger" onClick={() => deleteFaculty(f.id)}>{t("admin.delete")}</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {faculties.length === 0 && <p className="small">{t("admin.noFaculties")}</p>}
      </Card>

      <Card title={t("admin.departments")} right={<span className="badge">{departments.length}</span>}>
        <form onSubmit={createDepartment} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 180px" }}>
              <label className="formLabel">{t("admin.departmentName")}</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Computer Science"
                value={newDepartmentName}
                onChange={(e) => setNewDepartmentName(e.target.value)}
                maxLength={200}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 180 }}>
              <label className="formLabel">{t("admin.faculty")}</label>
              <select
                className="input"
                value={newDepartmentFacultyId}
                onChange={(e) => setNewDepartmentFacultyId(e.target.value === "" ? "" : Number(e.target.value))}
              >
                <option value="">{t("admin.selectFaculty")}</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btnPrimary" disabled={departmentLoading}>
              {departmentLoading ? t("admin.creating") : t("admin.addDepartment")}
            </button>
          </div>
        </form>
        {departmentMsg && (
          <p className={departmentMsg.includes("created") || departmentMsg.includes("updated") || departmentMsg.includes("deleted") ? "msgSuccess" : "err"} style={{ marginBottom: 12 }}>
            {departmentMsg}
          </p>
        )}
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("admin.departmentName")}</th>
                <th>{t("admin.faculty")}</th>
                <th>{t("admin.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((d) => (
                <tr key={d.id}>
                  <td>{d.id}</td>
                  <td>
                    {editingDepartmentId === d.id ? (
                      <input
                        type="text"
                        className="input"
                        value={editingDepartmentName}
                        onChange={(e) => setEditingDepartmentName(e.target.value)}
                        style={{ maxWidth: 180 }}
                        autoFocus
                      />
                    ) : (
                      d.name
                    )}
                  </td>
                  <td>
                    {editingDepartmentId === d.id ? (
                      <select
                        className="input"
                        value={editingDepartmentFacultyId}
                        onChange={(e) => setEditingDepartmentFacultyId(e.target.value === "" ? "" : Number(e.target.value))}
                        style={{ minWidth: 160 }}
                      >
                        {faculties.map((f) => (
                          <option key={f.id} value={f.id}>{f.name}</option>
                        ))}
                      </select>
                    ) : (
                      d.faculty_name ?? "—"
                    )}
                  </td>
                  <td>
                    {editingDepartmentId === d.id ? (
                      <>
                        <button type="button" className="btn btnSm btnPrimary" onClick={() => updateDepartment(d.id)}>{t("admin.save")}</button>
                        <button type="button" className="btn btnSm" onClick={() => { setEditingDepartmentId(null); setEditingDepartmentName(""); setEditingDepartmentFacultyId(""); }}>{t("admin.cancel")}</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="btn btnSm" onClick={() => { setEditingDepartmentId(d.id); setEditingDepartmentName(d.name); setEditingDepartmentFacultyId(d.faculty_id); }}>{t("admin.edit")}</button>
                        <button type="button" className="btn btnSm btnDanger" onClick={() => deleteDepartment(d.id)}>{t("admin.delete")}</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {departments.length === 0 && <p className="small">{t("admin.noDepartments")}</p>}
      </Card>

      <Card title={t("admin.studentGroups")} right={<span className="badge">{studentGroups.length}</span>}>
        <p className="small" style={{ marginBottom: 16, color: "var(--muted)" }}>
          {t("admin.studentGroupsHint")}
        </p>
        <form onSubmit={createStudentGroup} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("register.group")}</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. CS-21-1"
                value={newGroupCode}
                onChange={(e) => setNewGroupCode(e.target.value)}
                maxLength={100}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 160 }}>
              <label className="formLabel">{t("admin.faculty")}</label>
              <select
                className="input"
                value={newGroupFacultyId}
                onChange={(e) => {
                  const v = e.target.value === "" ? "" : Number(e.target.value);
                  setNewGroupFacultyId(v);
                  setNewGroupDepartmentId("");
                }}
              >
                <option value="">{t("admin.selectFaculty")}</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 160 }}>
              <label className="formLabel">{t("admin.department")}</label>
              <select
                className="input"
                value={newGroupDepartmentId}
                disabled={newGroupFacultyId === ""}
                onChange={(e) => setNewGroupDepartmentId(e.target.value === "" ? "" : Number(e.target.value))}
              >
                <option value="">{t("admin.selectDepartment")}</option>
                {departmentsForFaculty(newGroupFacultyId).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btnPrimary" disabled={groupLoading}>
              {groupLoading ? t("admin.creating") : t("admin.addGroup")}
            </button>
          </div>
        </form>
        {groupMsg && (
          <p
            className={
              groupMsg === t("admin.groupCreated") ||
              groupMsg === t("admin.groupUpdated") ||
              groupMsg === t("admin.groupDeleted")
                ? "msgSuccess"
                : "err"
            }
            style={{ marginBottom: 12 }}
          >
            {groupMsg}
          </p>
        )}
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("register.group")}</th>
                <th>{t("admin.department")}</th>
                <th>{t("admin.faculty")}</th>
                <th>{t("admin.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {studentGroups.map((g) => (
                <tr key={g.id}>
                  <td>{g.id}</td>
                  <td>
                    {editingGroupId === g.id ? (
                      <input
                        type="text"
                        className="input"
                        value={editingGroupCode}
                        onChange={(e) => setEditingGroupCode(e.target.value)}
                        style={{ maxWidth: 120 }}
                        autoFocus
                      />
                    ) : (
                      g.code
                    )}
                  </td>
                  <td>
                    {editingGroupId === g.id ? (
                      <select
                        className="input"
                        value={editingGroupDepartmentId}
                        onChange={(e) => {
                          const v = e.target.value === "" ? "" : Number(e.target.value);
                          setEditingGroupDepartmentId(v);
                          const dept = departments.find((d) => d.id === v);
                          setEditingGroupFacultyId(dept?.faculty_id ?? "");
                        }}
                        style={{ minWidth: 140 }}
                      >
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    ) : (
                      g.department_name ?? "—"
                    )}
                  </td>
                  <td className="small">{g.faculty_name ?? "—"}</td>
                  <td>
                    {editingGroupId === g.id ? (
                      <>
                        <button type="button" className="btn btnSm btnPrimary" onClick={() => updateStudentGroup(g.id)}>{t("admin.save")}</button>
                        <button type="button" className="btn btnSm" onClick={() => { setEditingGroupId(null); setEditingGroupCode(""); setEditingGroupFacultyId(""); setEditingGroupDepartmentId(""); }}>{t("admin.cancel")}</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="btn btnSm" onClick={() => { setEditingGroupId(g.id); setEditingGroupCode(g.code); setEditingGroupDepartmentId(g.department_id); setEditingGroupFacultyId(g.faculty_id ?? ""); }}>{t("admin.edit")}</button>
                        <button type="button" className="btn btnSm btnDanger" onClick={() => deleteStudentGroup(g.id)}>{t("admin.delete")}</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {studentGroups.length === 0 && <p className="small">{t("admin.noGroups")}</p>}
      </Card>

      <Card title={t("admin.workKindSchedulesTitle")}>
        <p className="small" style={{ marginBottom: 16 }}>
          {t("admin.workKindSchedulesHint")}
        </p>
        {scheduleMsg && (
          <p
            className={scheduleMsg === t("admin.workKindScheduleSaved") ? "msgSuccess" : "err"}
            style={{ marginBottom: 12 }}
          >
            {scheduleMsg}
          </p>
        )}
        <div className="grid" style={{ gap: 20 }}>
          {(["graduation", "course"] as const).map((wk) => (
            <div
              key={wk}
              style={{
                border: "1px solid var(--border, #e5e7eb)",
                borderRadius: 10,
                padding: 16,
              }}
            >
              <h4 style={{ margin: "0 0 12px", fontSize: "1rem" }}>
                {wk === "graduation" ? t("admin.workKindGraduation") : t("admin.workKindCourse")}
              </h4>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
                <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 220px" }}>
                  <label className="formLabel">{t("admin.firstTokosavorumStarts")}</label>
                  <input
                    type="datetime-local"
                    className="input"
                    ref={(el) => {
                      adminScheduleFirstRefs.current[wk] = el;
                    }}
                    value={scheduleEdit[wk]?.first ?? ""}
                    onChange={(e) =>
                      setScheduleEdit((prev) => {
                        const cur = prev[wk] ?? { first: "", second: "", third: "", defense: "" };
                        return { ...prev, [wk]: { ...cur, first: e.target.value } };
                      })
                    }
                  />
                </div>
                <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 220px" }}>
                  <label className="formLabel">{t("admin.defenseDeadline")}</label>
                  <input
                    type="datetime-local"
                    className="input"
                    ref={(el) => {
                      adminScheduleDefenseRefs.current[wk] = el;
                    }}
                    value={scheduleEdit[wk]?.defense ?? ""}
                    onChange={(e) =>
                      setScheduleEdit((prev) => {
                        const cur = prev[wk] ?? { first: "", second: "", third: "", defense: "" };
                        return { ...prev, [wk]: { ...cur, defense: e.target.value } };
                      })
                    }
                  />
                </div>
                <button
                  type="button"
                  className="btn btnPrimary"
                  disabled={scheduleSaving === wk}
                  onClick={() => void saveWorkKindSchedule(wk)}
                >
                  {scheduleSaving === wk ? t("admin.savingSchedule") : t("admin.save")}
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card title={t("admin.committee")} right={<span className="badge">{committeeMembers.length}</span>}>
        <div style={{ marginBottom: 20, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
          <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 220px" }}>
            <label className="formLabel">{t("admin.addCommitteeFromLecturer")}</label>
            <select
              className="input"
              value={promoteLecturerId === "" ? "" : String(promoteLecturerId)}
              onChange={(e) => {
                const v = e.target.value;
                setPromoteLecturerId(v === "" ? "" : Number(v));
              }}
              style={{ width: "100%" }}
            >
              <option value="">{t("admin.selectLecturerPlaceholder")}</option>
              {lecturers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.email})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn btnPrimary"
            disabled={committeeLoading || promoteLecturerId === "" || lecturers.length === 0}
            onClick={() => void promoteLecturerToCommittee()}
          >
            {committeeLoading ? t("admin.creating") : t("admin.promoteToCommittee")}
          </button>
        </div>
        <p className="small" style={{ marginBottom: 16 }}>
          {t("admin.addCommitteeFromLecturerHint")}
        </p>
        <p className="small" style={{ marginBottom: 16 }}>
          {t("admin.committeeDepartmentHint")}
        </p>
        <p className="small" style={{ marginBottom: 16, color: "var(--muted)", maxWidth: 720 }}>
          {t("admin.committeeChairHint")}
        </p>
        <form onSubmit={onAddCommitteeMember} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("admin.committeeMemberName")}</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. John Doe"
                value={newCommitteeName}
                onChange={(e) => setNewCommitteeName(e.target.value)}
                maxLength={200}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 180px" }}>
              <label className="formLabel">{t("admin.committeeMemberEmail")}</label>
              <input
                type="email"
                className="input"
                placeholder="member@example.com"
                value={newCommitteeEmail}
                onChange={(e) => setNewCommitteeEmail(e.target.value)}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("admin.newLecturerPassword")}</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={newCommitteePassword}
                onChange={(e) => setNewCommitteePassword(e.target.value)}
                minLength={8}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("register.confirmPassword")}</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={newCommitteeConfirmPassword}
                onChange={(e) => setNewCommitteeConfirmPassword(e.target.value)}
                minLength={8}
              />
            </div>
            <button type="submit" className="btn btnPrimary" disabled={committeeLoading}>
              {committeeLoading ? t("admin.creating") : t("admin.addCommitteeMember")}
            </button>
          </div>
        </form>
        {committeeMsg && (
          <p
            className={
              [
                t("admin.committeeMemberAdded"),
                t("admin.committeeMemberDeleted"),
                t("admin.committeeMemberPromotedFromLecturer"),
                t("admin.committeeMemberDemotedToLecturer"),
                t("admin.committeeDepartmentSaved"),
                t("admin.committeeChairSaved"),
              ].includes(committeeMsg)
                ? "msgSuccess"
                : "err"
            }
            style={{ marginBottom: 12 }}
          >
            {committeeMsg}
          </p>
        )}
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("register.name")}</th>
                <th>{t("register.email")}</th>
                <th>{t("admin.committeeChair")}</th>
                <th>{t("admin.committeeDefenseScope")}</th>
                <th>{t("admin.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {committeeMembers.map((m) => (
                <tr key={m.id}>
                  <td>{m.id}</td>
                  <td>{m.name}</td>
                  <td className="small">{m.email}</td>
                  <td>
                    {m.committee_is_chair ? (
                      <span className="badge badgeSuccess">{t("admin.committeeChairBadge")}</span>
                    ) : (
                      <button
                        type="button"
                        className="btn btnSm"
                        disabled={committeeChairSavingId === m.id}
                        onClick={() => void saveCommitteeChair(m.id, true)}
                      >
                        {committeeChairSavingId === m.id ? "…" : t("admin.setCommitteeChair")}
                      </button>
                    )}
                    {m.committee_is_chair && (
                      <button
                        type="button"
                        className="btn btnSm"
                        style={{ marginLeft: 8 }}
                        disabled={committeeChairSavingId === m.id}
                        onClick={() => void saveCommitteeChair(m.id, false)}
                      >
                        {t("admin.clearCommitteeChair")}
                      </button>
                    )}
                  </td>
                  <td>
                    <select
                      className="input"
                      style={{ minWidth: 200, maxWidth: "100%" }}
                      disabled={committeeDeptSavingId === m.id || departments.length === 0}
                      value={m.department_id ?? ""}
                      onChange={(e) => {
                        const v = e.target.value;
                        const deptId = v === "" ? null : Number(v);
                        void saveCommitteeMemberDepartment(m.id, deptId);
                      }}
                      aria-label={t("admin.committeeDefenseScope")}
                    >
                      <option value="">{t("admin.committeeAllDepartments")}</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span style={{ display: "inline-flex", gap: 8, flexWrap: "wrap" }}>
                      <button type="button" className="btn btnSm" onClick={() => void demoteCommitteeMember(m.id)}>
                        {t("admin.demoteToLecturer")}
                      </button>
                      <button type="button" className="btn btnSm btnDanger" onClick={() => void deleteCommitteeMember(m.id)}>
                        {t("admin.deleteMember")}
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {committeeMembers.length === 0 && <p className="small">{t("admin.noCommitteeMembers")}</p>}
      </Card>

      <Card title={t("admin.lecturers")} right={<span className="badge">{lecturers.length}</span>}>
        <form onSubmit={onAddLecturer} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("admin.newLecturerName")}</label>
              <input
                type="text"
                className="input"
                placeholder="e.g. Jane Smith"
                value={newLecturerName}
                onChange={(e) => setNewLecturerName(e.target.value)}
                maxLength={200}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 180px" }}>
              <label className="formLabel">{t("admin.newLecturerEmail")}</label>
              <input
                type="email"
                className="input"
                placeholder="lecturer@example.com"
                value={newLecturerEmail}
                onChange={(e) => setNewLecturerEmail(e.target.value)}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("admin.newLecturerPassword")}</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={newLecturerPassword}
                onChange={(e) => setNewLecturerPassword(e.target.value)}
                minLength={8}
              />
            </div>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 140px" }}>
              <label className="formLabel">{t("register.confirmPassword")}</label>
              <input
                type="password"
                className="input"
                placeholder="••••••••"
                value={newLecturerConfirmPassword}
                onChange={(e) => setNewLecturerConfirmPassword(e.target.value)}
                minLength={8}
              />
            </div>
            <button type="submit" className="btn btnPrimary" disabled={lecturerLoading}>
              {lecturerLoading ? t("admin.creatingLecturer") : t("admin.addLecturer")}
            </button>
          </div>
        </form>
        {lecturerMsg && (
          <p
            className={
              lecturerMsg === t("admin.lecturerAdded") || lecturerMsg === t("admin.committeeMemberPromotedFromLecturer")
                ? "msgSuccess"
                : "err"
            }
            style={{ marginBottom: 12 }}
          >
            {lecturerMsg}
          </p>
        )}
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("register.name")}</th>
                <th>{t("register.email")}</th>
                <th>{t("admin.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {lecturers.map((l) => (
                <tr key={l.id}>
                  <td>{l.id}</td>
                  <td>{l.name}</td>
                  <td className="small">{l.email}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btnSm btnPrimary"
                      disabled={promotingLecturerId === l.id}
                      onClick={() => void addLecturerToCommitteeFromRow(l.id)}
                    >
                      {promotingLecturerId === l.id ? "…" : t("admin.addLecturerToCommitteeButton")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {lecturers.length === 0 && (
          <p className="small">{t("admin.noLecturers")}</p>
        )}
      </Card>

      <Card title={t("admin.subjects")} right={<span className="badge">{subjects.length}</span>}>
        <form onSubmit={createSubject} style={{ marginBottom: 20 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
            <div className="formGroup" style={{ marginBottom: 0, flex: "1 1 200px" }}>
              <label className="formLabel">{t("admin.newSubjectName")}</label>
              <input
                type="text"
                className="input"
                placeholder={
                  newSubjectWorkKind === "graduation"
                    ? t("admin.newSubjectNameOptionalGraduationPh")
                    : t("admin.newSubjectNameCoursePh")
                }
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
              />
              {newSubjectWorkKind === "graduation" && (
                <p className="small" style={{ marginTop: 6, color: "var(--muted)", maxWidth: 520 }}>
                  {t("admin.graduationSubjectNoNameHint")}
                </p>
              )}
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 180 }}>
              <label className="formLabel">{t("admin.assignLecturer")}</label>
              <select
                className="input"
                value={newSubjectLecturerId}
                onChange={(e) => setNewSubjectLecturerId(e.target.value === "" ? "" : Number(e.target.value))}
              >
                <option value="">{t("admin.noLecturer")}</option>
                {lecturers.map((l) => (
                  <option key={l.id} value={l.id}>{l.name} ({l.email})</option>
                ))}
              </select>
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 180 }}>
              <label className="formLabel">{t("admin.assignDepartment")}</label>
              <select
                className="input"
                value={newSubjectDepartmentId}
                onChange={(e) => {
                  const v = e.target.value === "" ? "" : Number(e.target.value);
                  setNewSubjectDepartmentId(v);
                  setNewSubjectGroupId("");
                }}
              >
                <option value="">{t("admin.noDepartment")}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 160 }}>
              <label className="formLabel">{t("admin.assignGroup")}</label>
              <select
                className="input"
                value={newSubjectGroupId}
                disabled={newSubjectDepartmentId === ""}
                onChange={(e) => setNewSubjectGroupId(e.target.value === "" ? "" : Number(e.target.value))}
              >
                <option value="">{t("admin.noGroup")}</option>
                {groupsForDepartment(newSubjectDepartmentId).map((g) => (
                  <option key={g.id} value={g.id}>{g.code}</option>
                ))}
              </select>
            </div>
            <div className="formGroup" style={{ marginBottom: 0, minWidth: 160 }}>
              <label className="formLabel">{t("admin.subjectWorkKind")}</label>
              <select
                className="input"
                value={newSubjectWorkKind}
                onChange={(e) => setNewSubjectWorkKind(e.target.value as WorkKind)}
              >
                <option value="graduation">{t("admin.workKindGraduation")}</option>
                <option value="course">{t("admin.workKindCourse")}</option>
              </select>
            </div>
            <button type="submit" className="btn btnPrimary" disabled={subjectLoading}>
              {subjectLoading ? t("admin.creatingSubject") : t("admin.createSubject")}
            </button>
            {newSubjectWorkKind === "graduation" && (
              <div
                className="small"
                style={{
                  flexBasis: "100%",
                  marginTop: 4,
                  padding: "12px 14px",
                  borderRadius: "var(--radius)",
                  border: "1px solid var(--border)",
                  background: "var(--panel)",
                  lineHeight: 1.55,
                  color: "var(--muted)",
                }}
              >
                <strong style={{ color: "var(--text)" }}>{t("admin.graduationOfficialDatesTitle")}</strong>
                <div style={{ marginTop: 6 }}>
                  {t("student.firstTokosavorum")}:{" "}
                  {formatIsoBrief(
                    scheduleRows.find((r) => r.work_kind === "graduation")?.first_tokosavorum_at,
                    i18n.language
                  )}
                </div>
                <div style={{ marginTop: 4 }}>
                  {t("student.defenseDeadline")}:{" "}
                  {formatIsoBrief(
                    scheduleRows.find((r) => r.work_kind === "graduation")?.defense_deadline_at,
                    i18n.language
                  )}
                </div>
                <div style={{ marginTop: 8 }}>{t("admin.graduationOfficialDatesEditHint")}</div>
              </div>
            )}
          </div>
        </form>
        {subjectMsg && (
          <p className={subjectMsg === t("admin.subjectCreated") ? "msgSuccess" : "err"} style={{ marginBottom: 12 }}>
            {subjectMsg}
          </p>
        )}
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{t("register.name")}</th>
                <th>{t("admin.lecturer")}</th>
                <th>{t("admin.assignLecturer")}</th>
                <th>{t("admin.department")}</th>
                <th>{t("admin.assignDepartment")}</th>
                <th>{t("register.group")}</th>
                <th>{t("admin.assignGroup")}</th>
                <th>{t("admin.subjectWorkKind")}</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td><strong>{s.name}</strong></td>
                  <td className="small">{s.lecturer_email ?? "—"}</td>
                  <td>
                    <select
                      className="input"
                      style={{ width: "auto", minWidth: 160 }}
                      value={s.lecturer_id ?? ""}
                      onChange={(e) =>
                        assignLecturer(
                          s.id,
                          e.target.value === "" ? null : Number(e.target.value)
                        )
                      }
                    >
                      <option value="">{t("admin.noLecturer")}</option>
                      {lecturers.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="small">{s.department_name ?? "—"}</td>
                  <td>
                    <select
                      className="input"
                      style={{ width: "auto", minWidth: 160 }}
                      value={s.department_id ?? ""}
                      onChange={(e) =>
                        assignDepartment(
                          s.id,
                          e.target.value === "" ? null : Number(e.target.value)
                        )
                      }
                    >
                      <option value="">{t("admin.noDepartment")}</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="small">{s.group_code ?? "—"}</td>
                  <td>
                    <select
                      className="input"
                      style={{ width: "auto", minWidth: 140 }}
                      value={s.group_id ?? ""}
                      disabled={s.department_id == null}
                      onChange={(e) =>
                        assignGroup(
                          s.id,
                          e.target.value === "" ? null : Number(e.target.value)
                        )
                      }
                    >
                      <option value="">{t("admin.noGroup")}</option>
                      {groupsForDepartment(s.department_id ?? "").map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.code}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select
                      className="input"
                      style={{ width: "auto", minWidth: 140 }}
                      value={s.work_kind ?? "graduation"}
                      onChange={(e) => assignWorkKind(s.id, e.target.value as WorkKind)}
                    >
                      <option value="graduation">{t("admin.workKindGraduation")}</option>
                      <option value="course">{t("admin.workKindCourse")}</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {subjects.length === 0 && (
          <p className="small">{t("admin.noSubjects")}</p>
        )}
      </Card>
    </div>
  );
}
