from pathlib import Path
import sys

import pytest


SRC_DIR = Path(__file__).resolve().parents[1]
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from algorithm import brute_force as brute_force_module
from algorithm import random_search as random_search_module


def test_preset_one_table_and_valid_pairs():
    table = brute_force_module.load_line_table()
    places = ["Calmette Hospital", "Central Market", "ITC"]

    assert table.shape == (8, 5)
    assert brute_force_module.find_valid_single_lines(table, places) == []
    assert brute_force_module.brute_force(table, places) == [
        ("1", "3"),
        ("1", "5B"),
        ("2", "3"),
        ("2", "5B"),
        ("3", "4"),
        ("3", "8"),
        ("3", "13"),
        ("4", "5B"),
    ]


@pytest.mark.parametrize(
    ("preset", "expected_pair_count"),
    [("0", 8), ("A", 1), ("B", 2), ("C", 3), ("D", 2)],
)
def test_classical_search_accepts_every_readme_preset(preset, expected_pair_count):
    table = brute_force_module.load_line_table(preset)
    places = [column for column in table.columns if column not in {"code", "line"}]

    assert len(places) == 3
    pairs = brute_force_module.brute_force(table, places)
    assert len(pairs) == expected_pair_count

    pair, checks = random_search_module.random_search(table, places, seed=42)
    assert pair in pairs
    assert 1 <= checks <= 28


@pytest.mark.parametrize("invalid_value", ["0", None])
def test_brute_force_rejects_invalid_coverage_values(invalid_value):
    table = brute_force_module.load_line_table()
    places = ["Calmette Hospital", "Central Market", "ITC"]
    table["Calmette Hospital"] = table["Calmette Hospital"].astype(object)
    table.loc[0, "Calmette Hospital"] = invalid_value

    with pytest.raises(ValueError, match="Place-coverage"):
        brute_force_module.brute_force(table, places)


@pytest.mark.parametrize("invalid_value", ["0", None])
def test_random_search_rejects_invalid_coverage_values(invalid_value):
    table = brute_force_module.load_line_table()
    places = ["Calmette Hospital", "Central Market", "ITC"]
    table["Calmette Hospital"] = table["Calmette Hospital"].astype(object)
    table.loc[0, "Calmette Hospital"] = invalid_value

    with pytest.raises(ValueError, match="Place-coverage"):
        random_search_module.random_search(table, places, seed=42)


def test_random_search_accepts_place_generators():
    table = brute_force_module.load_line_table()
    places = (place for place in ["Calmette Hospital", "ITC"])

    pair, _ = random_search_module.random_search(table, places, seed=42)

    assert pair in brute_force_module.brute_force(
        table, ["Calmette Hospital", "ITC"]
    )


def test_random_search_rejects_duplicate_line_labels():
    table = brute_force_module.load_line_table()
    places = ["Calmette Hospital", "Central Market", "ITC"]
    table.loc[1, "line"] = table.loc[0, "line"]

    with pytest.raises(ValueError, match="Line labels must be unique"):
        random_search_module.random_search(table, places, seed=42)


@pytest.mark.parametrize("runs", [True, 1.5])
def test_random_search_trials_require_integer_run_count(runs):
    table = brute_force_module.load_line_table()

    with pytest.raises(TypeError, match="runs must be an integer"):
        random_search_module.run_random_search_trials(
            table, ["ITC"], runs=runs
        )


def test_random_search_has_no_retries_within_a_trial():
    table = brute_force_module.load_line_table()
    places = ["Calmette Hospital", "Central Market", "ITC"]

    pair, checks = random_search_module.random_search(table, places, seed=42)
    assert pair in set(brute_force_module.brute_force(table, places))
    assert 1 <= checks <= 28


def test_random_search_average_is_near_formula():
    table = brute_force_module.load_line_table()
    places = ["Calmette Hospital", "Central Market", "ITC"]
    result = random_search_module.run_random_search_trials(
        table, places, runs=1000, seed=42
    )
    candidate_count = len(table) * (len(table) - 1) // 2
    valid_pair_count = len(brute_force_module.brute_force(table, places))
    expected_checks = (candidate_count + 1) / (valid_pair_count + 1)

    assert abs(result["average_checks"] - expected_checks) <= 0.5
