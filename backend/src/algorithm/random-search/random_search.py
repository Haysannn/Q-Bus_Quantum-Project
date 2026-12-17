"""Randomized classical baseline for the Q-Bus line-cover problem."""

import random
from itertools import combinations
from pathlib import Path
import importlib.util


def _load_brute_force():
    path = Path(__file__).resolve().parents[1] / "brute-force" / "brute_force.py"
    spec = importlib.util.spec_from_file_location("qbus_brute_force", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


_brute_force = _load_brute_force()
load_line_table = _brute_force.load_line_table
serves_all = _brute_force.serves_all


def build_pairs(lines):
    """Return all unordered line pairs in input order."""
    return list(combinations(list(lines), 2))


def random_search(line_table=None, places=None, seed=None):
    """Shuffle all pairs and return the first valid pair and check count."""
    table, requested_places = _brute_force._resolve_inputs(line_table, places)
    pairs = build_pairs(table.index)
    random.Random(seed).shuffle(pairs)

    for checks, pair in enumerate(pairs, start=1):
        if _brute_force.serves_all(pair, table, requested_places):
            return pair, checks
    return None, len(pairs)


def run_random_search_trials(line_table=None, places=None, runs=1000, seed=42):
    """Run independent seeded trials and summarize the number of checks."""
    if runs < 0:
        raise ValueError("runs must be non-negative")

    table, requested_places = _brute_force._resolve_inputs(line_table, places)
    master = random.Random(seed)
    checks = [
        random_search(table, requested_places, seed=master.randrange(2**63))
        [1]
        for _ in range(runs)
    ]
    return {
        "runs": runs,
        "checks": checks,
        "minimum_checks": min(checks) if checks else None,
        "maximum_checks": max(checks) if checks else None,
        "average_checks": sum(checks) / len(checks) if checks else None,
    }
