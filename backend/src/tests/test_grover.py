from math import asin, sin, sqrt
import sys
from pathlib import Path

import pandas as pd
import pytest


SRC_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = SRC_DIR / "shared" / "data"
if str(SRC_DIR) not in sys.path:
    sys.path.insert(0, str(SRC_DIR))

from algorithm.grover.grover import build_grover_circuit, run_grover
from algorithm.grover.t3_oracle import build_oracle


PRESET_PAIR_COUNTS = {"0": 8, "A": 1, "B": 2, "C": 3, "D": 2}


def load_preset_table(preset):
    return pd.read_csv(
        DATA_DIR / f"line_table_{preset}.csv",
        dtype={"code": str, "line": str},
    )


def count_valid_pairs(table, places):
    pairs = 0
    for first_index in range(len(table)):
        for second_index in range(first_index + 1, len(table)):
            first = table.iloc[first_index]
            second = table.iloc[second_index]
            if first["code"] != second["code"] and all(
                first[place] == 1 or second[place] == 1
                for place in places
            ):
                pairs += 1
    return pairs


@pytest.mark.parametrize(
    ("preset", "expected_pair_count"), PRESET_PAIR_COUNTS.items()
)
def test_grover_accepts_every_readme_preset(preset, expected_pair_count):
    table = load_preset_table(preset)
    places = [column for column in table.columns if column not in {"code", "line"}]
    assert count_valid_pairs(table, places) == expected_pair_count

    oracle = build_oracle(table, places)
    circuit = build_grover_circuit(table, places, iterations=1)
    shots = 256
    result = run_grover(table, places, shots=shots, seed=42, iterations=1)
    marked_states = 2 * expected_pair_count
    theta = asin(sqrt(marked_states / 64))
    expected_success_rate = sin(3 * theta) ** 2
    sampling_tolerance = 5 * sqrt(
        expected_success_rate * (1 - expected_success_rate) / shots
    ) + 0.01

    assert len(places) == 3
    assert oracle.num_qubits == 12
    assert circuit.num_qubits == 12
    assert circuit.num_clbits == 6
    assert result["shots"] == shots
    assert sum(result["counts"].values()) == shots
    assert 0 <= result["success_rate"] <= 1
    assert abs(result["success_rate"] - expected_success_rate) <= sampling_tolerance