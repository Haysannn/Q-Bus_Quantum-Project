from pathlib import Path
import importlib.util


def load_module(name, relative_path):
    root = Path(__file__).resolve().parents[1]
    path = root / relative_path
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


brute_force_module = load_module(
    "qbus_brute_force",
    Path("algorithm") / "brute-force" / "brute_force.py",
)
random_search_module = load_module(
    "qbus_random_search",
    Path("algorithm") / "random-search" / "random_search.py",
)


def test_preset_one_table_and_valid_pairs():
    table = brute_force_module.load_line_table()
    places = ["Calmette Hospital", "Central Market", "ITC"]

    assert table.shape == (8, 3)
    assert brute_force_module.find_valid_single_lines(table, places) == []
    assert brute_force_module.brute_force(table, places) == [
        ("1", "5B"),
        ("2", "5B"),
        ("4", "5B"),
    ]


def test_random_search_has_no_retries_within_a_trial():
    table = brute_force_module.load_line_table()
    places = ["Calmette Hospital", "Central Market", "ITC"]

    pair, checks = random_search_module.random_search(table, places, seed=42)
    assert pair in {("1", "5B"), ("2", "5B"), ("4", "5B")}
    assert 1 <= checks <= 28


def test_random_search_average_is_near_formula():
    table = brute_force_module.load_line_table()
    places = ["Calmette Hospital", "Central Market", "ITC"]
    result = random_search_module.run_random_search_trials(
        table, places, runs=1000, seed=42
    )

    assert 6.8 <= result["average_checks"] <= 7.7
