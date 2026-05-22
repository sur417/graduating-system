# Database Restore Instructions

This folder contains a backup of the PostgreSQL database `graduating_db`
used by the application. Restore it on any machine that has PostgreSQL installed.

Files:
- `graduating_db.dump` — custom-format archive (use with `pg_restore`)
- `graduating_db.sql`  — plain SQL script (use with `psql`)

## Prerequisites

1. Install PostgreSQL (16.x recommended, same major version as the dump).
2. Make sure `psql` / `pg_restore` are on your PATH, or use full paths to them.
3. Know your local `postgres` user password.

## Step 1 — Create the database

```powershell
$env:PGPASSWORD = "<your_postgres_password>"
createdb -U postgres -h localhost graduating_db
```

If `createdb` is not on PATH, use:
```powershell
& "C:\Program Files\PostgreSQL\16\bin\createdb.exe" -U postgres -h localhost graduating_db
```

## Step 2A — Restore from the custom-format dump (recommended)

```powershell
$env:PGPASSWORD = "<your_postgres_password>"
pg_restore -U postgres -h localhost -d graduating_db --clean --if-exists graduating_db.dump
```

Or with full path:
```powershell
& "C:\Program Files\PostgreSQL\16\bin\pg_restore.exe" -U postgres -h localhost -d graduating_db --clean --if-exists graduating_db.dump
```

## Step 2B — Restore from plain SQL (alternative)

```powershell
$env:PGPASSWORD = "<your_postgres_password>"
psql -U postgres -h localhost -d graduating_db -f graduating_db.sql
```

## Step 3 — Update the application's `.env`

Open the project's root `.env` file and make sure `DATABASE_URL` points to your
local PostgreSQL with the correct credentials, e.g.:

```
DATABASE_URL=postgresql://postgres:<your_postgres_password>@localhost:5432/graduating_db
```

That's it. The backend should now start and read data from the restored database.
