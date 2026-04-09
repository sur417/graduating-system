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
