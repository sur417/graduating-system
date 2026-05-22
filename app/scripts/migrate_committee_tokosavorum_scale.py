"""
One-time migration for legacy committee tokosavorum grades (old 0-10 scale) to new milestone ranges.

New ranges:
- M1: 0..40
- M2: 40..70
- M3: 70..100

Usage (from project root):
  python -m app.scripts.migrate_committee_tokosavorum_scale --dry-run
  python -m app.scripts.migrate_committee_tokosavorum_scale --apply
"""

from __future__ import annotations

import argparse

from app.database import SessionLocal
from app.models import Grade
from app.core.work_completion_score import scale_committee_tokos_raw_to_hundred


def main() -> int:
    parser = argparse.ArgumentParser(description="Migrate legacy committee_tokosavorum 0-10 scores to 0-100 bands")
    parser.add_argument("--apply", action="store_true", help="Persist updates to DB")
    parser.add_argument("--dry-run", action="store_true", help="Show what would change (default mode)")
    args = parser.parse_args()

    apply_mode = bool(args.apply)
    if not args.apply and not args.dry_run:
        # Safe default.
        apply_mode = False

    db = SessionLocal()
    try:
        rows = (
            db.query(Grade)
            .filter(Grade.grade_kind == "committee_tokosavorum", Grade.milestone_number >= 1, Grade.milestone_number <= 3)
            .order_by(Grade.id.asc())
            .all()
        )
        changed = 0
        skipped = 0
        for g in rows:
            current = int(g.score)
            m = int(g.milestone_number)
            # Legacy values were stored as 0..10.
            if current < 0 or current > 10:
                skipped += 1
                continue
            new_score = scale_committee_tokos_raw_to_hundred(m, current)
            if new_score == current:
                skipped += 1
                continue
            changed += 1
            print(f"grade_id={g.id} milestone={m} score {current} -> {new_score}")
            if apply_mode:
                g.score = new_score
                db.add(g)

        if apply_mode:
            db.commit()
            print(f"Applied. Updated rows: {changed}. Skipped rows: {skipped}.")
        else:
            print(f"Dry run. Rows to update: {changed}. Skipped rows: {skipped}.")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
