"""Exhaustive classical search for bus-line set-cover solutions."""

from itertools import combinations
from pathlib import Path

import pandas as pd


DATA_DIR = Path(__file__).resolve().parents[2] / "shared" / "data"


def load_line_table(preset="0"):
    """Load a preset's line coverage table (preset names: 0, A, B, C, D)."""
    path = DATA_DIR / f"line_table_{preset}.csv"
    if not path.is_file():
        raise FileNotFoundError(f"No line table found for preset {preset!r}: {path}")
    return pd.read_csv(path, dtype={"code": str, "line": str})


def _place_columns(table, places):
    """Validate and return the requested place columns."""
    if places is None:
        columns = []
    elif isinstance(places, str):
        columns = [places]
    else:
        columns = list(places)
    if not columns:
        raise ValueError("At least one place is required")
    missing = [place for place in columns if place not in table.columns]
    if missing:
        raise ValueError(f"Places not found in line table: {missing}")
    coverage = table[columns]
    if coverage.isna().any().any():
        raise ValueError("Place-coverage values cannot be missing")
    if not coverage.isin([0, 1]).all().all():
        raise ValueError("Place-coverage values must be binary (0 or 1)")
    return columns


def find_valid_single_lines(table, places):
    """Return line labels that serve every requested place."""
    columns = _place_columns(table, places)
    valid = table[columns].astype(bool).all(axis=1)
    return table.loc[valid, "line"].astype(str).tolist()


def is_valid_pair(table, places, first_line, second_line):
    """Whether two distinct line labels jointly cover every requested place."""
    columns = _place_columns(table, places)
    if first_line == second_line:
        return False
    indexed = table.assign(line=table["line"].astype(str)).set_index("line")
    if first_line not in indexed.index or second_line not in indexed.index:
        raise ValueError("Both line labels must exist in the line table")
    covered = indexed.loc[[first_line, second_line], columns].astype(bool).any(axis=0)
    return bool(covered.all())


def brute_force(table, places):
    """Check each unordered pair and return all pairs that cover the places."""
    columns = _place_columns(table, places)
    lines = table["line"].astype(str).tolist()
    return [
        (first, second)
        for first, second in combinations(lines, 2)
        if is_valid_pair(table, columns, first, second)
    ]
