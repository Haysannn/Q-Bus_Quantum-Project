from qiskit import QuantumCircuit, QuantumRegister

ANSWER_QUBITS = 6
WORK_QUBITS = 6


def _toggle_code_match(circuit, line_register, target, code):
    """Toggle target exactly when line_register encodes code."""
    zero_positions = [index for index, bit in enumerate(code) if bit == "0"]

    # Code strings are written most-significant bit first; q0 is the rightmost bit.
    for position in zero_positions:
        circuit.x(line_register[2 - position])

    circuit.mcx(list(line_register), target)

    for position in reversed(zero_positions):
        circuit.x(line_register[2 - position])


def _toggle_matching_codes(circuit, line_register, target, matching_codes):
    for code in matching_codes:
        _toggle_code_match(circuit, line_register, target, code)


def _untoggle_matching_codes(circuit, line_register, target, matching_codes):
    for code in reversed(matching_codes):
        _toggle_code_match(circuit, line_register, target, code)


def _toggle_place_flag(circuit, answer, work, line_table, place_column, output_qubit):
    """Toggle work[0:3] for this place, leaving work[4:5] clean."""
    matching_codes = line_table.loc[
        line_table[place_column] == 1, "code"
    ].tolist()
    line_checks = [
        (answer[0:3], work[4]),
        (answer[3:6], work[5]),
    ]

    for line_register, match_qubit in line_checks:
        _toggle_matching_codes(
            circuit, line_register, match_qubit, matching_codes
        )

    # Toggle the output for either line serving the place, including both.
    circuit.cx(work[4], output_qubit)
    circuit.cx(work[5], output_qubit)
    circuit.ccx(work[4], work[5], output_qubit)

    for line_register, match_qubit in reversed(line_checks):
        _untoggle_matching_codes(
            circuit, line_register, match_qubit, matching_codes
        )


def build_oracle(line_table, place_columns=None):
    """Build a clean 12-qubit phase oracle from an eight-line coverage table."""
    if "code" not in line_table.columns:
        raise ValueError("line_table must contain a 'code' column")

    if place_columns is None:
        place_columns = [
            column for column in line_table.columns
            if column not in {"code", "line"}
        ]
    else:
        place_columns = list(place_columns)

    if len(place_columns) != 3 or len(set(place_columns)) != 3:
        raise ValueError("Provide exactly three distinct place columns")
    missing_columns = set(place_columns) - set(line_table.columns)
    if missing_columns:
        raise ValueError(f"Missing place columns: {sorted(missing_columns)}")

    codes = line_table["code"].tolist()
    expected_codes = {format(value, "03b") for value in range(8)}
    if len(codes) != 8 or set(codes) != expected_codes:
        raise ValueError("line_table must contain each 3-bit code exactly once")
    if line_table[place_columns].isna().any().any():
        raise ValueError("Place-coverage values cannot be missing")
    if not line_table[place_columns].isin([0, 1]).all().all():
        raise ValueError("Place-coverage values must be binary (0 or 1)")

    answer = QuantumRegister(ANSWER_QUBITS, "answer")
    work = QuantumRegister(WORK_QUBITS, "work")
    oracle = QuantumCircuit(answer, work, name="BusCoverageOracle")

    # Compute whether each of the three places is covered.
    for place_index, place_column in enumerate(place_columns):
        _toggle_place_flag(
            oracle, answer, work, line_table, place_column, work[place_index]
        )

    # Preserve the all-places-covered predicate while clearing its inputs.
    oracle.mcx([work[0], work[1], work[2]], work[3])
    for place_index in reversed(range(len(place_columns))):
        _toggle_place_flag(
            oracle, answer, work, line_table,
            place_columns[place_index], work[place_index]
        )

    # Compute whether the two three-bit line codes differ.
    for bit_index in range(3):
        oracle.cx(answer[bit_index], work[bit_index])
        oracle.cx(answer[bit_index + 3], work[bit_index])

    for difference_qubit in work[0:3]:
        oracle.cx(difference_qubit, work[4])
    oracle.ccx(work[0], work[1], work[4])
    oracle.ccx(work[0], work[2], work[4])
    oracle.ccx(work[1], work[2], work[4])
    oracle.mcx([work[0], work[1], work[2]], work[4])

    # The phase changes only when all places are covered and the codes differ.
    oracle.mcx([work[3], work[4]], work[5])
    oracle.z(work[5])
    oracle.mcx([work[3], work[4]], work[5])

    # Uncompute the line-code comparison.
    oracle.mcx([work[0], work[1], work[2]], work[4])
    oracle.ccx(work[1], work[2], work[4])
    oracle.ccx(work[0], work[2], work[4])
    oracle.ccx(work[0], work[1], work[4])
    for difference_qubit in reversed(work[0:3]):
        oracle.cx(difference_qubit, work[4])
    for bit_index in reversed(range(3)):
        oracle.cx(answer[bit_index + 3], work[bit_index])
        oracle.cx(answer[bit_index], work[bit_index])

    # Recompute and uncompute coverage to clear the all-covered flag.
    for place_index, place_column in enumerate(place_columns):
        _toggle_place_flag(
            oracle, answer, work, line_table, place_column, work[place_index]
        )
    oracle.mcx([work[0], work[1], work[2]], work[3])
    for place_index in reversed(range(len(place_columns))):
        _toggle_place_flag(
            oracle, answer, work, line_table,
            place_columns[place_index], work[place_index]
        )

    return oracle
