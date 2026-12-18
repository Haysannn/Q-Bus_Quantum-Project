# Q-Bus

**Finding the fewest Phnom Penh bus lines with Grover's search.**

Q-Bus uses real bus-stop data (ODC) and a 12-qubit Grover circuit to find the fewest set of bus lines that serves a preset group of places that we have selected to for testing. We then check the quantum result against classical methods and test how noise affects it. Addition with a web demo to showcase the result and selected presets for testing and overview the comparision results.

## Problem

Phnom Penh has many bus lines spread across the map. A passenger who wants to visit several places with fewest line of bus may not know how many lines or which lines they need to go to.

> **Given a preset group of three places near eight selected Phnom Penh bus lines, what is the fewest set of those lines that can serves every place in the group?**

This is a **Set Cover** problem: each bus line can covers some places, and we want the fewest lines that cover all of them.

|              | Optimization                                | Decision                                 |
| ------------ | ------------------------------------------- | ---------------------------------------- |
| **Question** | What is the fewest number of lines we need? | Can we do it with 2 lines?               |
| **Class**    | NP-Hard                                     | NP-Complete                              |
| **Process**  | Try 1 line, then 2                          | Use Grover's search to find a valid pair |

### Rules

These stay the same for every preset.

| Item            | Value                                                                   |
| --------------- | ----------------------------------------------------------------------- |
| Candidate lines | 1, 2, 3, 4, 5B, 8, 12, 13                                               |
| Choice          | 2 different lines, giving 28 possible pairs                             |
| Service rule    | A line serves a place if it has a stop within 400 m, in a straight line |
| Valid pair      | Every place is served by at least one of the two lines                  |

### Presets

Each preset is a group of three places. No single line serves all three places in any preset, so the fewest number of lines needed is always 2.

| Preset | Places                                                                               | Valid pairs                                | Count |
| ------ | ------------------------------------------------------------------------------------ | ------------------------------------------ | ----- |
| **0**  | Calmette Hospital, Central Market, ITC                                               | 1+3, 2+3, 3+4, 3+8, 3+13, 1+5B, 2+5B, 4+5B | 8     |
| **A**  | Royal University of Law and Economics, Orussey Market, Sofitel Phnom Penh Phokeethra | 1+5B                                       | 1     |
| **B**  | Sorya Center Point, University of Health Sciences, Vanda Institute                   | 1+5B, 12+5B                                | 2     |
| **C**  | Ang Duong Hospital, Vanda Institute, Kantha Bopha IV Children's Hospital             | 2+5B, 3+5B, 4+5B                           | 3     |
| **D**  | Central Market, University of Health Sciences, Phnom Penh International Airport      | 1+3, 3+12                                  | 2     |

Lines that serve each place (stop within 400 m):

| Preset | Place                                 | Lines          |
| ------ | ------------------------------------- | -------------- |
| 0      | Calmette Hospital                     | 1, 2, 4, 8, 13 |
| 0      | Central Market                        | 1, 2, 3, 4, 12 |
| 0      | ITC                                   | 3, 5B          |
| A      | Royal University of Law and Economics | 1              |
| A      | Orussey Market                        | 1, 4, 13       |
| A      | Sofitel Phnom Penh Phokeethra         | 5B             |
| B      | Sorya Center Point                    | 1, 3, 4, 12    |
| B      | University of Health Sciences         | 1, 12          |
| B      | Vanda Institute                       | 5B             |
| C      | Ang Duong Hospital                    | 2, 3, 4, 12    |
| C      | Vanda Institute                       | 5B             |
| C      | Kantha Bopha IV Children's Hospital   | 2, 3, 4        |
| D      | Central Market                        | 1, 2, 3, 4, 12 |
| D      | University of Health Sciences         | 1, 12          |
| D      | Phnom Penh International Airport      | 3              |

The data for each preset is in `backend/src/shared/data/`

## Objectives

1. **Prepare the data.** Use real bus stops to find which lines serve each place.
2. **Build the quantum solution.** Create our own oracle and a 12-qubit Grover circuit, and confirm its answers with brute force.
3. **Evaluate it.** Compare Grover's search with random search, measure its success rate, and test it with and without noise.
4. **Present it.** Demo with a website where you can pick a presets of our selected groups and see which bus lines serve it.

## Approach

|                  | Brute force             | Random search                | Grover's search                                   |
| ---------------- | ----------------------- | ---------------------------- | ------------------------------------------------- |
| **Type**         | Classical               | Classical                    | Quantum                                           |
| **Role**         | Gives the valid answers | Baseline to compare          | Main method                                       |
| **How it works** | Checks every pair       | Checks pairs in random order | Oracle marks valid pairs, diffuser amplifies them |
| **Measurement**  | Number of checks        | Average number of checks     | Oracle calls and success rate                     |

## Architecture

Architecture will include our system diagram, oracle & circuit diagram.

## Website

- **Pick a preset:** TBA.
- **See the answer:** view the bus lines that serve each place and the pairs that work.
- **See how Grover did:** compare the number of checks, and the success rate with and without noise.

The website will shows saved results from our notebooks. It does not run the quantum circuit live.

Link and screenshot coming soon.

## Data

### Source

- **Bus stops:** [Open Development Cambodia](https://opendevelopmentcambodia.net/), Phnom Penh bus stops, brochure dated 26 Dec 2018. Shapefile in `notebooks/bus_stop_en/` (`bus_stop_en.shp`), also projected in WGS 84 / UTM zone 48N, so distances are in metres.
- **Places:** latitude and longitude of each place's Google Maps pin.

### Processing

All steps are in [`notebooks/bus_stop_en/line_table.ipynb`](notebooks/bus_stop_en/line_table.ipynb).

1. **Load** the bus-stop shapefile with GeoPandas.
2. **Clean** the line names to their number (for example `Bus Line 4 A` → `4`). Line 5 keeps its letter (`5B`).
3. **Filter** to the 8 candidate lines: 1, 2, 3, 4, 5B, 8, 12, 13.
4. **Convert** each place's latitude and longitude to the same metre-based projection as the stops.
5. **Measure** the straight-line distance from each place to the nearest stop of each line.
6. **Apply the 400 m rule:** a line serves a place (`1`) if its nearest stop is within 400 m, otherwise `0`.
7. **Check** each preset: whether one line is enough, close calls between 350 m and 450 m, and the valid pairs at 300, 400 and 500 m.
8. **Save** three CSV files per preset.

### Output files

Saved in `backend/src/shared/data/`, one set per preset (`0`, `A`, `B`, `C`, `D`):

| File                          | Contents                                                       | Used by                |
| ----------------------------- | -------------------------------------------------------------- | ---------------------- |
| `places_<preset>.csv`         | Place name, latitude, longitude                                | Website map            |
| `line_table_<preset>.csv`     | 3-bit code, line, and `1`/`0` for each place (served or not)   | Oracle, Grover, brute force, and random search |
| `line_distances_<preset>.csv` | Distance in metres from each line's nearest stop to each place | Report and website map |

Each line gets a 3-bit code (`000` = line 1 … `111` = line 13), which is how the Grover circuit encodes the lines. Two codes make one pair, so a pair takes 6 qubits.

Example, `line_table_0.csv`:

| code | line | Calmette Hospital | Central Market | ITC |
| ---- | ---- | ----------------- | -------------- | --- |
| 000  | 1    | 1                 | 1              | 0   |
| 001  | 2    | 1                 | 1              | 0   |
| 010  | 3    | 0                 | 1              | 1   |
| 011  | 4    | 1                 | 1              | 0   |
| 100  | 5B   | 0                 | 0              | 1   |
| 101  | 8    | 1                 | 0              | 0   |
| 110  | 12   | 0                 | 1              | 0   |
| 111  | 13   | 1                 | 0                 | 0   |

### Using presets with the algorithms

The backend should resolve the selected preset to its `line_table_<preset>.csv` once, preserving `code` and `line` as strings. Derive the place columns from that selected table, then pass the same table and place-column list to the algorithms:

```python
from pathlib import Path

import pandas as pd

preset = "A"  # selected from 0, A, B, C, or D
data_dir = Path("backend") / "src" / "shared" / "data"
selected_table_path = data_dir / f"line_table_{preset}.csv"
line_table = pd.read_csv(
    selected_table_path,
    dtype={"code": "string", "line": "string"},
)
places = [
    column for column in line_table.columns
    if column not in {"code", "line"}
]

# After importing the algorithm entry points in the backend service:
pairs = brute_force(line_table, places)
random_result = random_search(line_table, places, seed=42)
oracle = build_oracle(line_table, places)
grover_result = run_grover(line_table, places, shots=1024, seed=42)
```

These entry points use the supplied table and its place columns; they do not depend on preset-specific place names or hardcoded answer lists. All current presets share the oracle's required schema: eight unique line codes (`000` through `111`) and three binary place columns. A future preset with a different number of lines or places would require changing the oracle's qubit/register design as well.

## Tools

- **VSCode**, **Python** & **Jupyter Notebook**: Code & testing environment
- **Qiskit**: circuit building and transpiling, including optimization to reduce the effect of noise
- **AerSimulator**: simulation without noise
- **FakeGuadalupeV2**: simulation with noise
- **HTML, CSS and JavaScript**: website
- **Vercel** and **Render**: website hosting

## Getting started

TBA

## Results

TBA

## Limitations

- The bus-stop data is from 2018, so routes may have changed.
- Distances are straight lines, not walking routes.
- The circuit runs on simulators, not real quantum hardware.
- The instance is small enough for a classical computer to solve instantly. We compare the number of checks, not speed.

## Project structure

TBA

## Team

- Eang Haysan
- Kong Visal
- Hong Layeang
- Soun Sokhunmony

Quantum Computing course, Cambodia Academy of Digital Technology (CADT)<br>
Lecturer: Ms. HENG Sovanmonynuth

## References

- [Open Development Cambodia](https://opendevelopmentcambodia.net/), Phnom Penh bus-stop data, 2018.
- [Qiskit documentation](https://quantum.cloud.ibm.com/docs)
