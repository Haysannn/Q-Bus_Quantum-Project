# T4 Grover Search: Simple Explanation

This notebook uses Grover's search method to find valid pairs of bus lines.

It uses:

- Six answer qubits
- 64 possible answers
- 16 answers marked as valid
- 1,000 simulator trials for each iteration count
- 0 to 5 Grover iterations

The result is the answer with the highest chance of being measured.

## 1. Load the T3 coverage table

The notebook first loads `notebooks/bus_stop_en/line_table.csv`.

The CSV has:

- `code`: the three-bit code for a bus line
- `line`: the bus line name
- Three place columns: `Calmette Hospital`, `Central Market`, and `ITC`

Each place value is either `0` or `1`:

- `1` means the line visits that place
- `0` means the line does not visit that place

The notebook checks that the CSV is valid. It requires eight line codes, exactly three place columns, and only binary place values.

## 2. Find valid pairs of lines

The notebook creates a pair of lines for every two different line codes.

A pair is valid when both lines cover all three places together. The rule is:

- The first line covers a place, or
- The second line covers a place

For example, if the first line does not cover Central Market, the second line must cover it.

The notebook tests every distinct ordered pair. The notation uses two three-bit codes joined together, making a six-bit answer.

For example:

```text
000 + 001 = 000001
```

This is why the notebook has:

- Six qubits
- 64 possible answers (`2^6`)
- 16 valid answers

The valid answers are called **marked states**.

## 3. Create the phase oracle

The oracle is a function that marks valid answers.

It gives:

- `-1` to each valid pair
- `+1` to every other answer

This is called a phase change because the amount written to the quantum state does not change, but the sign does change.

The valid answers become slightly different from the unwanted answers. This lets Grover's method move probability toward them.

## 4. Put all answers in a superposition

The circuit has six answer qubits.

It applies Hadamard (`H`) gates to all qubits. This turns the initial `0` state into an equal mix of all 64 answers.

At this point, every answer has the same chance of being measured:

```text
1 / 64
```

Grover's method needs to increase the chance of the 16 valid answers.

## 5. Apply the oracle

The oracle marks each valid answer by changing its phase to `-1`.

This does not immediately identify a winner. It only labels the wanted answers differently inside the quantum state.

This notebook uses a diagonal gate for the oracle. It is built from the valid answers found in the CSV.

## 6. Apply the diffuser

The diffuser boosts the marked answers and reduces the unwanted answers.

The notebook implements the standard Grover diffuser:

1. Apply `H` to all qubits
2. Apply `X` to all qubits
3. Apply `H` to the last qubit
4. Apply a multi-controlled `X` gate
5. Apply `H` to the last qubit
6. Apply `X` to all qubits
7. Apply `H` to all qubits

This step reflects the quantum state around the equal superposition. Together, the oracle and diffuser increase the chance of measuring valid answers.

## 7. Repeat Grover iterations

The notebook builds circuits with 0 through 5 repetitions.

One repetition means:

```text
oracle -> diffuser
```

Two repetitions mean:

```text
oracle -> diffuser -> oracle -> diffuser
```

After the required repetitions, the notebook measures all six qubits.

## 8. Run the simulator

The notebook uses `AerSimulator`.

For each iteration count:

1. Build the quantum circuit
2. Run it 1,000 times
3. Count all measured results
4. Add the counts for the 16 valid answers
5. Calculate the observed success rate

The seed is `42`, so repeated runs produce the same random sample.

The saved result table is:

| Iterations | Successes | Success rate |
|---:|---:|---:|
| 0 | 253 | 25.3% |
| 1 | 1000 | 100.0% |
| 2 | 247 | 24.7% |
| 3 | 247 | 24.7% |
| 4 | 1000 | 100.0% |
| 5 | 247 | 24.7% |

This means one Grover iteration already increased the chance of a valid answer from 25% to 100%.

## 9. Understand the theoretical result

Let:

- `N = 64`: total possible answers
- `M = 16`: valid answers
- `r`: number of Grover iterations

The notebook calculates:

```text
sin(theta) = sqrt(M / N)
```

The success probability is:

```text
sin^2((2r + 1) * theta)
```

For this notebook, `theta` is approximately 30 degrees.

The theoretical and observed values are close:

| Iterations | Theory | Simulator |
|---:|---:|---:|
| 0 | 25% | 25.3% |
| 1 | 100% | 100% |
| 2 | 25% | 24.7% |
| 3 | 25% | 24.7% |
| 4 | 100% | 100% |
| 5 | 25% | 24.7% |

The success rises, reaches a high point, then falls again if too many iterations are used.

## 10. Choose the best iteration count

The notebook finds the highest theoretical success rate and reports the first matching iteration count.

Because both iteration 1 and iteration 4 reach 100% in theory, the first result is selected:

```text
Theoretical best within 0-5 iterations: 1 (100%)
```

In this example, one Grover iteration is the first optimal choice.

## 11. Draw the two-iteration circuit

The notebook creates one circuit with two iterations and displays it.

The circuit contains:

- Six answer qubits
- Six classical result bits
- Hadamard gates for state preparation
- The CSV oracle twice
- The diffuser twice
- Measurement at the end

Barriers separate different parts of the circuit and make the drawing easier to read.

## 12. Compare the theory and simulator

The chart compares:

- The blue or circular line: results from the simulator
- The dashed or square line: theoretical probability

The horizontal axis is the number of Grover iterations.

The vertical axis is the percentage of measured valid answers.

The notebook also checks that each observed result is within five standard errors of the theoretical result.

## 13. Show the final histogram

The final histogram uses the optimal iteration count, which is one in this notebook.

It lists all 16 valid six-bit keys and shows how many times each key was measured.

Across all 16 valid keys, the 1,000 shots are successful, giving a 100% observed success rate at one iteration.
