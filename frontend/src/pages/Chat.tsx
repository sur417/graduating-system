import { useCallback, useEffect, useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { getRole } from "../auth/auth";
import {
  chatThreads,
  chatMessages,
  chatPostMessage,
  chatOpenThread,
  studentSubmissions,
  lecturerSubmissions,
  type ChatThreadRow,
  type ChatMessageRow,
} from "../api/api";
import { apiErrorText } from "../utils/apiErrorText";

type SubRow = { subject_id?: number | null; subject_name?: string | null };
type LecturerSubRow = {
  student_id?: number;
  student_name?: string | null;
  subject_id?: number | null;
  subject_name?: string | null;
};

function formatWhen(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const loc = locale?.startsWith("hy") ? "hy-AM" : locale?.startsWith("ru") ? "ru-RU" : "en-US";
  return d.toLocaleString(loc, { dateStyle: "short", timeStyle: "short" });
}

export default function ChatPage() {
  const { t, i18n } = useTranslation();
  const role = getRole();
  const basePath = role === "lecturer" ? "/lecturer" : "/student";

  const [threads, setThreads] = useState<ChatThreadRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState("");
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [subjectOptions, setSubjectOptions] = useState<{ id: number; name: string }[]>([]);
  const [pickSubject, setPickSubject] = useState<number | "">("");
  const [pairOptions, setPairOptions] = useState<
    { student_id: number; student_name: string; subject_id: number; subject_name: string }[]
  >([]);
  const [pickPair, setPickPair] = useState<string>("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadThreads = useCallback(async () => {
    try {
      const list = await chatThreads();
      setThreads(Array.isArray(list) ? list : []);
      setMsg("");
    } catch (e: unknown) {
      setThreads([]);
      setMsg(apiErrorText(e, t));
    } finally {
      setLoadingThreads(false);
    }
  }, [t]);

  const loadSubjectOptions = useCallback(async () => {
    if (role !== "student") return;
    try {
      const subs = await studentSubmissions();
      const arr = Array.isArray(subs) ? subs : [];
      const map = new Map<number, string>();
      for (const row of arr as SubRow[]) {
        if (row.subject_id != null && row.subject_name) {
          map.set(row.subject_id, row.subject_name);
        }
      }
      setSubjectOptions([...map.entries()].map(([id, name]) => ({ id, name })));
    } catch {
      setSubjectOptions([]);
    }
  }, [role]);

  const loadLecturerPairOptions = useCallback(async () => {
    if (role !== "lecturer") return;
    try {
      const subs = await lecturerSubmissions();
      const arr = Array.isArray(subs) ? subs : [];
      const seen = new Set<string>();
      const out: { student_id: number; student_name: string; subject_id: number; subject_name: string }[] = [];
      for (const r of arr as LecturerSubRow[]) {
        if (r.student_id == null || r.subject_id == null || !r.subject_name) continue;
        const k = `${r.student_id}-${r.subject_id}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({
          student_id: r.student_id,
          student_name: (r.student_name && String(r.student_name).trim()) || `ID ${r.student_id}`,
          subject_id: r.subject_id,
          subject_name: r.subject_name,
        });
      }
      setPairOptions(out);
    } catch {
      setPairOptions([]);
    }
  }, [role]);

  useEffect(() => {
    void loadThreads();
    void loadSubjectOptions();
    void loadLecturerPairOptions();
  }, [loadThreads, loadSubjectOptions, loadLecturerPairOptions]);

  const loadMessagesFor = useCallback(
    async (threadId: number) => {
      setLoadingMsgs(true);
      try {
        const list = await chatMessages(threadId);
        setMessages(Array.isArray(list) ? list : []);
        setMsg("");
      } catch (e: unknown) {
        setMessages([]);
        setMsg(apiErrorText(e, t));
      } finally {
        setLoadingMsgs(false);
      }
    },
    [t]
  );

  useEffect(() => {
    if (selectedId != null) void loadMessagesFor(selectedId);
    else setMessages([]);
  }, [selectedId, loadMessagesFor]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function onOpenThread() {
    if (role === "student" && pickSubject === "") return;
    if (role === "lecturer" && !pickPair) return;
    let sidL = 0;
    let subidL = 0;
    if (role === "lecturer") {
      const parts = pickPair.split("-");
      sidL = Number(parts[0]);
      subidL = Number(parts[1]);
      if (!Number.isFinite(sidL) || !Number.isFinite(subidL)) return;
    }
    setSending(true);
    setMsg("");
    try {
      let row: ChatThreadRow;
      if (role === "student") {
        row = await chatOpenThread(Number(pickSubject));
        setPickSubject("");
      } else {
        row = await chatOpenThread(subidL, sidL);
        setPickPair("");
      }
      await loadThreads();
      setSelectedId(row.id);
    } catch (e: unknown) {
      setMsg(apiErrorText(e, t));
    } finally {
      setSending(false);
    }
  }

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    if (selectedId == null || !draft.trim()) return;
    setSending(true);
    setMsg("");
    try {
      await chatPostMessage(selectedId, draft.trim());
      setDraft("");
      await loadMessagesFor(selectedId);
      await loadThreads();
    } catch (e: unknown) {
      setMsg(apiErrorText(e, t));
    } finally {
      setSending(false);
    }
  }

  const selectedThread = threads.find((x) => x.id === selectedId);

  return (
    <div className="cardPanel">
      <div style={{ marginBottom: 16 }}>
        <Link to={basePath} className="small">
          ← {t("nav.dashboard")}
        </Link>
      </div>
      <h1 className="pageTitle">{t("chat.title")}</h1>
      <p className="pageSubtitle">{role === "lecturer" ? t("chat.subtitleLecturer") : t("chat.subtitle")}</p>
      {msg && <p className="err">{msg}</p>}

      {role === "student" && (
        <div className="cardPanel" style={{ marginBottom: 16, padding: 14 }}>
          <p className="small" style={{ marginBottom: 8 }}>
            {t("chat.startNewHint")}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <select
              className="input"
              value={pickSubject === "" ? "" : String(pickSubject)}
              onChange={(e) => {
                const v = e.target.value;
                setPickSubject(v === "" ? "" : Number(v));
              }}
            >
              <option value="">{t("chat.chooseSubject")}</option>
              {subjectOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
            <button type="button" className="btn" disabled={sending || pickSubject === ""} onClick={() => void onOpenThread()}>
              {t("chat.openOrCreate")}
            </button>
          </div>
          {subjectOptions.length === 0 && (
            <p className="small" style={{ marginTop: 8 }}>
              {t("chat.noSubmissionSubjects")}
            </p>
          )}
        </div>
      )}

      {role === "lecturer" && (
        <div className="cardPanel" style={{ marginBottom: 16, padding: 14 }}>
          <p className="small" style={{ marginBottom: 8 }}>
            {t("chat.startNewHintLecturer")}
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <select
              className="input"
              value={pickPair}
              onChange={(e) => setPickPair(e.target.value)}
            >
              <option value="">{t("chat.chooseStudentSubject")}</option>
              {pairOptions.map((o) => (
                <option key={`${o.student_id}-${o.subject_id}`} value={`${o.student_id}-${o.subject_id}`}>
                  {o.student_name} — {o.subject_name}
                </option>
              ))}
            </select>
            <button type="button" className="btn" disabled={sending || !pickPair} onClick={() => void onOpenThread()}>
              {t("chat.openOrCreate")}
            </button>
          </div>
          {pairOptions.length === 0 && (
            <p className="small" style={{ marginTop: 8 }}>
              {t("chat.noLecturerPairs")}
            </p>
          )}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(200px, 1fr) minmax(0, 2fr)",
          gap: 16,
          minHeight: 420,
        }}
      >
        <div className="cardPanel" style={{ padding: 12, margin: 0 }}>
          <h2 style={{ fontSize: "1rem", margin: "0 0 8px" }}>{t("chat.threads")}</h2>
          {loadingThreads ? (
            <p className="small">…</p>
          ) : threads.length === 0 ? (
            <p className="small">{t("chat.noThreads")}</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 4 }}>
              {threads.map((th) => (
                <li key={th.id}>
                  <button
                    type="button"
                    className="btn btnSm"
                    style={{
                      width: "100%",
                      textAlign: "left",
                      fontWeight: selectedId === th.id ? 700 : 400,
                      background: selectedId === th.id ? "rgba(99, 102, 241, 0.12)" : undefined,
                    }}
                    onClick={() => setSelectedId(th.id)}
                  >
                    <div style={{ fontSize: "0.9rem" }}>{th.subject_name ?? "—"}</div>
                    <div className="small">{th.other_user_name}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="cardPanel" style={{ padding: 12, margin: 0, display: "flex", flexDirection: "column" }}>
          {!selectedId ? (
            <p className="small">{t("chat.selectThread")}</p>
          ) : (
            <>
              <div style={{ marginBottom: 8 }}>
                <strong>{selectedThread?.subject_name}</strong>
                <span className="small" style={{ marginLeft: 8 }}>
                  {selectedThread?.other_user_name}
                </span>
              </div>
              <div
                style={{
                  flex: 1,
                  overflowY: "auto",
                  border: "1px solid var(--border)",
                  borderRadius: "var(--radius)",
                  padding: 10,
                  marginBottom: 10,
                  maxHeight: 360,
                  background: "var(--surface2, #f9fafb)",
                }}
              >
                {loadingMsgs ? (
                  <p className="small">…</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} style={{ marginBottom: 10 }}>
                      <span className="small" style={{ fontWeight: 600 }}>
                        {m.sender_name}
                      </span>
                      <span className="small" style={{ marginLeft: 8, opacity: 0.75 }}>
                        {m.created_at ? formatWhen(m.created_at, i18n.language) : ""}
                      </span>
                      <div style={{ whiteSpace: "pre-wrap", marginTop: 2 }}>{m.body}</div>
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>
              <form onSubmit={onSend} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                <textarea
                  className="input"
                  rows={2}
                  style={{ flex: 1, resize: "vertical" }}
                  placeholder={t("chat.messagePlaceholder")}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={sending}
                />
                <button type="submit" className="btn" disabled={sending || !draft.trim()}>
                  {t("chat.send")}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
