"""Grover circuit construction and ideal simulation for bus-line pairs."""

from collections.abc import Sequence
from time import perf_counter
from typing import TypedDict

from pandas import DataFrame
from qiskit import ClassicalRegister, QuantumCircuit, QuantumRegister
from qiskit_aer import AerSimulator

from .t3_oracle import ANSWER_QUBITS, WORK_QUBITS, build_oracle

DEFAULT_ITERATIONS = 1
DEFAULT_SHOTS = 1024
DEFAULT_SEED = 42


class GroverRunResult(TypedDict):
    counts: dict[str, int]
    iterations: int
    shots: int
    seed: int | None
    success_rate: float
    runtime_ms: float


def _place_columns(
    line_table: DataFrame, place_columns: Sequence[str] | None
) -> list[str]:
    columns = line_table.columns
    if "code" not in columns or "line" not in columns:
        raise ValueError("line_table must contain 'code' and 'line' columns")
    if place_columns is None:
        return [column for column in columns if column not in {"code", "line"}]
    if isinstance(place_columns, str):
        raise TypeError("place_columns must be a sequence of column names")
    return list(place_columns)


def _apply_diffuser(circuit: QuantumCircuit, answer: QuantumRegister) -> None:
    circuit.h(answer)
    circuit.x(answer)
    circuit.h(answer[-1])
    circuit.mcx(list(answer[:-1]), answer[-1])
    circuit.h(answer[-1])
    circuit.x(answer)
    circuit.h(answer)


def build_grover_circuit(
    line_table: DataFrame,
    place_columns: Sequence[str] | None = None,
    *,
    iterations: int = DEFAULT_ITERATIONS,
) -> QuantumCircuit:
    """Build a measured Grover circuit using the shared T3 oracle."""
    if isinstance(iterations, bool) or not isinstance(iterations, int):
        raise TypeError("iterations must be an integer")
    if iterations < 0:
        raise ValueError("iterations must be non-negative")

    places = _place_columns(line_table, place_columns)
    oracle = build_oracle(line_table, places)
    answer = QuantumRegister(ANSWER_QUBITS, "answer")
    work = QuantumRegister(WORK_QUBITS, "work")
    measured = ClassicalRegister(ANSWER_QUBITS, "measured")
    circuit = QuantumCircuit(answer, work, measured)

    circuit.h(answer)
    oracle_qubits = [*answer, *work]
    for _ in range(iterations):
        circuit.compose(oracle, qubits=oracle_qubits, inplace=True)
        _apply_diffuser(circuit, answer)

    circuit.measure(answer, measured)
    return circuit


def _decode_counts(
    raw_counts: dict[str, int],
    line_table: DataFrame,
    place_columns: Sequence[str],
) -> tuple[dict[str, int], int]:
    line_by_code = {
        str(code): str(line)
        for code, line in zip(line_table["code"], line_table["line"])
    }
    coverage_by_code = line_table.set_index("code")
    decoded_counts: dict[str, int] = {}
    successful_shots = 0

    for bitstring, count in raw_counts.items():
        measured_bits = bitstring.replace(" ", "")
        if (
            len(measured_bits) != ANSWER_QUBITS
            or any(bit not in "01" for bit in measured_bits)
        ):
            raise ValueError(
                f"Expected a {ANSWER_QUBITS}-bit measurement, got {bitstring!r}"
            )

        # Qiskit displays classical bit 0 on the right; each line uses three bits.
        first_code = measured_bits[-3:]
        second_code = measured_bits[:3]
        if first_code not in line_by_code or second_code not in line_by_code:
            raise ValueError(f"Measurement contains an unknown line code: {bitstring!r}")

        first_code, second_code = sorted((first_code, second_code))
        pair = f"{line_by_code[first_code]} + {line_by_code[second_code]}"
        decoded_counts[pair] = decoded_counts.get(pair, 0) + count

        if first_code != second_code and all(
            bool(coverage_by_code.loc[first_code, place])
            or bool(coverage_by_code.loc[second_code, place])
            for place in place_columns
        ):
            successful_shots += count

    return decoded_counts, successful_shots


def run_grover(
    line_table: DataFrame,
    place_columns: Sequence[str] | None = None,
    *,
    shots: int = DEFAULT_SHOTS,
    seed: int | None = DEFAULT_SEED,
    iterations: int = DEFAULT_ITERATIONS,
) -> GroverRunResult:
    """Run an ideal Aer simulation and return decoded unordered-pair counts."""
    if isinstance(shots, bool) or not isinstance(shots, int):
        raise TypeError("shots must be an integer")
    if shots <= 0:
        raise ValueError("shots must be positive")
    if seed is not None and (
        isinstance(seed, bool) or not isinstance(seed, int) or seed < 0
    ):
        raise ValueError("seed must be a non-negative integer or None")

    places = _place_columns(line_table, place_columns)
    started_at = perf_counter()
    circuit = build_grover_circuit(
        line_table,
        places,
        iterations=iterations,
    )
    simulator = AerSimulator()
    simulation = simulator.run(
        circuit,
        shots=shots,
        seed_simulator=seed,
    ).result()
    runtime_ms = (perf_counter() - started_at) * 1000

    counts, successful_shots = _decode_counts(
        simulation.get_counts(),
        line_table,
        places,
    )
    if sum(counts.values()) != shots:
        raise RuntimeError("AerSimulator returned an unexpected number of shots")

    return {
        "counts": counts,
        "iterations": iterations,
        "shots": shots,
        "seed": seed,
        "success_rate": successful_shots / shots,
        "runtime_ms": runtime_ms,
    }
