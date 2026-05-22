"""
Գնահատման արդյունքների հավաքում և JSON-ի կառուցվածք (մեկ ներկայացման / submission համար)։

**Տերմիններ**
- *Տոկոսավորում (review)* — դասախոսի գնահատական, ``grade_kind == "review"``։ Նույն աշխատանքի վրա
  թույլատրվում է մինչև **երկու** տարբեր դասախոսի գնահատական (սահմանափակումը `lecturer` router-ում է)։
- *Պաշտպանություն (defense)* — հանձնաժողովի գնահատական, ``grade_kind == "defense"``։ Կարող է լինել
  մի քանի (տարբեր հանձնաժողովի անդամներ)։

**Արդյունքի տրամաբանություն**
- *Միջինացված գնահատական (review)* — բոլոր ``review`` գնահատականների թվաբանական միջին, կլորացված **մեկ տասնորդականով**
  (`average_review_score`)։
- *Տոկոսավորման մաս* (`scaled_tokosavorum_part`) — հանձնաժողովի ``committee_tokosavorum`` փուլերի միջինների
  թվաբանական միջինը՝ սանդղակված ըստ ``work_kind``-ի (graduation→0..30, course→0..20)։
- *Պաշտպանության մաս* (`defense_part_score`) — բոլոր defense գնահատականների միջինը, որտեղ յուրաքանչյուր գնահատականը
  սահմանափակվում է ըստ ``work_kind``-ի (graduation→0..70, course→0..80)։
- *Վերջնական գնահատական* (`final_score_for_submission`) — ``round(tokosavorum_part + defense_part)``։
  Ավարտականի առավելագույնը 100 (30+70), կուրսայինի առավելագույնը 100 (20+80)։

**API-ի արտածման կառուցվածք (staff_submission_list_row)**
Վերադարձվող ``dict``-ը նախատեսված է աղյուսակային UI-ի և հին դաշտերի համատեղելիության համար.

- ``reviews`` — ``list[dict]``, յուրաքանչյուրը `serialize_grade_row`-ի ձևաչափով։
- ``defenses`` — նույնը պաշտպանության գնահատականների համար։
- ``review_count`` — ``len(reviews)``։
- ``average_review`` — ``float | None`` (միջին, կամ ``None`` եթե review չկա)։
- ``final_score`` — ``int | None`` (վերջնական գնահատական)։
- ``my_review_score`` / ``my_defense_score`` — դիտորդ-գնահատողի արդեն գրանցած միավորները, կամ ``None``։
- ``can_add_review`` — ``True`` եթե դիտորդը կարող է ավելացնել review (մինչև 2 review, իսկ ինքը դեռ չի գնահատել)։
- ``can_add_defense`` — ``True`` եթե հանձնաժողովի անդամը կարող է ավելացնել իր պաշտպանության գնահատականը։
- Հին համատեղելի դաշտեր՝ ``score`` (= ``final_score``), ``comment``, ``graded_by`` (կարճ ագրագիր)։

**serialize_grade_row** — մեկ գնահատականի տող JSON.
``{"score": int, "comment": str, "graded_by": str | None, "kind": "review" | "defense"}``

**grading_timeline_events** — ուսանողի UI-ի ժամանակագրություն (նկարի / քայլերի տեսք).
Գնահատականները դասավորվում են ``graded_at`` / ``id`` կարգով․ յուրաքանչյուր քայլից հետո հաշվարկվում են
``average_review`` և ``final_score`` այն պահին (այսինքն երկրորդ տոկոսավորման գրանցումից հետո արդեն երևում է
թարմացված միջինը)։
"""

from __future__ import annotations

import os
from datetime import datetime
from typing import Any, Sequence

from app.core.config import (
    FINAL_DEFENSE_MAX_COURSE,
    FINAL_DEFENSE_MAX_GRADUATION,
    FINAL_TOKOSAVORUM_PART_MAX_COURSE,
    FINAL_TOKOSAVORUM_PART_MAX_GRADUATION,
    TOKOSAVORUM_MAX_COMMITTEE_GRADES,
)
from app.core.work_completion_score import (
    max_milestone_mean_for_work_kind,
    milestones_for_work_kind,
)


def submission_work_kind(sub: Any) -> str:
    """Resolve the submission's work_kind ('graduation' or 'course'); default is 'graduation'."""
    subj = getattr(sub, "subject", None)
    wk = getattr(subj, "work_kind", None) if subj is not None else None
    return wk if wk in ("graduation", "course") else "graduation"


def final_score_max_for_work_kind(work_kind: str) -> dict[str, int]:
    """Return {'tokosavorum_part': X, 'defense_part': Y, 'final': X+Y} for the given work_kind."""
    if work_kind == "course":
        return {
            "tokosavorum_part": int(FINAL_TOKOSAVORUM_PART_MAX_COURSE),
            "defense_part": int(FINAL_DEFENSE_MAX_COURSE),
            "final": int(FINAL_TOKOSAVORUM_PART_MAX_COURSE) + int(FINAL_DEFENSE_MAX_COURSE),
        }
    return {
        "tokosavorum_part": int(FINAL_TOKOSAVORUM_PART_MAX_GRADUATION),
        "defense_part": int(FINAL_DEFENSE_MAX_GRADUATION),
        "final": int(FINAL_TOKOSAVORUM_PART_MAX_GRADUATION) + int(FINAL_DEFENSE_MAX_GRADUATION),
    }


def defense_score_max_for_work_kind(work_kind: str) -> int:
    """Per-grader cap for a defense score, by work_kind (also the max of the avg defense)."""
    return int(FINAL_DEFENSE_MAX_COURSE if work_kind == "course" else FINAL_DEFENSE_MAX_GRADUATION)


def grade_kind(g: Any) -> str:
    """Return ``review``, ``defense``, or ``committee_tokosavorum`` (unknown → ``review``)."""
    k = getattr(g, "grade_kind", None) or "review"
    if k in ("review", "defense", "committee_tokosavorum"):
        return k
    return "review"


def partition_grades(grades: Sequence[Any]) -> tuple[list[Any], list[Any]]:
    """
    Split ORM ``Grade`` rows into (reviews, defenses), each sorted by time then id.

    ``committee_tokosavorum`` rows are excluded (see :func:`committee_tokosavorum_by_milestone`).
    """
    reviews: list[Any] = []
    defenses: list[Any] = []
    for g in grades or []:
        k = grade_kind(g)
        if k == "defense":
            defenses.append(g)
        elif k == "review":
            reviews.append(g)

    def sort_key(x: Any) -> tuple:
        ts = getattr(x, "created_at", None)
        tid = getattr(x, "id", 0)
        return (ts or 0, tid)

    reviews.sort(key=sort_key)
    defenses.sort(key=sort_key)
    return reviews, defenses


def average_review_score(reviews: Sequence[Any]) -> float | None:
    """Arithmetic mean of review scores, rounded to **one** decimal; ``None`` if no reviews."""
    if not reviews:
        return None
    return round(sum(int(g.score) for g in reviews) / len(reviews), 1)


def average_defense_score(defenses: Sequence[Any]) -> float | None:
    """Arithmetic mean of defense scores, rounded to **one** decimal; ``None`` if no defenses."""
    if not defenses:
        return None
    return round(sum(int(g.score) for g in defenses) / len(defenses), 1)


def committee_milestone_averages_for_work_kind(
    grades: Sequence[Any], work_kind: str
) -> tuple[list[float], list[int]]:
    """
    Return ``(averages, present_milestones)`` where ``averages[i]`` corresponds to
    ``present_milestones[i]`` (a milestone in scope for ``work_kind`` that has at least one grade).
    Milestones with no grades are omitted, so partial progress maps to a partial average.
    """
    scope = milestones_for_work_kind(work_kind)
    by_m: dict[int, list[int]] = {}
    for g in grades or []:
        if grade_kind(g) != "committee_tokosavorum":
            continue
        m = int(getattr(g, "milestone_number", 0) or 0)
        if m in scope:
            by_m.setdefault(m, []).append(int(g.score))
    avgs: list[float] = []
    present: list[int] = []
    for m in scope:
        if m in by_m and by_m[m]:
            avgs.append(sum(by_m[m]) / len(by_m[m]))
            present.append(m)
    return avgs, present


def scaled_tokosavorum_part(grades: Sequence[Any], work_kind: str) -> float | None:
    """
    Tokosavorum contribution to the final score (rounded to one decimal):
    mean of committee milestone averages, linearly rescaled so a perfect run reaches
    the work_kind's part max (30 for graduation, 20 for course). ``None`` if no milestones graded.
    """
    avgs, _present = committee_milestone_averages_for_work_kind(grades, work_kind)
    if not avgs:
        return None
    mean = sum(avgs) / len(avgs)
    max_mean = max_milestone_mean_for_work_kind(work_kind)
    if max_mean <= 0:
        return 0.0
    part_max = final_score_max_for_work_kind(work_kind)["tokosavorum_part"]
    return round(mean / max_mean * part_max, 1)


def defense_part_score(defenses: Sequence[Any], work_kind: str) -> float | None:
    """
    Defense contribution: arithmetic mean of defense scores (already capped per grader at the
    work_kind's defense max). Returns one-decimal float or ``None``.
    """
    if not defenses:
        return None
    cap = defense_score_max_for_work_kind(work_kind)
    bounded = [min(int(g.score), cap) for g in defenses]
    return round(sum(bounded) / len(bounded), 1)


def final_score_for_submission(
    reviews: Sequence[Any],
    defenses: Sequence[Any],
    *,
    work_kind: str = "graduation",
    grades: Sequence[Any] | None = None,
) -> int | None:
    """
    Final displayed score for one submission, using work-kind-aware breakdown:
    ``round(tokosavorum_part + defense_part)`` (each from its own scale).

    ``reviews`` is accepted for legacy callers (lecturer reviews) but is no longer part of the
    final formula. Pass ``grades`` (all grade rows) to source committee tokosavorum milestones.
    """
    if grades is None:
        grades = list(reviews) + list(defenses)
    tokos_part = scaled_tokosavorum_part(grades, work_kind)
    defense_part = defense_part_score(defenses, work_kind)
    if tokos_part is None and defense_part is None:
        return None
    total = (tokos_part or 0.0) + (defense_part or 0.0)
    return int(round(total))


def grader_name(g: Any) -> str | None:
    """Display name of the grader (``Grade.lecturer``), or ``None``."""
    lec = getattr(g, "lecturer", None)
    return getattr(lec, "name", None) if lec else None


def grading_timeline_events(
    grades: Sequence[Any], *, work_kind: str = "graduation"
) -> list[dict[str, Any]]:
    """
    Chronological list: after each recorded grade (in time order), expose running averages.

    Each item::

        {
            "graded_at": str | None,   # ISO-8601 from ``Grade.created_at`` (naive UTC)
            "step_kind": "review" | "defense" | "committee_tokosavorum",
            "score": int,
            "milestone_number": int,
            "graded_by": str | None,
            "comment": str,
            "review_scores_so_far": list[int],
            "average_review": float | None,
            "tokosavorum_part": float | None,   # scaled committee tokos contribution
            "defense_part": float | None,       # avg defense (capped per grader)
            "final_score": int | None,          # tokosavorum_part + defense_part
        }
    """
    arr = sorted(
        [g for g in (grades or []) if grade_kind(g) in ("review", "defense", "committee_tokosavorum")],
        key=lambda g: (getattr(g, "created_at", None) or datetime.min, int(getattr(g, "id", 0) or 0)),
    )
    reviews: list[Any] = []
    defenses: list[Any] = []
    tokos_so_far: list[Any] = []
    out: list[dict[str, Any]] = []
    for g in arr:
        kind = grade_kind(g)
        if kind == "defense":
            defenses.append(g)
        elif kind == "review":
            reviews.append(g)
        elif kind == "committee_tokosavorum":
            tokos_so_far.append(g)
        ts = getattr(g, "created_at", None)
        edited = getattr(g, "edited_at", None)
        running = list(tokos_so_far) + list(defenses)
        tokos_part = scaled_tokosavorum_part(running, work_kind)
        defense_part = defense_part_score(defenses, work_kind)
        final_now = final_score_for_submission(
            reviews, defenses, work_kind=work_kind, grades=running
        )
        out.append(
            {
                "graded_at": ts.isoformat() if ts is not None else None,
                "step_kind": kind,
                "score": int(g.score),
                "milestone_number": int(getattr(g, "milestone_number", 0) or 0),
                "graded_by": grader_name(g),
                "comment": ((g.comment or "").strip() if getattr(g, "comment", None) is not None else ""),
                "review_scores_so_far": [int(x.score) for x in reviews],
                "average_review": average_review_score(reviews),
                "tokosavorum_part": tokos_part,
                "defense_part": defense_part,
                "final_score": final_now,
                "edited_at": edited.isoformat() if edited is not None else None,
            }
        )
    return out


def serialize_grade_row(g: Any) -> dict[str, Any]:
    """
    One grade as a plain dict for JSON responses.

    Output shape::

        {"score": int, "comment": str, "graded_by": str | None, "kind": str,
         "milestone_number": int, "edited_at": str | None}
    """
    edited = getattr(g, "edited_at", None)
    return {
        "score": int(g.score),
        "comment": (g.comment or "") if getattr(g, "comment", None) is not None else "",
        "graded_by": grader_name(g),
        "kind": grade_kind(g),
        "milestone_number": int(getattr(g, "milestone_number", 0) or 0),
        "edited_at": edited.isoformat() if edited is not None else None,
    }


def committee_tokosavorum_by_milestone(grades: Sequence[Any]) -> list[dict[str, Any]]:
    """Group ``committee_tokosavorum`` grades by ``milestone_number`` with count and average (M1 0-40, M2 40-70, M3 70-100)."""
    by_m: dict[int, list[Any]] = {}
    for g in grades or []:
        if grade_kind(g) != "committee_tokosavorum":
            continue
        m = int(getattr(g, "milestone_number", 0) or 0)
        if m < 1:
            continue
        by_m.setdefault(m, []).append(g)

    def sort_key(x: Any) -> tuple:
        ts = getattr(x, "created_at", None)
        tid = getattr(x, "id", 0)
        return (ts or 0, tid)

    out: list[dict[str, Any]] = []
    for m in sorted(by_m):
        gs = sorted(by_m[m], key=sort_key)
        scores = [int(x.score) for x in gs]
        avg = round(sum(scores) / len(scores), 2) if scores else None
        out.append(
            {
                "milestone_number": m,
                "grades": [serialize_grade_row(x) for x in gs],
                "scores": scores,
                "count": len(scores),
                "average": avg,
            }
        )
    return out


def open_tokosavorum_milestone(sub: Any) -> int | None:
    """Next committee milestone for the submission (1..N) or ``None`` if all done or blocked."""
    wk = submission_work_kind(sub)
    max_m = max(milestones_for_work_kind(wk)) if milestones_for_work_kind(wk) else 0
    hp = int(getattr(sub, "tokosavorum_highest_passed", 0) or 0)
    lf = getattr(sub, "tokosavorum_last_failed_milestone", None)
    nxt = hp + 1
    if nxt > max_m:
        return None
    if lf is not None and nxt > lf:
        return None
    return nxt


def staff_submission_list_row(sub: Any, viewer_grader_id: int | None) -> dict[str, Any]:
    """
    Build one submission row for lecturer/committee list APIs.

    See module docstring for the full output schema and field meanings.
    ``viewer_grader_id`` is the current user's id (lecturer or committee); pass ``None`` to omit
    personal flags (``my_*``, ``can_add_*`` will reflect "no viewer").
    """
    grades = list(getattr(sub, "grades", None) or [])
    reviews, defenses = partition_grades(grades)
    tokos = committee_tokosavorum_by_milestone(grades)
    open_m = open_tokosavorum_milestone(sub)
    wk = submission_work_kind(sub)
    maxes = final_score_max_for_work_kind(wk)
    tokos_part = scaled_tokosavorum_part(grades, wk)
    defense_part = defense_part_score(defenses, wk)
    my_review = None
    if viewer_grader_id is not None:
        my_review = next((g for g in reviews if int(g.lecturer_id) == int(viewer_grader_id)), None)
    my_defense = None
    if viewer_grader_id is not None:
        my_defense = next((g for g in defenses if int(g.lecturer_id) == int(viewer_grader_id)), None)
    my_tokos = None
    if viewer_grader_id is not None and open_m is not None:
        my_tokos = next(
            (
                g
                for g in grades
                if grade_kind(g) == "committee_tokosavorum"
                and int(getattr(g, "milestone_number", 0) or 0) == int(open_m)
                and int(g.lecturer_id) == int(viewer_grader_id)
            ),
            None,
        )
    tokos_count_open = 0
    if open_m is not None:
        tokos_count_open = sum(
            1
            for g in grades
            if grade_kind(g) == "committee_tokosavorum" and int(getattr(g, "milestone_number", 0) or 0) == open_m
        )

    final = final_score_for_submission(reviews, defenses, work_kind=wk, grades=grades)
    graded_names = [grader_name(g) for g in reviews if grader_name(g)]
    return {
        "id": int(sub.id),
        "status": sub.status,
        "file_path": sub.file_path or "",
        "student_id": int(sub.student_id),
        "student_name": getattr(getattr(sub, "student", None), "name", None),
        "student_email": getattr(getattr(sub, "student", None), "email", None),
        "student_group_code": getattr(getattr(sub, "student", None), "group_code", None),
        "subject_id": getattr(sub, "subject_id", None),
        "subject_name": getattr(getattr(sub, "subject", None), "name", None),
        "work_kind": wk,
        "filename": os.path.basename(sub.file_path) if sub.file_path else None,
        "reviews": [serialize_grade_row(g) for g in reviews],
        "defenses": [serialize_grade_row(g) for g in defenses],
        "review_count": len(reviews),
        "average_review": average_review_score(reviews),
        "tokosavorum_part": tokos_part,
        "defense_part": defense_part,
        "tokosavorum_part_max": maxes["tokosavorum_part"],
        "defense_part_max": maxes["defense_part"],
        "final_score": final,
        "final_score_max": maxes["final"],
        "applicable_milestones": list(milestones_for_work_kind(wk)),
        "my_review_score": int(my_review.score) if my_review else None,
        "my_review_comment": (getattr(my_review, "comment", "") or "") if my_review else None,
        "my_review_edited_at": (
            my_review.edited_at.isoformat() if my_review and getattr(my_review, "edited_at", None) else None
        ),
        # Viewer may edit their own review exactly once: existing grade + not yet edited.
        "can_edit_my_review": (
            viewer_grader_id is not None
            and my_review is not None
            and getattr(my_review, "edited_at", None) is None
        ),
        "my_defense_score": int(my_defense.score) if my_defense else None,
        "my_defense_comment": (getattr(my_defense, "comment", "") or "") if my_defense else None,
        "my_defense_edited_at": (
            my_defense.edited_at.isoformat() if my_defense and getattr(my_defense, "edited_at", None) else None
        ),
        "can_edit_my_defense": (
            viewer_grader_id is not None
            and my_defense is not None
            and getattr(my_defense, "edited_at", None) is None
        ),
        "can_add_review": viewer_grader_id is not None and my_review is None and len(reviews) < 2,
        "can_add_defense": viewer_grader_id is not None and my_defense is None,
        "tokosavorum_by_milestone": tokos,
        "tokosavorum_highest_passed": int(getattr(sub, "tokosavorum_highest_passed", 0) or 0),
        "tokosavorum_last_failed_milestone": getattr(sub, "tokosavorum_last_failed_milestone", None),
        "open_tokosavorum_milestone": open_m,
        "my_committee_tokosavorum_score": int(my_tokos.score) if my_tokos else None,
        "my_committee_tokosavorum_comment": (
            (getattr(my_tokos, "comment", "") or "") if my_tokos else None
        ),
        "my_committee_tokosavorum_edited_at": (
            my_tokos.edited_at.isoformat() if my_tokos and getattr(my_tokos, "edited_at", None) else None
        ),
        # Editable iff: I already graded the currently open milestone and haven't edited yet.
        "can_edit_my_committee_tokosavorum": (
            viewer_grader_id is not None
            and open_m is not None
            and my_tokos is not None
            and getattr(my_tokos, "edited_at", None) is None
        ),
        "can_add_committee_tokosavorum": viewer_grader_id is not None
        and open_m is not None
        and my_tokos is None
        and tokos_count_open < TOKOSAVORUM_MAX_COMMITTEE_GRADES,
        # Backward-compatible flat fields (first review or final)
        "score": final,
        "comment": (reviews[-1].comment if reviews else "") or (defenses[-1].comment if defenses else ""),
        "graded_by": ", ".join(graded_names) if graded_names else (grader_name(defenses[-1]) if defenses else None),
    }
