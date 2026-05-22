from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base

from app.core.config import DATABASE_URL

engine = create_engine(DATABASE_URL, echo=False)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def ensure_submissions_subject_id():
    """Add subject_id column to submissions if missing (one-time migration for existing DBs)."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'submissions' AND column_name = 'subject_id'"
                )
            )
            if r.fetchone() is None:
                conn.execute(text("ALTER TABLE submissions ADD COLUMN subject_id INTEGER REFERENCES subjects(id)"))
        elif engine.dialect.name == "sqlite":
            # SQLite: check via pragma table_info
            r = conn.execute(text("PRAGMA table_info(submissions)"))
            cols = [row[1] for row in r.fetchall()]
            if "subject_id" not in cols:
                conn.execute(text("ALTER TABLE submissions ADD COLUMN subject_id INTEGER REFERENCES subjects(id)"))


def ensure_faculty_department_columns():
    """Add department_id to subjects, faculty_id and department_id to users if missing."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'subjects' AND column_name = 'department_id'"
                )
            )
            if r.fetchone() is None:
                conn.execute(text("ALTER TABLE subjects ADD COLUMN department_id INTEGER REFERENCES departments(id)"))
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'faculty_id'"
                )
            )
            if r.fetchone() is None:
                conn.execute(text("ALTER TABLE users ADD COLUMN faculty_id INTEGER REFERENCES faculties(id)"))
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'department_id'"
                )
            )
            if r.fetchone() is None:
                conn.execute(text("ALTER TABLE users ADD COLUMN department_id INTEGER REFERENCES departments(id)"))
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(subjects)"))
            cols = [row[1] for row in r.fetchall()]
            if "department_id" not in cols:
                conn.execute(text("ALTER TABLE subjects ADD COLUMN department_id INTEGER REFERENCES departments(id)"))
            r = conn.execute(text("PRAGMA table_info(users)"))
            cols = [row[1] for row in r.fetchall()]
            if "faculty_id" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN faculty_id INTEGER REFERENCES faculties(id)"))
            if "department_id" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN department_id INTEGER REFERENCES departments(id)"))


def ensure_user_registration_extras():
    """email_verified, phone, group_code on users for registration + email confirmation."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            for col, ddl in [
                (
                    "email_verified",
                    "ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT true",
                ),
                ("phone", "ALTER TABLE users ADD COLUMN phone VARCHAR(50)"),
                ("group_code", "ALTER TABLE users ADD COLUMN group_code VARCHAR(100)"),
            ]:
                r = conn.execute(
                    text(
                        "SELECT 1 FROM information_schema.columns "
                        "WHERE table_schema = 'public' AND table_name = 'users' AND column_name = :c"
                    ),
                    {"c": col},
                )
                if r.fetchone() is None:
                    conn.execute(text(ddl))
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(users)"))
            cols = [row[1] for row in r.fetchall()]
            if "email_verified" not in cols:
                conn.execute(
                    text("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1")
                )
            r = conn.execute(text("PRAGMA table_info(users)"))
            cols = [row[1] for row in r.fetchall()]
            if "phone" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN phone VARCHAR(50)"))
            r = conn.execute(text("PRAGMA table_info(users)"))
            cols = [row[1] for row in r.fetchall()]
            if "group_code" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN group_code VARCHAR(100)"))


def ensure_student_groups_and_user_group_id():
    """student_groups table (create_all) and users.group_id FK for catalog groups."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'group_id'"
                )
            )
            if r.fetchone() is None:
                conn.execute(
                    text("ALTER TABLE users ADD COLUMN group_id INTEGER REFERENCES student_groups(id)")
                )
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(users)"))
            cols = [row[1] for row in r.fetchall()]
            if "group_id" not in cols:
                conn.execute(text("ALTER TABLE users ADD COLUMN group_id INTEGER REFERENCES student_groups(id)"))


def ensure_grade_edited_at():
    """Add grades.edited_at (TIMESTAMP) if missing — tracks the one-time edit watermark."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'grades' AND column_name = 'edited_at'"
                )
            )
            if r.fetchone() is None:
                conn.execute(text("ALTER TABLE grades ADD COLUMN edited_at TIMESTAMP"))
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(grades)"))
            cols = [row[1] for row in r.fetchall()]
            if "edited_at" not in cols:
                conn.execute(text("ALTER TABLE grades ADD COLUMN edited_at TIMESTAMP"))


def ensure_subject_group_id():
    """Add subjects.group_id (FK student_groups) if missing — optional per-subject group tie."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'subjects' AND column_name = 'group_id'"
                )
            )
            if r.fetchone() is None:
                conn.execute(
                    text("ALTER TABLE subjects ADD COLUMN group_id INTEGER REFERENCES student_groups(id)")
                )
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(subjects)"))
            cols = [row[1] for row in r.fetchall()]
            if "group_id" not in cols:
                conn.execute(
                    text("ALTER TABLE subjects ADD COLUMN group_id INTEGER REFERENCES student_groups(id)")
                )


def ensure_grades_multi_per_submission():
    """
    Allow multiple grades per submission (two reviews + defense).
    Adds grade_kind; replaces unique(submission_id) with unique(submission_id, lecturer_id).
    """
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            conn.execute(
                text(
                    "ALTER TABLE grades ADD COLUMN IF NOT EXISTS grade_kind VARCHAR(20) NOT NULL DEFAULT 'review'"
                )
            )
            for conname in ("grades_submission_id_key", "grades_submission_id_unique"):
                conn.execute(
                    text(
                        "ALTER TABLE grades DROP CONSTRAINT IF EXISTS " + conname
                    )
                )
            r_m = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'grades' AND column_name = 'milestone_number'"
                )
            )
            if r_m.fetchone() is None:
                conn.execute(
                    text(
                        "CREATE UNIQUE INDEX IF NOT EXISTS uq_grade_submission_grader "
                        "ON grades (submission_id, lecturer_id)"
                    )
                )
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(grades)"))
            cols = [row[1] for row in r.fetchall()]
            if "grade_kind" not in cols:
                conn.execute(
                    text(
                        "ALTER TABLE grades ADD COLUMN grade_kind VARCHAR(20) NOT NULL DEFAULT 'review'"
                    )
                )
            r2 = conn.execute(text("PRAGMA table_info(grades)"))
            cols2 = [row[1] for row in r2.fetchall()]
            if "milestone_number" not in cols2:
                try:
                    conn.execute(
                        text(
                            "CREATE UNIQUE INDEX IF NOT EXISTS uq_grade_submission_grader "
                            "ON grades (submission_id, lecturer_id)"
                        )
                    )
                except Exception:
                    pass


def ensure_submission_defense_reminder_column():
    """defense_reminder_sent_at on submissions — one-time defense-pending reminder tracking."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'submissions' "
                    "AND column_name = 'defense_reminder_sent_at'"
                )
            )
            if r.fetchone() is None:
                conn.execute(text("ALTER TABLE submissions ADD COLUMN defense_reminder_sent_at TIMESTAMP"))
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(submissions)"))
            cols = [row[1] for row in r.fetchall()]
            if "defense_reminder_sent_at" not in cols:
                conn.execute(text("ALTER TABLE submissions ADD COLUMN defense_reminder_sent_at TIMESTAMP"))


def ensure_grade_milestone_and_tokosavorum_columns():
    """
    Grades: milestone_number (0 = review/defense); unique (submission_id, lecturer_id, grade_kind, milestone_number).
    Submissions: tokosavorum_highest_passed, tokosavorum_last_failed_milestone for committee milestone flow.
    """
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            conn.execute(
                text(
                    "ALTER TABLE grades ADD COLUMN IF NOT EXISTS milestone_number INTEGER NOT NULL DEFAULT 0"
                )
            )
            try:
                conn.execute(text("ALTER TABLE grades ALTER COLUMN grade_kind TYPE VARCHAR(40)"))
            except Exception:
                pass
            conn.execute(text("DROP INDEX IF EXISTS uq_grade_submission_grader"))
            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_grade_sub_kind_milestone "
                    "ON grades (submission_id, lecturer_id, grade_kind, milestone_number)"
                )
            )
            conn.execute(
                text(
                    "ALTER TABLE submissions ADD COLUMN IF NOT EXISTS tokosavorum_highest_passed INTEGER NOT NULL DEFAULT 0"
                )
            )
            conn.execute(
                text(
                    "ALTER TABLE submissions ADD COLUMN IF NOT EXISTS tokosavorum_last_failed_milestone INTEGER"
                )
            )
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(grades)"))
            cols = [row[1] for row in r.fetchall()]
            if "milestone_number" not in cols:
                conn.execute(
                    text("ALTER TABLE grades ADD COLUMN milestone_number INTEGER NOT NULL DEFAULT 0")
                )
            conn.execute(text("DROP INDEX IF EXISTS uq_grade_submission_grader"))
            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_grade_sub_kind_milestone "
                    "ON grades (submission_id, lecturer_id, grade_kind, milestone_number)"
                )
            )
            r = conn.execute(text("PRAGMA table_info(submissions)"))
            cols = [row[1] for row in r.fetchall()]
            if "tokosavorum_highest_passed" not in cols:
                conn.execute(
                    text(
                        "ALTER TABLE submissions ADD COLUMN tokosavorum_highest_passed INTEGER NOT NULL DEFAULT 0"
                    )
                )
            if "tokosavorum_last_failed_milestone" not in cols:
                conn.execute(
                    text("ALTER TABLE submissions ADD COLUMN tokosavorum_last_failed_milestone INTEGER")
                )


def ensure_work_kind_schedules_and_subject_work_kind():
    """
    work_kind_schedules: admin-visible calendar per work kind (graduation vs course).
    subjects.work_kind: which schedule applies to submissions for that subject.
    """
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            conn.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS work_kind_schedules (
                        id SERIAL PRIMARY KEY,
                        work_kind VARCHAR(20) NOT NULL UNIQUE,
                        first_tokosavorum_at TIMESTAMP,
                        second_tokosavorum_at TIMESTAMP,
                        third_tokosavorum_at TIMESTAMP,
                        defense_deadline_at TIMESTAMP
                    )
                    """
                )
            )
            conn.execute(
                text(
                    "INSERT INTO work_kind_schedules (work_kind) VALUES ('graduation') "
                    "ON CONFLICT (work_kind) DO NOTHING"
                )
            )
            conn.execute(
                text(
                    "INSERT INTO work_kind_schedules (work_kind) VALUES ('course') "
                    "ON CONFLICT (work_kind) DO NOTHING"
                )
            )
            for col in ("second_tokosavorum_at", "third_tokosavorum_at"):
                r_col = conn.execute(
                    text(
                        "SELECT 1 FROM information_schema.columns "
                        "WHERE table_schema = 'public' AND table_name = 'work_kind_schedules' AND column_name = :c"
                    ),
                    {"c": col},
                )
                if r_col.fetchone() is None:
                    conn.execute(text(f"ALTER TABLE work_kind_schedules ADD COLUMN {col} TIMESTAMP"))
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'subjects' AND column_name = 'work_kind'"
                )
            )
            if r.fetchone() is None:
                conn.execute(
                    text(
                        "ALTER TABLE subjects ADD COLUMN work_kind VARCHAR(20) NOT NULL DEFAULT 'graduation'"
                    )
                )
        elif engine.dialect.name == "sqlite":
            conn.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS work_kind_schedules (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        work_kind VARCHAR(20) NOT NULL UNIQUE,
                        first_tokosavorum_at TIMESTAMP,
                        second_tokosavorum_at TIMESTAMP,
                        third_tokosavorum_at TIMESTAMP,
                        defense_deadline_at TIMESTAMP
                    )
                    """
                )
            )
            conn.execute(
                text("INSERT OR IGNORE INTO work_kind_schedules (work_kind) VALUES ('graduation')")
            )
            conn.execute(text("INSERT OR IGNORE INTO work_kind_schedules (work_kind) VALUES ('course')"))
            r_wk = conn.execute(text("PRAGMA table_info(work_kind_schedules)"))
            wk_cols = [row[1] for row in r_wk.fetchall()]
            if "second_tokosavorum_at" not in wk_cols:
                conn.execute(text("ALTER TABLE work_kind_schedules ADD COLUMN second_tokosavorum_at TIMESTAMP"))
            r_wk = conn.execute(text("PRAGMA table_info(work_kind_schedules)"))
            wk_cols = [row[1] for row in r_wk.fetchall()]
            if "third_tokosavorum_at" not in wk_cols:
                conn.execute(text("ALTER TABLE work_kind_schedules ADD COLUMN third_tokosavorum_at TIMESTAMP"))
            r = conn.execute(text("PRAGMA table_info(subjects)"))
            cols = [row[1] for row in r.fetchall()]
            if "work_kind" not in cols:
                conn.execute(
                    text(
                        "ALTER TABLE subjects ADD COLUMN work_kind VARCHAR(20) NOT NULL DEFAULT 'graduation'"
                    )
                )


def ensure_committee_is_chair_column():
    """Single committee head may edit tokosavorum/defense calendar (see User.committee_is_chair)."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            r = conn.execute(
                text(
                    "SELECT 1 FROM information_schema.columns "
                    "WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'committee_is_chair'"
                )
            )
            if r.fetchone() is None:
                conn.execute(
                    text(
                        "ALTER TABLE users ADD COLUMN committee_is_chair BOOLEAN NOT NULL DEFAULT false"
                    )
                )
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(users)"))
            cols = [row[1] for row in r.fetchall()]
            if "committee_is_chair" not in cols:
                conn.execute(
                    text("ALTER TABLE users ADD COLUMN committee_is_chair INTEGER NOT NULL DEFAULT 0")
                )


def ensure_user_submit_reminder_deadline_columns():
    """Track which global defense_deadline_at we already emailed about (per work kind); see jobs/pre_deadline_submit_reminder."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            for col, ddl in [
                (
                    "grad_submit_reminder_for_deadline_at",
                    "ALTER TABLE users ADD COLUMN grad_submit_reminder_for_deadline_at TIMESTAMP",
                ),
                (
                    "course_submit_reminder_for_deadline_at",
                    "ALTER TABLE users ADD COLUMN course_submit_reminder_for_deadline_at TIMESTAMP",
                ),
            ]:
                r = conn.execute(
                    text(
                        "SELECT 1 FROM information_schema.columns "
                        "WHERE table_schema = 'public' AND table_name = 'users' AND column_name = :c"
                    ),
                    {"c": col},
                )
                if r.fetchone() is None:
                    conn.execute(text(ddl))
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("PRAGMA table_info(users)"))
            cols = [row[1] for row in r.fetchall()]
            if "grad_submit_reminder_for_deadline_at" not in cols:
                conn.execute(
                    text("ALTER TABLE users ADD COLUMN grad_submit_reminder_for_deadline_at TIMESTAMP")
                )
            r = conn.execute(text("PRAGMA table_info(users)"))
            cols = [row[1] for row in r.fetchall()]
            if "course_submit_reminder_for_deadline_at" not in cols:
                conn.execute(
                    text("ALTER TABLE users ADD COLUMN course_submit_reminder_for_deadline_at TIMESTAMP")
                )


def ensure_chat_tables():
    """chat_threads / chat_messages for student–lecturer messaging (additive migration)."""
    with engine.begin() as conn:
        if engine.dialect.name == "postgresql":
            conn.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS chat_threads (
                        id SERIAL PRIMARY KEY,
                        student_id INTEGER NOT NULL REFERENCES users(id),
                        lecturer_id INTEGER NOT NULL REFERENCES users(id),
                        subject_id INTEGER NOT NULL REFERENCES subjects(id),
                        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                    )
                    """
                )
            )
            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_thread_participants_subject "
                    "ON chat_threads (student_id, lecturer_id, subject_id)"
                )
            )
            conn.execute(
                text(
                    """
                    CREATE TABLE IF NOT EXISTS chat_messages (
                        id SERIAL PRIMARY KEY,
                        thread_id INTEGER NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
                        sender_id INTEGER NOT NULL REFERENCES users(id),
                        body TEXT NOT NULL,
                        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                    )
                    """
                )
            )
        elif engine.dialect.name == "sqlite":
            r = conn.execute(text("SELECT name FROM sqlite_master WHERE type='table' AND name='chat_threads'"))
            if r.fetchone() is None:
                conn.execute(
                    text(
                        """
                        CREATE TABLE chat_threads (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            student_id INTEGER NOT NULL REFERENCES users(id),
                            lecturer_id INTEGER NOT NULL REFERENCES users(id),
                            subject_id INTEGER NOT NULL REFERENCES subjects(id),
                            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                        )
                        """
                    )
                )
                conn.execute(
                    text(
                        "CREATE UNIQUE INDEX uq_chat_thread_participants_subject "
                        "ON chat_threads (student_id, lecturer_id, subject_id)"
                    )
                )
            r2 = conn.execute(text("SELECT name FROM sqlite_master WHERE type='table' AND name='chat_messages'"))
            if r2.fetchone() is None:
                conn.execute(
                    text(
                        """
                        CREATE TABLE chat_messages (
                            id INTEGER PRIMARY KEY AUTOINCREMENT,
                            thread_id INTEGER NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
                            sender_id INTEGER NOT NULL REFERENCES users(id),
                            body TEXT NOT NULL,
                            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                        )
                        """
                    )
                )
