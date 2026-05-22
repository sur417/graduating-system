--
-- PostgreSQL database dump
--

\restrict OWFzlfmkngenefzbzS2Rif0vjUPPgQAggD6Gy0vvtk9narBEVKdIC2O5y7W93my

-- Dumped from database version 16.11
-- Dumped by pg_dump version 16.11

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_group_id_fkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_faculty_id_fkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_department_id_fkey;
ALTER TABLE IF EXISTS ONLY public.submissions DROP CONSTRAINT IF EXISTS submissions_subject_id_fkey;
ALTER TABLE IF EXISTS ONLY public.submissions DROP CONSTRAINT IF EXISTS submissions_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.submissions DROP CONSTRAINT IF EXISTS submissions_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.subjects DROP CONSTRAINT IF EXISTS subjects_lecturer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.subjects DROP CONSTRAINT IF EXISTS subjects_group_id_fkey;
ALTER TABLE IF EXISTS ONLY public.subjects DROP CONSTRAINT IF EXISTS subjects_department_id_fkey;
ALTER TABLE IF EXISTS ONLY public.student_groups DROP CONSTRAINT IF EXISTS student_groups_department_id_fkey;
ALTER TABLE IF EXISTS ONLY public.projects DROP CONSTRAINT IF EXISTS projects_subject_id_fkey;
ALTER TABLE IF EXISTS ONLY public.projects DROP CONSTRAINT IF EXISTS projects_lecturer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.project_work DROP CONSTRAINT IF EXISTS project_work_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.project_work DROP CONSTRAINT IF EXISTS project_work_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.project_work DROP CONSTRAINT IF EXISTS project_work_grader_id_fkey;
ALTER TABLE IF EXISTS ONLY public.project_students DROP CONSTRAINT IF EXISTS project_students_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.project_students DROP CONSTRAINT IF EXISTS project_students_project_id_fkey;
ALTER TABLE IF EXISTS ONLY public.notifications DROP CONSTRAINT IF EXISTS notifications_created_by_id_fkey;
ALTER TABLE IF EXISTS ONLY public.notification_reads DROP CONSTRAINT IF EXISTS notification_reads_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.notification_reads DROP CONSTRAINT IF EXISTS notification_reads_notification_id_fkey;
ALTER TABLE IF EXISTS ONLY public.grades DROP CONSTRAINT IF EXISTS grades_submission_id_fkey;
ALTER TABLE IF EXISTS ONLY public.grades DROP CONSTRAINT IF EXISTS grades_lecturer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.departments DROP CONSTRAINT IF EXISTS departments_faculty_id_fkey;
ALTER TABLE IF EXISTS ONLY public.chat_threads DROP CONSTRAINT IF EXISTS chat_threads_subject_id_fkey;
ALTER TABLE IF EXISTS ONLY public.chat_threads DROP CONSTRAINT IF EXISTS chat_threads_student_id_fkey;
ALTER TABLE IF EXISTS ONLY public.chat_threads DROP CONSTRAINT IF EXISTS chat_threads_lecturer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.chat_messages DROP CONSTRAINT IF EXISTS chat_messages_thread_id_fkey;
ALTER TABLE IF EXISTS ONLY public.chat_messages DROP CONSTRAINT IF EXISTS chat_messages_sender_id_fkey;
DROP INDEX IF EXISTS public.uq_grade_sub_kind_milestone;
DROP INDEX IF EXISTS public.ix_work_kind_schedules_id;
DROP INDEX IF EXISTS public.ix_users_role;
DROP INDEX IF EXISTS public.ix_users_id;
DROP INDEX IF EXISTS public.ix_users_email;
DROP INDEX IF EXISTS public.ix_submissions_id;
DROP INDEX IF EXISTS public.ix_subjects_id;
DROP INDEX IF EXISTS public.ix_student_groups_id;
DROP INDEX IF EXISTS public.ix_projects_id;
DROP INDEX IF EXISTS public.ix_project_work_id;
DROP INDEX IF EXISTS public.ix_project_students_id;
DROP INDEX IF EXISTS public.ix_notifications_id;
DROP INDEX IF EXISTS public.ix_notification_reads_id;
DROP INDEX IF EXISTS public.ix_grades_id;
DROP INDEX IF EXISTS public.ix_faculties_id;
DROP INDEX IF EXISTS public.ix_departments_id;
DROP INDEX IF EXISTS public.ix_chat_threads_student;
DROP INDEX IF EXISTS public.ix_chat_threads_lecturer;
DROP INDEX IF EXISTS public.ix_chat_threads_id;
DROP INDEX IF EXISTS public.ix_chat_messages_id;
ALTER TABLE IF EXISTS ONLY public.work_kind_schedules DROP CONSTRAINT IF EXISTS work_kind_schedules_work_kind_key;
ALTER TABLE IF EXISTS ONLY public.work_kind_schedules DROP CONSTRAINT IF EXISTS work_kind_schedules_pkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.student_groups DROP CONSTRAINT IF EXISTS uq_student_group_dept_code;
ALTER TABLE IF EXISTS ONLY public.chat_threads DROP CONSTRAINT IF EXISTS uq_chat_thread_participants_subject;
ALTER TABLE IF EXISTS ONLY public.submissions DROP CONSTRAINT IF EXISTS submissions_pkey;
ALTER TABLE IF EXISTS ONLY public.subjects DROP CONSTRAINT IF EXISTS subjects_pkey;
ALTER TABLE IF EXISTS ONLY public.student_groups DROP CONSTRAINT IF EXISTS student_groups_pkey;
ALTER TABLE IF EXISTS ONLY public.projects DROP CONSTRAINT IF EXISTS projects_pkey;
ALTER TABLE IF EXISTS ONLY public.project_work DROP CONSTRAINT IF EXISTS project_work_pkey;
ALTER TABLE IF EXISTS ONLY public.project_students DROP CONSTRAINT IF EXISTS project_students_pkey;
ALTER TABLE IF EXISTS ONLY public.notifications DROP CONSTRAINT IF EXISTS notifications_pkey;
ALTER TABLE IF EXISTS ONLY public.notification_reads DROP CONSTRAINT IF EXISTS notification_reads_pkey;
ALTER TABLE IF EXISTS ONLY public.grades DROP CONSTRAINT IF EXISTS grades_pkey;
ALTER TABLE IF EXISTS ONLY public.faculties DROP CONSTRAINT IF EXISTS faculties_pkey;
ALTER TABLE IF EXISTS ONLY public.departments DROP CONSTRAINT IF EXISTS departments_pkey;
ALTER TABLE IF EXISTS ONLY public.chat_threads DROP CONSTRAINT IF EXISTS chat_threads_pkey;
ALTER TABLE IF EXISTS ONLY public.chat_messages DROP CONSTRAINT IF EXISTS chat_messages_pkey;
ALTER TABLE IF EXISTS public.work_kind_schedules ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.users ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.submissions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.subjects ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.student_groups ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.projects ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.project_work ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.project_students ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.notifications ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.notification_reads ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.grades ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.faculties ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.departments ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.chat_threads ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.chat_messages ALTER COLUMN id DROP DEFAULT;
DROP SEQUENCE IF EXISTS public.work_kind_schedules_id_seq;
DROP TABLE IF EXISTS public.work_kind_schedules;
DROP SEQUENCE IF EXISTS public.users_id_seq;
DROP TABLE IF EXISTS public.users;
DROP SEQUENCE IF EXISTS public.submissions_id_seq;
DROP TABLE IF EXISTS public.submissions;
DROP SEQUENCE IF EXISTS public.subjects_id_seq;
DROP TABLE IF EXISTS public.subjects;
DROP SEQUENCE IF EXISTS public.student_groups_id_seq;
DROP TABLE IF EXISTS public.student_groups;
DROP SEQUENCE IF EXISTS public.projects_id_seq;
DROP TABLE IF EXISTS public.projects;
DROP SEQUENCE IF EXISTS public.project_work_id_seq;
DROP TABLE IF EXISTS public.project_work;
DROP SEQUENCE IF EXISTS public.project_students_id_seq;
DROP TABLE IF EXISTS public.project_students;
DROP SEQUENCE IF EXISTS public.notifications_id_seq;
DROP TABLE IF EXISTS public.notifications;
DROP SEQUENCE IF EXISTS public.notification_reads_id_seq;
DROP TABLE IF EXISTS public.notification_reads;
DROP SEQUENCE IF EXISTS public.grades_id_seq;
DROP TABLE IF EXISTS public.grades;
DROP SEQUENCE IF EXISTS public.faculties_id_seq;
DROP TABLE IF EXISTS public.faculties;
DROP SEQUENCE IF EXISTS public.departments_id_seq;
DROP TABLE IF EXISTS public.departments;
DROP SEQUENCE IF EXISTS public.chat_threads_id_seq;
DROP TABLE IF EXISTS public.chat_threads;
DROP SEQUENCE IF EXISTS public.chat_messages_id_seq;
DROP TABLE IF EXISTS public.chat_messages;
SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: chat_messages; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.chat_messages (
    id integer NOT NULL,
    thread_id integer NOT NULL,
    sender_id integer NOT NULL,
    body text NOT NULL,
    created_at timestamp without time zone NOT NULL
);


ALTER TABLE public.chat_messages OWNER TO postgres;

--
-- Name: chat_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.chat_messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.chat_messages_id_seq OWNER TO postgres;

--
-- Name: chat_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.chat_messages_id_seq OWNED BY public.chat_messages.id;


--
-- Name: chat_threads; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.chat_threads (
    id integer NOT NULL,
    student_id integer NOT NULL,
    lecturer_id integer NOT NULL,
    subject_id integer NOT NULL,
    updated_at timestamp without time zone NOT NULL
);


ALTER TABLE public.chat_threads OWNER TO postgres;

--
-- Name: chat_threads_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.chat_threads_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.chat_threads_id_seq OWNER TO postgres;

--
-- Name: chat_threads_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.chat_threads_id_seq OWNED BY public.chat_threads.id;


--
-- Name: departments; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.departments (
    id integer NOT NULL,
    name character varying(200) NOT NULL,
    faculty_id integer NOT NULL
);


ALTER TABLE public.departments OWNER TO postgres;

--
-- Name: departments_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.departments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.departments_id_seq OWNER TO postgres;

--
-- Name: departments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.departments_id_seq OWNED BY public.departments.id;


--
-- Name: faculties; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.faculties (
    id integer NOT NULL,
    name character varying(200) NOT NULL
);


ALTER TABLE public.faculties OWNER TO postgres;

--
-- Name: faculties_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.faculties_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.faculties_id_seq OWNER TO postgres;

--
-- Name: faculties_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.faculties_id_seq OWNED BY public.faculties.id;


--
-- Name: grades; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.grades (
    id integer NOT NULL,
    submission_id integer NOT NULL,
    lecturer_id integer NOT NULL,
    score integer,
    comment character varying(1000),
    graded_at timestamp without time zone NOT NULL,
    grade_kind character varying(40) DEFAULT 'review'::character varying NOT NULL,
    milestone_number integer DEFAULT 0 NOT NULL,
    edited_at timestamp without time zone
);


ALTER TABLE public.grades OWNER TO postgres;

--
-- Name: grades_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.grades_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.grades_id_seq OWNER TO postgres;

--
-- Name: grades_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.grades_id_seq OWNED BY public.grades.id;


--
-- Name: notification_reads; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.notification_reads (
    id integer NOT NULL,
    user_id integer NOT NULL,
    notification_id integer NOT NULL
);


ALTER TABLE public.notification_reads OWNER TO postgres;

--
-- Name: notification_reads_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.notification_reads_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.notification_reads_id_seq OWNER TO postgres;

--
-- Name: notification_reads_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.notification_reads_id_seq OWNED BY public.notification_reads.id;


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.notifications (
    id integer NOT NULL,
    title character varying(300) NOT NULL,
    body text,
    target_roles character varying(200) NOT NULL,
    type character varying(50),
    created_at timestamp without time zone,
    created_by_id integer,
    deadline_at timestamp without time zone
);


ALTER TABLE public.notifications OWNER TO postgres;

--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.notifications_id_seq OWNER TO postgres;

--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;


--
-- Name: project_students; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.project_students (
    id integer NOT NULL,
    project_id integer NOT NULL,
    student_id integer NOT NULL
);


ALTER TABLE public.project_students OWNER TO postgres;

--
-- Name: project_students_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.project_students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.project_students_id_seq OWNER TO postgres;

--
-- Name: project_students_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.project_students_id_seq OWNED BY public.project_students.id;


--
-- Name: project_work; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.project_work (
    id integer NOT NULL,
    project_id integer NOT NULL,
    student_id integer NOT NULL,
    description text,
    progress_update text,
    file_path character varying(500),
    status character varying(50),
    created_at timestamp without time zone,
    submitted_at timestamp without time zone,
    score integer,
    comment text,
    graded_at timestamp without time zone,
    grader_id integer
);


ALTER TABLE public.project_work OWNER TO postgres;

--
-- Name: project_work_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.project_work_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.project_work_id_seq OWNER TO postgres;

--
-- Name: project_work_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.project_work_id_seq OWNED BY public.project_work.id;


--
-- Name: projects; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.projects (
    id integer NOT NULL,
    name character varying(300) NOT NULL,
    lecturer_id integer NOT NULL,
    subject_id integer,
    submission_deadline timestamp without time zone,
    grading_deadline timestamp without time zone,
    created_at timestamp without time zone,
    graded_by_committee boolean DEFAULT false NOT NULL
);


ALTER TABLE public.projects OWNER TO postgres;

--
-- Name: projects_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.projects_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.projects_id_seq OWNER TO postgres;

--
-- Name: projects_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.projects_id_seq OWNED BY public.projects.id;


--
-- Name: student_groups; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.student_groups (
    id integer NOT NULL,
    code character varying(100) NOT NULL,
    department_id integer NOT NULL
);


ALTER TABLE public.student_groups OWNER TO postgres;

--
-- Name: student_groups_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.student_groups_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.student_groups_id_seq OWNER TO postgres;

--
-- Name: student_groups_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.student_groups_id_seq OWNED BY public.student_groups.id;


--
-- Name: subjects; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.subjects (
    id integer NOT NULL,
    name character varying(200) NOT NULL,
    lecturer_id integer,
    department_id integer,
    work_kind character varying(20) DEFAULT 'graduation'::character varying NOT NULL,
    group_id integer
);


ALTER TABLE public.subjects OWNER TO postgres;

--
-- Name: subjects_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.subjects_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.subjects_id_seq OWNER TO postgres;

--
-- Name: subjects_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.subjects_id_seq OWNED BY public.subjects.id;


--
-- Name: submissions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.submissions (
    id integer NOT NULL,
    student_id integer NOT NULL,
    file_path character varying(500),
    status character varying(30) NOT NULL,
    created_at timestamp without time zone NOT NULL,
    subject_id integer,
    project_id integer,
    defense_reminder_sent_at timestamp without time zone,
    tokosavorum_highest_passed integer DEFAULT 0 NOT NULL,
    tokosavorum_last_failed_milestone integer
);


ALTER TABLE public.submissions OWNER TO postgres;

--
-- Name: submissions_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.submissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.submissions_id_seq OWNER TO postgres;

--
-- Name: submissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.submissions_id_seq OWNED BY public.submissions.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    hashed_password character varying(255) NOT NULL,
    role character varying(30) NOT NULL,
    faculty_id integer,
    department_id integer,
    is_committee boolean DEFAULT false NOT NULL,
    email_verified boolean DEFAULT true NOT NULL,
    phone character varying(50),
    group_code character varying(100),
    committee_is_chair boolean DEFAULT false NOT NULL,
    grad_submit_reminder_for_deadline_at timestamp without time zone,
    course_submit_reminder_for_deadline_at timestamp without time zone,
    group_id integer
);


ALTER TABLE public.users OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO postgres;

--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: work_kind_schedules; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.work_kind_schedules (
    id integer NOT NULL,
    work_kind character varying(20) NOT NULL,
    first_tokosavorum_at timestamp without time zone,
    defense_deadline_at timestamp without time zone,
    second_tokosavorum_at timestamp without time zone,
    third_tokosavorum_at timestamp without time zone
);


ALTER TABLE public.work_kind_schedules OWNER TO postgres;

--
-- Name: work_kind_schedules_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.work_kind_schedules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.work_kind_schedules_id_seq OWNER TO postgres;

--
-- Name: work_kind_schedules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.work_kind_schedules_id_seq OWNED BY public.work_kind_schedules.id;


--
-- Name: chat_messages id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages ALTER COLUMN id SET DEFAULT nextval('public.chat_messages_id_seq'::regclass);


--
-- Name: chat_threads id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_threads ALTER COLUMN id SET DEFAULT nextval('public.chat_threads_id_seq'::regclass);


--
-- Name: departments id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.departments ALTER COLUMN id SET DEFAULT nextval('public.departments_id_seq'::regclass);


--
-- Name: faculties id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.faculties ALTER COLUMN id SET DEFAULT nextval('public.faculties_id_seq'::regclass);


--
-- Name: grades id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.grades ALTER COLUMN id SET DEFAULT nextval('public.grades_id_seq'::regclass);


--
-- Name: notification_reads id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notification_reads ALTER COLUMN id SET DEFAULT nextval('public.notification_reads_id_seq'::regclass);


--
-- Name: notifications id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);


--
-- Name: project_students id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.project_students ALTER COLUMN id SET DEFAULT nextval('public.project_students_id_seq'::regclass);


--
-- Name: project_work id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.project_work ALTER COLUMN id SET DEFAULT nextval('public.project_work_id_seq'::regclass);


--
-- Name: projects id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects ALTER COLUMN id SET DEFAULT nextval('public.projects_id_seq'::regclass);


--
-- Name: student_groups id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student_groups ALTER COLUMN id SET DEFAULT nextval('public.student_groups_id_seq'::regclass);


--
-- Name: subjects id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.subjects ALTER COLUMN id SET DEFAULT nextval('public.subjects_id_seq'::regclass);


--
-- Name: submissions id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.submissions ALTER COLUMN id SET DEFAULT nextval('public.submissions_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Name: work_kind_schedules id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.work_kind_schedules ALTER COLUMN id SET DEFAULT nextval('public.work_kind_schedules_id_seq'::regclass);


--
-- Data for Name: chat_messages; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.chat_messages (id, thread_id, sender_id, body, created_at) FROM stdin;
1	2	8	Hello	2026-04-26 16:19:46.443374
\.


--
-- Data for Name: chat_threads; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.chat_threads (id, student_id, lecturer_id, subject_id, updated_at) FROM stdin;
1	8	9	3	2026-04-23 22:33:30.297703
2	8	21	4	2026-04-26 16:19:46.434248
\.


--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.departments (id, name, faculty_id) FROM stdin;
1	ՏՏ	1
2	ՏԱԾԱ	1
\.


--
-- Data for Name: faculties; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.faculties (id, name) FROM stdin;
1	ՏՀՏԷ
\.


--
-- Data for Name: grades; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.grades (id, submission_id, lecturer_id, score, comment, graded_at, grade_kind, milestone_number, edited_at) FROM stdin;
1	6	9	85	good job\n	2026-02-03 14:56:08.131681	review	0	\N
2	7	9	100	good work\n	2026-03-16 09:54:15.507324	review	0	\N
3	5	9	91		2026-03-16 10:25:27.944602	review	0	\N
4	8	9	85		2026-04-18 14:14:41.58834	review	0	\N
5	4	9	85		2026-04-18 14:44:43.266477	review	0	\N
6	8	18	8		2026-04-18 16:32:36.910587	committee_tokosavorum	1	\N
7	7	18	7		2026-04-18 16:32:39.826186	committee_tokosavorum	1	\N
8	5	18	7		2026-04-18 16:32:43.273287	committee_tokosavorum	1	\N
9	6	18	7		2026-04-18 16:32:44.456937	committee_tokosavorum	1	\N
10	4	18	7		2026-04-18 16:32:45.90906	committee_tokosavorum	1	\N
11	8	18	85		2026-04-18 16:32:53.956125	defense	0	\N
12	7	18	85		2026-04-18 16:32:55.407517	defense	0	\N
13	6	18	85		2026-04-18 16:32:56.824438	defense	0	\N
14	5	18	85		2026-04-18 16:32:58.518711	defense	0	\N
15	4	18	85		2026-04-18 16:33:01.834335	defense	0	\N
16	8	18	7		2026-04-18 20:39:08.420463	committee_tokosavorum	2	\N
17	8	18	7		2026-04-18 20:50:02.296409	committee_tokosavorum	3	\N
18	7	18	7		2026-04-18 20:50:11.382656	committee_tokosavorum	2	\N
19	7	18	7		2026-04-18 20:50:14.529246	committee_tokosavorum	3	\N
20	6	18	7		2026-04-18 20:50:27.550153	committee_tokosavorum	2	\N
21	6	18	7		2026-04-18 20:50:32.228305	committee_tokosavorum	3	\N
22	8	20	85		2026-04-18 21:08:32.168278	defense	0	\N
23	7	20	85		2026-04-18 21:08:34.234681	defense	0	\N
24	6	20	85		2026-04-18 21:08:37.179581	defense	0	\N
25	5	20	85		2026-04-18 21:08:40.31573	defense	0	\N
26	4	20	85		2026-04-18 21:09:05.825672	defense	0	\N
27	5	20	7		2026-04-18 21:09:20.887788	committee_tokosavorum	1	\N
28	5	20	7		2026-04-18 21:09:24.369185	committee_tokosavorum	2	\N
29	5	20	7		2026-04-18 21:09:27.070732	committee_tokosavorum	3	\N
30	4	20	7		2026-04-18 21:09:29.796547	committee_tokosavorum	1	\N
31	4	20	7		2026-04-18 21:09:34.661351	committee_tokosavorum	2	\N
32	4	20	7		2026-04-18 21:09:37.784885	committee_tokosavorum	3	\N
33	9	20	85		2026-04-18 23:59:35.367168	defense	0	\N
34	9	18	85		2026-04-19 00:00:10.538982	defense	0	\N
35	9	19	85		2026-04-19 00:01:10.642908	defense	0	\N
36	9	19	7		2026-04-19 00:01:21.568135	committee_tokosavorum	1	\N
37	9	20	7		2026-04-19 00:01:39.304975	committee_tokosavorum	2	\N
38	9	19	7		2026-04-19 00:02:31.12654	committee_tokosavorum	2	\N
39	9	20	70		2026-04-26 16:21:58.79413	committee_tokosavorum	3	\N
40	9	18	70		2026-04-26 16:23:06.684288	committee_tokosavorum	3	\N
41	9	19	70		2026-04-26 16:23:45.695152	committee_tokosavorum	3	\N
42	10	19	40		2026-04-26 16:53:48.091757	committee_tokosavorum	1	\N
43	10	20	70		2026-05-19 21:22:23.039964	defense	0	\N
44	10	20	40		2026-05-19 21:24:06.259616	committee_tokosavorum	1	\N
\.


--
-- Data for Name: notification_reads; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.notification_reads (id, user_id, notification_id) FROM stdin;
1	8	1
\.


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.notifications (id, title, body, target_roles, type, created_at, created_by_id, deadline_at) FROM stdin;
1	Տոկոսավորում	Տոկոսավորումը կլինի մարտի 16 ին ։	student	grading_week_start	2026-03-14 21:03:52.537481	9	2026-03-16 00:00:00
\.


--
-- Data for Name: project_students; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.project_students (id, project_id, student_id) FROM stdin;
2	1	11
3	1	8
\.


--
-- Data for Name: project_work; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.project_work (id, project_id, student_id, description, progress_update, file_path, status, created_at, submitted_at, score, comment, graded_at, grader_id) FROM stdin;
1	1	8	+	+	C:\\Users\\User\\Desktop\\grading_system - 22 - ՎԵՐՋՆԱԿԱՆ\\uploads\\project1_user8_glux3 - Copy.pdf	submitted	2026-03-15 12:30:25.565298	2026-03-15 12:30:40.487887	100		2026-03-15 13:15:12.087492	9
2	1	8			\N	submitted	2026-03-15 12:42:31.438636	2026-03-15 12:42:34.472157	97		2026-03-15 13:15:22.851504	9
3	1	8			C:\\Users\\User\\Desktop\\grading_system - 22 - ՎԵՐՋՆԱԿԱՆ\\uploads\\project1_user8_Տիտղոսաթերթ_ՏՏ255_Սուրեն_վերջնական.pdf	submitted	2026-03-16 10:40:28.11699	2026-03-16 10:41:04.791498	\N	\N	\N	\N
\.


--
-- Data for Name: projects; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.projects (id, name, lecturer_id, subject_id, submission_deadline, grading_deadline, created_at, graded_by_committee) FROM stdin;
1	Տոկոսավորում	9	\N	2026-03-16 23:59:59	2026-03-20 23:59:59	2026-03-14 21:08:34.80529	f
\.


--
-- Data for Name: student_groups; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.student_groups (id, code, department_id) FROM stdin;
2	ՏՏ255	2
\.


--
-- Data for Name: subjects; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.subjects (id, name, lecturer_id, department_id, work_kind, group_id) FROM stdin;
4	Ավարտական աշխատանք — ՏՏ	21	2	graduation	2
3	Mathematics	21	2	course	2
2	Օ․Հ․	21	2	course	2
\.


--
-- Data for Name: submissions; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.submissions (id, student_id, file_path, status, created_at, subject_id, project_id, defense_reminder_sent_at, tokosavorum_highest_passed, tokosavorum_last_failed_milestone) FROM stdin;
8	8	C:\\Users\\User\\Desktop\\grading_system - 22 - Copy\\uploads\\user8_Ch8.pdf	graded	2026-04-09 20:31:54.789206	3	\N	\N	3	\N
7	8	C:\\Users\\User\\Desktop\\grading_system\\uploads\\user8_praktika.docx	graded	2026-02-24 11:54:48.886762	3	\N	\N	3	\N
6	8	C:\\Users\\User\\Desktop\\grading_system\\uploads\\user8_Տիտղոսաթերթ.odt	graded	2026-02-03 14:51:35.302067	3	\N	\N	3	\N
5	8	C:\\Users\\User\\Desktop\\grading_system\\uploads\\user8_Տիտղոսաթերթ.odt	graded	2026-02-03 14:48:59.714014	3	\N	\N	3	\N
4	8	C:\\Users\\User\\Desktop\\grading_system\\uploads\\user8_Տիտղոսաթերթ.odt	graded	2026-02-03 14:46:00.455152	3	\N	\N	3	\N
9	8	C:\\Users\\User\\Desktop\\grading_system - 22 - Copy\\uploads\\user8_Ch9.pdf	submitted	2026-04-18 23:59:19.257218	4	\N	\N	3	\N
10	8	C:\\Users\\User\\Desktop\\grading_system - 22 - Copy\\uploads\\user8_Դիպլոմային Սուրեն ստուգած.pdf	submitted	2026-04-26 16:48:03.308279	4	\N	\N	0	\N
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, name, email, hashed_password, role, faculty_id, department_id, is_committee, email_verified, phone, group_code, committee_is_chair, grad_submit_reminder_for_deadline_at, course_submit_reminder_for_deadline_at, group_id) FROM stdin;
13	Armen Poxosyan	student5@gmail.com	$pbkdf2-sha256$29000$.1.rFaKUcm6NESJESAnh/A$IJdB4EhRJHmP9gsNk2BsuEY88.gwH34u/0SDDv7GIdo	student	\N	\N	f	t	\N	\N	f	\N	\N	\N
16	Anna Bejanyan	bejanyananna2000@gmail.com	$pbkdf2-sha256$29000$8N57LyXk/B/j/B8jZEwJwQ$OaC8URmGZHB.4n5OKtFi1EbqgzsUxnmmWPbyrDk3Zrg	student	\N	\N	f	t	077319255	255	f	\N	\N	\N
8	Բեջանյան Սուրեն	student1@gmail.com	$pbkdf2-sha256$29000$bE0pJaR0bs25FyIkRMh57w$hJNZp88dH2lNM5YbqYJcyWyHNGfF5svMdCEriBS/Ovc	student	\N	\N	f	t	\N	\N	f	\N	\N	\N
9	Anun Azganun	lecturer1@gmail.com	$pbkdf2-sha256$29000$RWjt/T.HUErpHaNUKuV87w$Z8D1b8Lp0WDEZ7FvdHomSJvoocDfuRkOe27GAImK0AE	lecturer	\N	\N	t	t	\N	\N	f	\N	\N	\N
11	student3	suren.bejanyan.2002@gmail.com	$pbkdf2-sha256$29000$iPGe835vjZESwjhHaM1Zqw$ZWfv3P4//5DrVu7q0z9FbCskGcGhswA322V4ZbY/COU	student	\N	\N	f	t	\N	\N	f	\N	\N	\N
21	Արմեն Աթոյան	atoyan.armen@gmail.com	$pbkdf2-sha256$29000$U2rNOSdkjBHCmDOmNCZkTA$4g4ERzi1T14HBZwiZ9Zupz4km57Z/PrlsUrKwBYLBUw	lecturer	\N	\N	f	t	\N	\N	f	\N	\N	\N
15	Suren Bejanyan	bejanyan.2002@mail.ru	$pbkdf2-sha256$29000$NYbwvneOsZaSEqLU.n8PoQ$bZygmflnFXjdVI2YBb9Hejy8HjcGJjwSjC3pxG6uRJA	student	\N	\N	f	t	077319255	255	f	\N	\N	\N
10	student2	student2@gmail.com	$pbkdf2-sha256$29000$3Ps/J4TQutcaA8B4T.ldKw$t5xyT57Bpsa9qHsGrhQh7BloUNOl1zn4W15tkEiFKRs	student	\N	\N	f	t	\N	\N	f	\N	\N	\N
17	Ani Mamyan	animamyan59@gmail.com	$pbkdf2-sha256$29000$QOj9X2tNqfW.lzImZAyB0A$NE5fHkGyZsxlaUCq4HlDfuh7dkzxO4aSuO896Lsy/gA	student	\N	\N	f	t	077319255	255	f	\N	\N	\N
19	Արման Մակարյան	makaryan.arman@gmail.com	$pbkdf2-sha256$29000$aU2JsZYSwpgT4jwHgPB.jw$nSC/WzM4c8H0FHDOHIvZASaLLqaZrj9R4tUygxRGcaA	committee	\N	2	f	t	\N	\N	t	\N	\N	\N
18	Արմեն Ասատրյան	asatryan.armen@gmail.com	$pbkdf2-sha256$29000$ilHqfe.9F6KU8p7T2lurdQ$3Rk6LyBQh8sKXHU6s2zOqqf156HT2OD7.IxeWTQYrNk	committee	\N	2	f	t	\N	\N	f	\N	\N	\N
20	Մհեր Ալավերդյան	alaverdyan.mher@gmail.com	$pbkdf2-sha256$29000$AYAQgpAyBoBwDmHsvTfGGA$2SltLHnGql/Rzc6mmwJb.2brgOIE/R15j.OcbXmhqnE	committee	\N	2	f	t	\N	\N	f	\N	\N	\N
7	Admin	admin@gmail.com	$pbkdf2-sha256$29000$9L639l4LoVRqDQEAoJTSeg$PMBqvdMDyDbCEl99DtVZItr2eWdVA82qf.AzLQbDVJo	admin	\N	\N	f	t	\N	\N	f	\N	\N	\N
\.


--
-- Data for Name: work_kind_schedules; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.work_kind_schedules (id, work_kind, first_tokosavorum_at, defense_deadline_at, second_tokosavorum_at, third_tokosavorum_at) FROM stdin;
2	course	\N	\N	\N	\N
1	graduation	2026-04-26 05:07:00	2026-04-26 05:08:00	2026-04-26 05:07:00	2026-04-26 05:08:00
\.


--
-- Name: chat_messages_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.chat_messages_id_seq', 1, true);


--
-- Name: chat_threads_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.chat_threads_id_seq', 2, true);


--
-- Name: departments_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.departments_id_seq', 2, true);


--
-- Name: faculties_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.faculties_id_seq', 1, true);


--
-- Name: grades_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.grades_id_seq', 44, true);


--
-- Name: notification_reads_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.notification_reads_id_seq', 1, true);


--
-- Name: notifications_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.notifications_id_seq', 1, true);


--
-- Name: project_students_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.project_students_id_seq', 3, true);


--
-- Name: project_work_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.project_work_id_seq', 3, true);


--
-- Name: projects_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.projects_id_seq', 1, true);


--
-- Name: student_groups_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.student_groups_id_seq', 2, true);


--
-- Name: subjects_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.subjects_id_seq', 4, true);


--
-- Name: submissions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.submissions_id_seq', 10, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.users_id_seq', 21, true);


--
-- Name: work_kind_schedules_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.work_kind_schedules_id_seq', 414, true);


--
-- Name: chat_messages chat_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_pkey PRIMARY KEY (id);


--
-- Name: chat_threads chat_threads_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_threads
    ADD CONSTRAINT chat_threads_pkey PRIMARY KEY (id);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: faculties faculties_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.faculties
    ADD CONSTRAINT faculties_pkey PRIMARY KEY (id);


--
-- Name: grades grades_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_pkey PRIMARY KEY (id);


--
-- Name: notification_reads notification_reads_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notification_reads
    ADD CONSTRAINT notification_reads_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: project_students project_students_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.project_students
    ADD CONSTRAINT project_students_pkey PRIMARY KEY (id);


--
-- Name: project_work project_work_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.project_work
    ADD CONSTRAINT project_work_pkey PRIMARY KEY (id);


--
-- Name: projects projects_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);


--
-- Name: student_groups student_groups_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student_groups
    ADD CONSTRAINT student_groups_pkey PRIMARY KEY (id);


--
-- Name: subjects subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_pkey PRIMARY KEY (id);


--
-- Name: submissions submissions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.submissions
    ADD CONSTRAINT submissions_pkey PRIMARY KEY (id);


--
-- Name: chat_threads uq_chat_thread_participants_subject; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_threads
    ADD CONSTRAINT uq_chat_thread_participants_subject UNIQUE (student_id, lecturer_id, subject_id);


--
-- Name: student_groups uq_student_group_dept_code; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student_groups
    ADD CONSTRAINT uq_student_group_dept_code UNIQUE (department_id, code);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: work_kind_schedules work_kind_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.work_kind_schedules
    ADD CONSTRAINT work_kind_schedules_pkey PRIMARY KEY (id);


--
-- Name: work_kind_schedules work_kind_schedules_work_kind_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.work_kind_schedules
    ADD CONSTRAINT work_kind_schedules_work_kind_key UNIQUE (work_kind);


--
-- Name: ix_chat_messages_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_chat_messages_id ON public.chat_messages USING btree (id);


--
-- Name: ix_chat_threads_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_chat_threads_id ON public.chat_threads USING btree (id);


--
-- Name: ix_chat_threads_lecturer; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_chat_threads_lecturer ON public.chat_threads USING btree (lecturer_id);


--
-- Name: ix_chat_threads_student; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_chat_threads_student ON public.chat_threads USING btree (student_id);


--
-- Name: ix_departments_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_departments_id ON public.departments USING btree (id);


--
-- Name: ix_faculties_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_faculties_id ON public.faculties USING btree (id);


--
-- Name: ix_grades_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_grades_id ON public.grades USING btree (id);


--
-- Name: ix_notification_reads_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_notification_reads_id ON public.notification_reads USING btree (id);


--
-- Name: ix_notifications_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_notifications_id ON public.notifications USING btree (id);


--
-- Name: ix_project_students_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_project_students_id ON public.project_students USING btree (id);


--
-- Name: ix_project_work_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_project_work_id ON public.project_work USING btree (id);


--
-- Name: ix_projects_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_projects_id ON public.projects USING btree (id);


--
-- Name: ix_student_groups_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_student_groups_id ON public.student_groups USING btree (id);


--
-- Name: ix_subjects_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_subjects_id ON public.subjects USING btree (id);


--
-- Name: ix_submissions_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_submissions_id ON public.submissions USING btree (id);


--
-- Name: ix_users_email; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX ix_users_email ON public.users USING btree (email);


--
-- Name: ix_users_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_users_id ON public.users USING btree (id);


--
-- Name: ix_users_role; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_users_role ON public.users USING btree (role);


--
-- Name: ix_work_kind_schedules_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_work_kind_schedules_id ON public.work_kind_schedules USING btree (id);


--
-- Name: uq_grade_sub_kind_milestone; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX uq_grade_sub_kind_milestone ON public.grades USING btree (submission_id, lecturer_id, grade_kind, milestone_number);


--
-- Name: chat_messages chat_messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.users(id);


--
-- Name: chat_messages chat_messages_thread_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_thread_id_fkey FOREIGN KEY (thread_id) REFERENCES public.chat_threads(id) ON DELETE CASCADE;


--
-- Name: chat_threads chat_threads_lecturer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_threads
    ADD CONSTRAINT chat_threads_lecturer_id_fkey FOREIGN KEY (lecturer_id) REFERENCES public.users(id);


--
-- Name: chat_threads chat_threads_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_threads
    ADD CONSTRAINT chat_threads_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id);


--
-- Name: chat_threads chat_threads_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chat_threads
    ADD CONSTRAINT chat_threads_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id);


--
-- Name: departments departments_faculty_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id);


--
-- Name: grades grades_lecturer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_lecturer_id_fkey FOREIGN KEY (lecturer_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: grades grades_submission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.grades
    ADD CONSTRAINT grades_submission_id_fkey FOREIGN KEY (submission_id) REFERENCES public.submissions(id) ON DELETE CASCADE;


--
-- Name: notification_reads notification_reads_notification_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notification_reads
    ADD CONSTRAINT notification_reads_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES public.notifications(id);


--
-- Name: notification_reads notification_reads_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notification_reads
    ADD CONSTRAINT notification_reads_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: notifications notifications_created_by_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_created_by_id_fkey FOREIGN KEY (created_by_id) REFERENCES public.users(id);


--
-- Name: project_students project_students_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.project_students
    ADD CONSTRAINT project_students_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: project_students project_students_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.project_students
    ADD CONSTRAINT project_students_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id);


--
-- Name: project_work project_work_grader_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.project_work
    ADD CONSTRAINT project_work_grader_id_fkey FOREIGN KEY (grader_id) REFERENCES public.users(id);


--
-- Name: project_work project_work_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.project_work
    ADD CONSTRAINT project_work_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: project_work project_work_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.project_work
    ADD CONSTRAINT project_work_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id);


--
-- Name: projects projects_lecturer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_lecturer_id_fkey FOREIGN KEY (lecturer_id) REFERENCES public.users(id);


--
-- Name: projects projects_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.projects
    ADD CONSTRAINT projects_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id);


--
-- Name: student_groups student_groups_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.student_groups
    ADD CONSTRAINT student_groups_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: subjects subjects_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: subjects subjects_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.student_groups(id);


--
-- Name: subjects subjects_lecturer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_lecturer_id_fkey FOREIGN KEY (lecturer_id) REFERENCES public.users(id);


--
-- Name: submissions submissions_project_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.submissions
    ADD CONSTRAINT submissions_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id);


--
-- Name: submissions submissions_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.submissions
    ADD CONSTRAINT submissions_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: submissions submissions_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.submissions
    ADD CONSTRAINT submissions_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id);


--
-- Name: users users_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.departments(id);


--
-- Name: users users_faculty_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_faculty_id_fkey FOREIGN KEY (faculty_id) REFERENCES public.faculties(id);


--
-- Name: users users_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.student_groups(id);


--
-- PostgreSQL database dump complete
--

\unrestrict OWFzlfmkngenefzbzS2Rif0vjUPPgQAggD6Gy0vvtk9narBEVKdIC2O5y7W93my

