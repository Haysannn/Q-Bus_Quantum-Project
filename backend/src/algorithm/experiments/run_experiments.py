"""Compare the Q-Bus circuit on ideal and FakeGuadalupeV2 simulators."""

from __future__ import annotations

import argparse
import json
import math
from itertools import combinations
from pathlib import Path
from typing import Sequence

import pandas as pd
from qiskit import QuantumCircuit, transpile
from qiskit_aer import AerSimulator
from qiskit_ibm_runtime.fake_provider import FakeGuadalupeV2

from algorithm.brute_force import brute_force, load_line_table
from algorithm.grover.grover import build_grover_circuit, run_grover
from algorithm.random_search import run_random_search_trials


PRESETS = ("0", "A", "B", "C", "D")
OPTIMIZATION_LEVELS = (0, 1, 2, 3)
DATA_DIR = Path(__file__).resolve().parents[2] / "shared" / "data"
RESULTS_PATH = DATA_DIR / "results.json"
SHOTS = 1024
RANDOM_RUNS = 1000


def grover_iterations(valid_pair_count: int, answer_states: int = 64) -> int:
    """Return the number of Grover rounds that gives the largest ideal peak."""
    marked_states = 2 * valid_pair_count
    if not 0 < marked_states <= answer_states:
        raise ValueError("valid_pair_count must mark at least one answer state")
    theta = math.asin(math.sqrt(marked_states / answer_states))
    return max(0, round(math.pi / (4 * theta) - 0.5))


def _pair_success_rate(
    counts: dict[str, int],
    table: pd.DataFrame,
    places: Sequence[str],
) -> float:
    valid_pairs = {tuple(sorted(pair)) for pair in brute_force(table, places)}
    line_by_code = dict(zip(table["code"].astype(str), table["line"].astype(str)))
    successes = 0
    for bits, count in counts.items():
        bits = bits.replace(" ", "")
        pair = tuple(sorted((line_by_code[bits[-3:]], line_by_code[bits[:3]])))
        if pair in valid_pairs:
            successes += count
    return successes / sum(counts.values())


def _distribution_fidelity(
    ideal_counts: dict[str, int], noisy_counts: dict[str, int], shots: int
) -> float:
    """Return classical fidelity between two measured distributions."""
    keys = set(ideal_counts) | set(noisy_counts)
    overlap = sum(
        math.sqrt(ideal_counts.get(key, 0) * noisy_counts.get(key, 0))
        for key in keys
    ) / shots
    return overlap**2


def run_transpilation_experiment(
    circuit: QuantumCircuit,
    table: pd.DataFrame,
    places: Sequence[str],
    *,
    shots: int = SHOTS,
    seed: int = 42,
) -> dict[str, dict[str, object]]:
    """Run one circuit at all four optimization levels."""
    fake_backend = FakeGuadalupeV2()
    ideal_backend = AerSimulator()
    noisy_backend = AerSimulator.from_backend(fake_backend)
    results: dict[str, dict[str, float | int]] = {}

    for level in OPTIMIZATION_LEVELS:
        compiled = transpile(
            circuit,
            backend=fake_backend,
            optimization_level=level,
            seed_transpiler=seed,
        )
        ideal_counts = ideal_backend.run(
            compiled, shots=shots, seed_simulator=seed
        ).result().get_counts()
        noisy_counts = noisy_backend.run(
            compiled, shots=shots, seed_simulator=seed
        ).result().get_counts()
        two_qubit_gates = sum(
            instruction.operation.num_qubits == 2
            for instruction in compiled.data
        )
        results[str(level)] = {
            "depth": compiled.depth(),
            "two_qubit_gates": two_qubit_gates,
            "ideal_success": _pair_success_rate(ideal_counts, table, places),
            "noisy_success": _pair_success_rate(noisy_counts, table, places),
            "fidelity": _distribution_fidelity(ideal_counts, noisy_counts, shots),
            "ideal_counts": ideal_counts,
            "noisy_counts": noisy_counts,
        }
    return results


def run_experiments(
    *,
    presets: Sequence[str] = PRESETS,
    shots: int = SHOTS,
    random_runs: int = RANDOM_RUNS,
    seed: int = 42,
    output_path: Path = RESULTS_PATH,
) -> dict:
    """Run all experiment parts and save the API-compatible results file."""
    results = {"presets": {}}
    for preset in presets:
        table = load_line_table(preset)
        places = [column for column in table.columns if column not in {"code", "line"}]
        valid_pairs = brute_force(table, places)
        iterations = grover_iterations(len(valid_pairs))

        # Replace this one variable on Join day to test a different circuit.
        circuit = build_grover_circuit(table, places, iterations=iterations)
        levels = run_transpilation_experiment(
            circuit, table, places, shots=shots, seed=seed
        )
        random_result = run_random_search_trials(
            table, places, runs=random_runs, seed=seed
        )
        ideal = run_grover(
            table, places, shots=shots, seed=seed, iterations=iterations
        )
        best_level = levels["3"]
        results["presets"][preset] = {
            "brute_force_checks": len(list(combinations(table["line"], 2))),
            "random_search_average_checks": random_result["average_checks"],
            "grover_ideal_success_rate": ideal["success_rate"],
            "grover_noisy_success_rate": best_level["noisy_success"],
            "transpilation_levels": levels,
        }
        print(
            f"preset {preset}: depth(lv3)={best_level['depth']}, "
            f"2q(lv3)={best_level['two_qubit_gates']}, "
            f"ideal={best_level['ideal_success']:.1%}, "
            f"noisy={best_level['noisy_success']:.1%}, "
            f"fidelity={best_level['fidelity']:.1%}"
        )

    output_path = Path(output_path)
    output_path.write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--shots", type=int, default=SHOTS)
    parser.add_argument("--random-runs", type=int, default=RANDOM_RUNS)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--output", type=Path, default=RESULTS_PATH)
    args = parser.parse_args()
    run_experiments(
        shots=args.shots,
        random_runs=args.random_runs,
        seed=args.seed,
        output_path=args.output,
    )


if __name__ == "__main__":
    main()
