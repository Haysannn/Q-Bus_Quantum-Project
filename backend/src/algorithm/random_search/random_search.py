"""Randomized classical search over unordered pairs of bus lines."""

from itertools import combinations
import random


def _place_columns(table, places):
    """Validate and normalize the requested coverage columns."""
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


def _line_labels(table):
    """Return unique line labels as strings."""
    if "line" not in table.columns:
        raise ValueError("line table must contain a 'line' column")
    lines = table["line"].astype(str).tolist()
    if len(set(lines)) != len(lines):
        raise ValueError("Line labels must be unique")
    return lines


def _valid_pair(table, places, pair):
    """Evaluate one candidate pair against the coverage table."""
    columns = _place_columns(table, places)
    lines = _line_labels(table)
    first, second = (str(line) for line in pair)
    if first == second:
        return False
    indexed = table.assign(line=lines).set_index("line")
    if first not in indexed.index or second not in indexed.index:
        raise ValueError("Both line labels must exist in the line table")
    covered = indexed.loc[[first, second], columns].astype(bool).any(axis=0)
    return bool(covered.all())


def random_search(table, places, seed=None):
    """Shuffle all unique pairs and stop at the first valid pair."""
    columns = _place_columns(table, places)
    lines = _line_labels(table)
    candidates = list(combinations(lines, 2))
    random.Random(seed).shuffle(candidates)
    for checks, pair in enumerate(candidates, start=1):
        if _valid_pair(table, columns, pair):
            return pair, checks
    return None, len(candidates)


def run_random_search_trials(table, places, runs=1000, seed=None):
    """Repeat random search and summarize checks and successful trials."""
    if isinstance(runs, bool) or not isinstance(runs, int):
        raise TypeError("runs must be an integer")
    if runs <= 0:
        raise ValueError("runs must be a positive integer")
    columns = _place_columns(table, places)
    rng = random.Random(seed)
    checks_per_trial = []
    successes = 0
    for _ in range(runs):
        pair, checks = random_search(table, columns, seed=rng.randrange(2**63))
        checks_per_trial.append(checks)
        successes += pair is not None
    return {
        "runs": runs,
        "successes": successes,
        "success_rate": successes / runs,
        "average_checks": sum(checks_per_trial) / runs,
        "checks_per_trial": checks_per_trial,
    }
