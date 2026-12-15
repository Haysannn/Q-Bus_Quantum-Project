"""Random-search baseline for Q-Bus without replacement."""

import importlib.util
import random
from itertools import combinations
from pathlib import Path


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
    """Build one canonical copy of every distinct unordered pair."""
    return list(combinations([str(line) for line in lines], 2))


def random_search(line_table=None, places=None, seed=None):
    """Search one random permutation and return ``(valid_pair, checks)``."""
    if line_table is None:
        line_table = load_line_table()
    if places is None:
        places = list(line_table.columns)

    lines = list(line_table.index) if hasattr(line_table, "index") else list(line_table.keys())
    pairs = build_pairs(lines)
    rng = random.Random(seed)
    rng.shuffle(pairs)

    for checks, pair in enumerate(pairs, start=1):
        if serves_all(pair, line_table, places):
            return pair, checks
    return None, len(pairs)


def run_random_search_trials(line_table=None, places=None, runs=1000, seed=42):
    """Run independent seeded trials and summarize checks."""
    if line_table is None:
        line_table = load_line_table()
    if places is None:
        places = list(line_table.columns)

    rng = random.Random(seed)
    check_counts = []
    for _ in range(runs):
        trial_seed = rng.randrange(0, 2**63)
        _, checks = random_search(line_table, places, seed=trial_seed)
        check_counts.append(checks)

    return {
        "runs": runs,
        "check_counts": check_counts,
        "average_checks": sum(check_counts) / runs if runs else 0.0,
        "minimum_checks": min(check_counts) if check_counts else None,
        "maximum_checks": max(check_counts) if check_counts else None,
    }
