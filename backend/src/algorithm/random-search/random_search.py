"""Randomized classical search over unordered pairs of bus lines."""

from itertools import combinations
import random

def _valid_pair(table, places, pair):
    """Evaluate one candidate pair against the coverage table."""
    if not places:
        raise ValueError("At least one place is required")
    missing = [place for place in places if place not in table.columns]
    if missing:
        raise ValueError(f"Places not found in line table: {missing}")
    indexed = table.assign(line=table["line"].astype(str)).set_index("line")
    first, second = pair
    if first not in indexed.index or second not in indexed.index:
        raise ValueError("Both line labels must exist in the line table")
    covered = indexed.loc[[first, second], list(places)].astype(bool).any(axis=0)
    return bool(covered.all())


def random_search(table, places, seed=None):
    """Shuffle all unique pairs and stop at the first valid pair."""
    lines = table["line"].astype(str).tolist()
    candidates = list(combinations(lines, 2))
    random.Random(seed).shuffle(candidates)
    for checks, pair in enumerate(candidates, start=1):
        if _valid_pair(table, places, pair):
            return pair, checks
    return None, len(candidates)


def run_random_search_trials(table, places, runs=1000, seed=None):
    """Repeat random search and summarize checks and successful trials."""
    if runs <= 0:
        raise ValueError("runs must be a positive integer")
    rng = random.Random(seed)
    checks_per_trial = []
    successes = 0
    for _ in range(runs):
        pair, checks = random_search(table, places, seed=rng.randrange(2**63))
        checks_per_trial.append(checks)
        successes += pair is not None
    return {
        "runs": runs,
        "successes": successes,
        "success_rate": successes / runs,
        "average_checks": sum(checks_per_trial) / runs,
        "checks_per_trial": checks_per_trial,
    }
