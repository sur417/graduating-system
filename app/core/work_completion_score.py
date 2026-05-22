"""
Map work completion (done vs total) to a percentage, then to a discrete score by level.

Tables follow handbook-style bands ``[min_inclusive, max_exclusive)`` except the
last band uses ``max_exclusive = +inf``.

Levels **I** and **II** — coursework / research (Table 4.10 style).
Level **III** — final / master’s thesis progression (Table 4.11 stage III style).
"""

from __future__ import annotations

from dataclasses import dataclass
from math import inf
from typing import Final, Literal, Sequence

Level = Literal["I", "II", "III"]


@dataclass(frozen=True, slots=True)
class ScoreBand:
    """One row: ``min_inclusive <= pct < max_exclusive``."""

    min_inclusive: float
    max_exclusive: float
    score: int


# Level I — completion % → score (matches provided handbook table image)
LEVEL_I_BANDS: Final[tuple[ScoreBand, ...]] = (
    ScoreBand(float("-inf"), 10, 0),
    ScoreBand(10, 20, 2),
    ScoreBand(20, 30, 4),
    ScoreBand(30, 40, 8),
    ScoreBand(40, inf, 10),
)

# Level II — completion % → score (matches provided handbook table image)
LEVEL_II_BANDS: Final[tuple[ScoreBand, ...]] = (
    ScoreBand(float("-inf"), 20, 0),
    ScoreBand(20, 30, 2),
    ScoreBand(30, 40, 4),
    ScoreBand(40, 50, 5),
    ScoreBand(50, 60, 6),
    ScoreBand(60, 70, 8),
    ScoreBand(70, inf, 10),
)

# Level III — final thesis style (finer low-end steps; high end matches handbook 30%→2 … 100%→10)
LEVEL_III_BANDS: Final[tuple[ScoreBand, ...]] = (
    ScoreBand(float("-inf"), 30, 0),
    ScoreBand(30, 40, 2),
    ScoreBand(40, 50, 3),
    ScoreBand(50, 60, 4),
    ScoreBand(60, 70, 5),
    ScoreBand(70, 80, 6),
    ScoreBand(80, 90, 8),
    ScoreBand(90, 100, 9),
    ScoreBand(100, inf, 10),
)

SCORE_TABLES: Final[dict[Level, tuple[ScoreBand, ...]]] = {
    "I": LEVEL_I_BANDS,
    "II": LEVEL_II_BANDS,
    "III": LEVEL_III_BANDS,
}

MILESTONE_SCALE_RANGES: Final[dict[int, tuple[int, int]]] = {
    1: (0, 40),
    2: (40, 70),
    3: (70, 100),
}

MILESTONE_LEVEL_MAP: Final[dict[int, Level]] = {
    1: "I",
    2: "II",
    3: "III",
}

# Per work_kind: which committee tokosavorum milestones apply.
# Graduation thesis = 3 milestones (M1/M2/M3); coursework = 2 milestones (M1/M2 only).
WORK_KIND_MILESTONES: Final[dict[str, tuple[int, ...]]] = {
    "graduation": (1, 2, 3),
    "course": (1, 2),
}


def milestones_for_work_kind(work_kind: str | None) -> tuple[int, ...]:
    """Tuple of milestone numbers active for the given work_kind (defaults to graduation)."""
    if work_kind is None:
        return WORK_KIND_MILESTONES["graduation"]
    return WORK_KIND_MILESTONES.get(work_kind, WORK_KIND_MILESTONES["graduation"])


def milestone_applies_to_work_kind(work_kind: str | None, milestone_number: int) -> bool:
    """True if the milestone is in scope for this work_kind (e.g. M3 not allowed for course)."""
    return int(milestone_number) in milestones_for_work_kind(work_kind)


def max_milestone_mean_for_work_kind(work_kind: str | None) -> float:
    """Theoretical max value of mean(milestone scores) when all milestones are at their range upper bound."""
    ms = milestones_for_work_kind(work_kind)
    if not ms:
        return 0.0
    uppers = [float(MILESTONE_SCALE_RANGES[m][1]) for m in ms]
    return sum(uppers) / len(uppers)


def calculate_percentage(done: float, total: float) -> float:
    """
    Return ``(done / total) * 100`` (often 0–100; can exceed 100 if ``done > total``).

    If ``total == 0``, returns ``0.0`` to avoid division by zero.
    """
    if total == 0:
        return 0.0
    return (done / total) * 100.0


def _score_from_bands(percentage: float, bands: Sequence[ScoreBand]) -> int:
    for band in bands:
        if band.min_inclusive <= percentage < band.max_exclusive:
            return band.score
    return 0


def get_score(percentage: float, level: str) -> int:
    """
    Map completion percentage to the handbook score for level ``I``, ``II``, or ``III``.

    Raises
    ------
    ValueError
        If ``level`` is not ``"I"``, ``"II"``, or ``"III"``.
    """
    if level not in SCORE_TABLES:
        raise ValueError(f'level must be "I", "II", or "III", got {level!r}')
    return _score_from_bands(percentage, SCORE_TABLES[level])  # type: ignore[index]


def get_score_with_stagnation(
    percentage: float,
    level: str,
    previous_score: int | None,
) -> int:
    """
    Same as :func:`get_score`, but if the new score equals ``previous_score`` (same band result as
    last check), returns **0** per handbook rule: no points when progress check matches previous.
    """
    raw = get_score(percentage, level)
    if previous_score is not None and raw == int(previous_score):
        return 0
    return raw


def milestone_level(milestone_number: int) -> Level:
    """Milestone to handbook level mapping: 1→I, 2→II, 3→III."""
    lvl = MILESTONE_LEVEL_MAP.get(int(milestone_number))
    if lvl is None:
        raise ValueError(f"milestone_number must be 1..3, got {milestone_number!r}")
    return lvl


def milestone_score_range(milestone_number: int) -> tuple[int, int]:
    """Inclusive direct-score range for a committee milestone in 0–100 scale."""
    score_range = MILESTONE_SCALE_RANGES.get(int(milestone_number))
    if score_range is None:
        raise ValueError(f"milestone_number must be 1..3, got {milestone_number!r}")
    return score_range


def scale_committee_tokos_raw_to_hundred(milestone_number: int, raw_0_10: int) -> int:
    """
    Scale a rubric raw score (0–10) into milestone-specific 0–100 segment:
    M1 → 0–40, M2 → 40–70, M3 → 70–100.
    """
    raw = int(raw_0_10)
    if raw < 0 or raw > 10:
        raise ValueError(f"raw_0_10 must be in range 0..10, got {raw_0_10!r}")
    m = int(milestone_number)
    if m == 1:
        return round(raw * 4)
    if m == 2:
        return 40 + round(raw * 3)
    if m == 3:
        return 70 + round(raw * 3)
    raise ValueError(f"milestone_number must be 1..3, got {milestone_number!r}")


__all__ = [
    "SCORE_TABLES",
    "MILESTONE_SCALE_RANGES",
    "MILESTONE_LEVEL_MAP",
    "LEVEL_I_BANDS",
    "LEVEL_II_BANDS",
    "LEVEL_III_BANDS",
    "WORK_KIND_MILESTONES",
    "Level",
    "ScoreBand",
    "calculate_percentage",
    "get_score",
    "get_score_with_stagnation",
    "max_milestone_mean_for_work_kind",
    "milestone_applies_to_work_kind",
    "milestone_level",
    "milestone_score_range",
    "milestones_for_work_kind",
    "scale_committee_tokos_raw_to_hundred",
]


if __name__ == "__main__":
    pct = calculate_percentage(done=45, total=100)
    print(f"45/100 => {pct}% => I={get_score(pct, 'I')}, II={get_score(pct, 'II')}, III={get_score(pct, 'III')}")

    for p in (5, 15, 35, 75, 95, 100):
        print(f"{p}% III => {get_score(p, 'III')}")
