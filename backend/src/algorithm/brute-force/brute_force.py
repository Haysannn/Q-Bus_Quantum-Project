"""Exhaustive classical search for the Q-Bus line-cover problem."""

from itertools import combinations
from pathlib import Path

import pandas as pd


DEFAULT_TABLE_PATH = (
    Path(__file__).resolve().parents[2] / "shared" / "data" / "line_table.csv"
)
DEFAULT_DATA = DEFAULT_TABLE_PATH


def load_line_table(path=None):
    """Load a line-coverage CSV as a DataFrame indexed by line name."""
    table_path = Path(path) if path is not None else DEFAULT_TABLE_PATH
    table = pd.read_csv(table_path, dtype={"line": str})

    if "line" not in table.columns:
        raise ValueError("line table must contain a 'line' column")
    if table["line"].duplicated().any():
        raise ValueError("line table must not contain duplicate line names")

    table = table.set_index("line")
    if "code" in table.columns:
        table = table.drop(columns="code")
    return table


def _is_covered(value):
    """Return whether a table cell represents coverage."""
    if isinstance(value, str):
        return value.strip().lower() in {"1", "true", "yes", "y"}
    return bool(value)


def _resolve_inputs(line_table, places):
    table = load_line_table() if line_table is None else line_table
    requested_places = list(table.columns) if places is None else list(places)
    missing = [place for place in requested_places if place not in table.columns]
    if missing:
        raise ValueError(f"unknown places: {missing}")
    return table, requested_places


def serves_all(pair, line_table, places):
    """Return whether two distinct lines cover every requested place."""
    if len(pair) != 2 or pair[0] == pair[1]:
        return False
    if pair[0] not in line_table.index or pair[1] not in line_table.index:
        return False

    return all(
        _is_covered(line_table.loc[pair[0], place])
        or _is_covered(line_table.loc[pair[1], place])
        for place in places
    )


def find_valid_single_lines(line_table, places):
    """Return candidate lines that cover every requested place alone."""
    return [
        line
        for line in line_table.index
        if all(_is_covered(line_table.loc[line, place]) for place in places)
    ]


def find_valid_pairs(line_table, places):
    """Return every valid unordered pair in table row order."""
    return [
        pair
        for pair in combinations(line_table.index.tolist(), 2)
        if serves_all(pair, line_table, places)
    ]


def brute_force(line_table=None, places=None):
    """Return all valid two-line solutions."""
    table, requested_places = _resolve_inputs(line_table, places)
    return find_valid_pairs(table, requested_places)


def brute_force_search(line_table=None, places=None):
    """Run the complete search and return results plus check counts."""
    table, requested_places = _resolve_inputs(line_table, places)
    single_lines = find_valid_single_lines(table, requested_places)
    valid_pairs = find_valid_pairs(table, requested_places)
    single_checks = len(table.index)
    pair_checks = len(table.index) * (len(table.index) - 1) // 2

    if single_lines:
        minimum_solution_size = 1
    elif valid_pairs:
        minimum_solution_size = 2
    else:
        minimum_solution_size = None

    return {
        "candidate_lines": table.index.tolist(),
        "lines": table.index.tolist(),
        "places": requested_places,
        "valid_single_lines": single_lines,
        "valid_pairs": valid_pairs,
        "single_line_checks": single_checks,
        "pair_checks": pair_checks,
        "total_checks": single_checks + pair_checks,
        "minimum_solution_size": minimum_solution_size,
        "fewest_lines": minimum_solution_size,
    }
