"""Brute-force and line-table helpers for the Q-Bus set-cover problem."""

from itertools import combinations
from pathlib import Path

import pandas as pd


DEFAULT_LINES = ("1", "2", "3", "4", "5B", "8", "12", "13")
DEFAULT_DATA = Path(__file__).resolve().parents[2] / "shared" / "data" / "line_table.csv"


def _line_name(value):
    if pd.isna(value):
        return ""
    return str(value).strip()


def load_line_table(path=None):
    """Load a line table as a DataFrame indexed by line name."""
    csv_path = Path(path) if path is not None else DEFAULT_DATA
    table = pd.read_csv(csv_path)

    if "line" not in table.columns:
        raise ValueError("line table must contain a 'line' column")

    table = table.drop(columns=["code"], errors="ignore").copy()
    table["line"] = table["line"].map(_line_name)
    table = table.set_index("line")
    return table


def _table_row(line_table, line):
    name = _line_name(line)
    if hasattr(line_table, "loc"):
        if name in line_table.index:
            return line_table.loc[name]
        if str(name) in [str(value) for value in line_table.index]:
            return line_table.loc[next(
                value for value in line_table.index if str(value) == name
            )]
    if isinstance(line_table, dict):
        if name in line_table:
            return line_table[name]
        for key, value in line_table.items():
            if _line_name(key) == name:
                return value
    raise KeyError("Unknown bus line: {}".format(line))


def _covered(row, place):
    if isinstance(row, dict):
        value = row.get(place)
    else:
        try:
            value = row[place]
        except (KeyError, TypeError):
            return False
    if isinstance(value, str):
        return value.strip().lower() in {"1", "yes", "true", "y"}
    return bool(value)


def serves_all(pair, line_table, places):
    """Return True when the two distinct lines serve every requested place."""
    if len(pair) != 2:
        return False
    first, second = pair
    if _line_name(first) == _line_name(second):
        return False
    for place in places:
        first_row = _table_row(line_table, first)
        second_row = _table_row(line_table, second)
        if not (_covered(first_row, place) or _covered(second_row, place)):
            return False
    return True


def find_valid_pairs(line_table, places):
    """Creates all unordered pairs and checks each pair"""
    lines = list(line_table.index) if hasattr(line_table, "index") else list(line_table.keys())
    lines = [_line_name(line) for line in lines]
    return [
        (first, second)
        for first, second in combinations(lines, 2)
        if serves_all((first, second), line_table, places)
    ]


def find_valid_single_lines(line_table, places):
    """Return every candidate line that alone serves all places."""
    lines = list(line_table.index) if hasattr(line_table, "index") else list(line_table.keys())
    valid = []
    for line in lines:
        row = _table_row(line_table, line)
        if all(_covered(row, place) for place in places):
            valid.append(_line_name(line))
    return valid


def brute_force(line_table=None, places=None):
    """Return the valid two-line pairs found by exhaustive pair search."""
    if line_table is None:
        line_table = load_line_table()
    if places is None:
        places = list(line_table.columns)
    return find_valid_pairs(line_table, places)


def brute_force_search(line_table=None, places=None):
    """Run a complete search and return checks and the set-cover result."""
    if line_table is None:
        line_table = load_line_table()
    if places is None:
        places = list(line_table.columns)

    lines = list(line_table.index) if hasattr(line_table, "index") else list(line_table.keys())
    lines = [_line_name(line) for line in lines]
    pair_count = len(list(combinations(lines, 2)))
    valid_single_lines = find_valid_single_lines(line_table, places)
    valid_pairs = find_valid_pairs(line_table, places)

    return {
        "lines": lines,
        "places": list(places),
        "valid_single_lines": valid_single_lines,
        "valid_pairs": valid_pairs,
        "single_line_checks": len(lines),
        "pair_checks": pair_count,
        "total_checks": len(lines) + pair_count,
        "fewest_lines": 1 if valid_single_lines else (2 if valid_pairs else None),
    }
