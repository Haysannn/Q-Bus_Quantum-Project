# Q-Bus Oracle

This document explains the implementation in [`T3_oracle.ipynb`](./notebooks/algorithm/T3_oracle.ipynb). The oracle uses the coverage table to build reversible gates; it does not enumerate valid line pairs before constructing the circuit.

The notebook loads its coverage data from [`line_table.csv`](./notebooks/bus_stop_en/line_table.csv), preserving the three-bit codes as strings.

## 1. Decision rule and input table

The answer register represents two selected lines. A pair is valid when:

1. The two line codes are different.
2. At least one line serves Calmette Hospital.
3. At least one line serves Central Market.
4. At least one line serves ITC.

| Code | Bus line | Calmette Hospital | Central Market | ITC |
|:---:|:---:|:---:|:---:|:---:|
| `000` | 1 | 1 | 1 | 0 |
| `001` | 2 | 1 | 1 | 0 |
| `010` | 3 | 0 | 1 | 1 |
| `011` | 4 | 1 | 1 | 0 |
| `100` | 5B | 0 | 0 | 1 |
| `101` | 8 | 1 | 0 | 0 |
| `110` | 12 | 0 | 1 | 0 |
| `111` | 13 | 1 | 0 | 0 |

The CSV currently marks Line 3 as serving ITC. The oracle uses the CSV value directly, so confirm the coverage data against the project's distance rule before interpreting which line pairs are valid.

The table's `code` column contains all eight three-bit line codes. The remaining three columns hold binary place-coverage values. `build_oracle(line_table, place_columns=None)` accepts this table; place columns are inferred by excluding `code` and `line`, or can be specified explicitly.

## 2. Register layout and bit order

| Register qubits | Use |
|---|---|
| `answer[0:3]` | First line code |
| `answer[3:6]` | Second line code |
| `work[0:3]` | Place-coverage flags while computing the all-covered predicate |
| `work[3]` | Flag that all three places are covered |
| `work[4:6]` | Temporary line-match, code-difference, and OR scratch |

The oracle has 12 qubits total and no classical register or measurement. Code strings are written most-significant bit first: the rightmost bit of the first code is `answer[0]`, and the rightmost bit of the second code is `answer[3]`. This matches Qiskit's convention that `q0` is printed at the right of a measurement key.

## 3. Reversible place-coverage checks

`_toggle_code_match` recognizes one three-bit code. It applies X gates to the code's zero positions, applies an `mcx` controlled by the three line qubits, then undoes the X gates. This toggles a scratch qubit only when that selected line has the matching code.

`_toggle_place_flag` applies those code matches to both selected lines for one place. It combines the two match bits with an OR:

\[
x \lor y = x \oplus y \oplus (x \land y).
\]

The corresponding CNOT and Toffoli gates toggle the place flag when either or both selected lines serve the place. It then reverses the line matches, leaving its scratch qubits clean.

The oracle computes one flag for each of the three place columns. A three-controlled X sets `work[3]` only when all three place flags are `1`. It then uncomputes the place flags so that `work[3]` retains the combined condition while the individual flags return to zero.

## 4. Enforcing different lines

The six answer bits are grouped into three corresponding bit pairs. CNOTs compute the XOR of each pair into `work[0:3]`. At least one of these XOR bits is `1` exactly when the selected line codes differ.

The circuit combines these three bits into `work[4]`, which represents the OR of the three differences. This prevents a repeated-line state such as `(1, 1)` from being marked, even though its two lines would cover the same places.

## 5. Phase marking and cleanup

`work[5]` is the phase-kickback target. An `mcx` controlled by `work[3]` (all places covered) and `work[4]` (different line codes) flips it. A Z gate contributes a factor of `-1`, and the same `mcx` restores the phase target:

\[
|a,b\rangle|000000\rangle
\longmapsto
(-1)^{V(a,b)}|a,b\rangle|000000\rangle.
\]

After marking, the notebook reverses the difference calculation and recomputes/uncomputes place coverage to clear `work[3]`. Every work qubit returns to zero for every computational-basis answer input.

## 6. Exhaustive test

The verification cell evaluates all 64 ordered answer states, including equal-line selections. For each state it:

- Computes the expected validity directly from the coverage table and the different-lines rule.
- Applies the oracle and checks that valid inputs have amplitude `-1` while invalid inputs have amplitude `+1`.
- Confirms the work register is clean by checking that the statevector has only the original answer basis state populated.

The set of marked inputs is derived from the loaded coverage table; the oracle and its test do not require a fixed number of valid pairs. Each unordered pair has two ordered representations in the 64-state circuit.

The cell asserts that all 64 phase checks and all 64 work-cleanup checks pass against the loaded table. The “Circuit drawing” cell displays the oracle only; Hadamard state preparation, a diffuser, Grover iterations, and measurement belong to later tasks.

## 7. Reuse and scope

The same `build_oracle` function can build an oracle for another preset when given its eight-code coverage table with three binary place columns. It validates the codes, column count, and binary values before building the circuit. It does not measure, run Grover iterations, or claim a speedup; those are outside T3.
