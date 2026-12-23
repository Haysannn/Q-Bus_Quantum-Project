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

### System

```
ODC bus-stop shapefile + place pins
        │  notebooks/bus_stop_en/line_table.ipynb (GeoPandas, 400 m rule)
        ▼
backend/src/shared/data/*.csv  ──────────────►  frontend (Vite + Leaflet)
        │                                         reads the CSVs for the map,
        ▼                                         valid pairs and random search
backend (FastAPI)                                         ▲
  SolverService loads every preset at start-up            │  /health, /presets/{id},
  ├─ brute_force   → valid pairs                          │  /presets/{id}/run
  ├─ random_search → baseline                             │
  └─ grover        → oracle + diffuser on AerSimulator ───┘
```

### Oracle and circuit

The circuit uses 12 qubits:

| Register      | Qubits | Role                                                                                   |
| ------------- | ------ | -------------------------------------------------------------------------------------- |
| `answer[0:3]` | 3      | Code of the first line                                                                 |
| `answer[3:6]` | 3      | Code of the second line                                                                |
| `work[0:3]`   | 3      | One flag per place: is it served by either line? Reused later to compare the two codes |
| `work[3]`     | 1      | All three places are served                                                            |
| `work[4]`     | 1      | Line-match scratch, then "the two codes are different"                                 |
| `work[5]`     | 1      | Phase flip target                                                                      |

The oracle ([`t3_oracle.py`](backend/src/algorithm/grover/t3_oracle.py)) flips the phase only when **all places are served and the two lines are different**, then uncomputes every work qubit back to `|0⟩`. It is built from the line table, not from a hard-coded answer list, and the T3 notebook checks all 64 inputs against the classical rule.

Because the answer register is ordered, each valid pair is marked twice (`a+b` and `b+a`), so there are `M = 2 × valid pairs` marked states out of 64. One Grover iteration is the oracle followed by the standard diffuser on the 6 answer qubits. The number of iterations is `round(π / 4θ − ½)` with `sin²θ = M / 64`.

## Website

- **Pick a preset:** choose 0, A, B, C or D from the sidebar. The map shows the three places, their 400 m circles and the route of each candidate line. Lines can be toggled on and off.
- **See the answer:** view the bus lines that serve each place and the pairs that work, all checked against brute force.
- **Compare:** press **VS** to run random search (in the browser) against Grover's search (from the backend) on the selected preset. The **Algorithms** drawer explains each method and lets you change the Grover shots (256, 1024, 2048) and the random search runs and seed.

Random search runs in the browser. Grover runs live through the backend `/presets/{id}/run` endpoint: each press of **VS** simulates the circuit on the ideal `AerSimulator` with the optimal number of iterations and a new random seed, so the success rate varies slightly between runs. The noisy success rate is not run live; it comes from the saved notebook results in `results.json`. When the backend is offline, the site shows a preview from the CSV data.

**Live site:** [q-bus-quantum-project.vercel.app](https://q-bus-quantum-project.vercel.app) · **API:** [q-bus-api.onrender.com/docs](https://q-bus-api.onrender.com/docs)

The backend runs on Render's free plan, so the first request after a quiet period can take up to a minute while it wakes up, and each live Grover run takes a few seconds.

![Q-Bus comparing random search and Grover's search on preset D](docs/screenshots/website-compare.png)

<p>
  <img src="docs/screenshots/website-algorithms.png" alt="Algorithms drawer with Grover's fixed configuration and shots setting" width="74%" />
  <img src="docs/screenshots/website-mobile.png" alt="Q-Bus on a phone-sized screen" width="23%" />
</p>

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

| File                          | Contents                                                       | Used by                                        |
| ----------------------------- | -------------------------------------------------------------- | ---------------------------------------------- |
| `places_<preset>.csv`         | Place name, latitude, longitude                                | Website map                                    |
| `line_table_<preset>.csv`     | 3-bit code, line, and `1`/`0` for each place (served or not)   | Oracle, Grover, brute force, and random search |
| `line_distances_<preset>.csv` | Distance in metres from each line's nearest stop to each place | Report and website map                         |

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
| 111  | 13   | 1                 | 0              | 0   |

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

Requirements: Python 3.12+ and Node.js 20+.

### Backend

```bash
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt -r backend/requirements.txt

cd backend/src
uvicorn main:app --reload        # http://localhost:8000, docs at /docs
```

| Endpoint            | Method | Returns                                                                |
| ------------------- | ------ | ---------------------------------------------------------------------- |
| `/health`           | GET    | `{"status": "ok"}`                                                     |
| `/presets`          | GET    | Every preset and its places                                            |
| `/presets/{id}`     | GET    | Places, lines per place, valid pairs, saved results                    |
| `/presets/{id}/run` | POST   | Live Grover run on the ideal simulator: counts, iterations, success rate. Body: `{"shots": 256 \| 1024 \| 2048}`. Times out after 20 s |

The API numbers presets `0`–`4` (`0`, `A`, `B`, `C`, `D`).

### Frontend

```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173
```

Set `VITE_API_URL` to point at a deployed backend (default `http://localhost:8000`).

### Tests

```bash
pip install pytest
python -m pytest backend/src/tests
```

### Notebooks

| Notebook                                                                 | What it does                                                |
| ------------------------------------------------------------------------ | ----------------------------------------------------------- |
| [`bus_stop_en/line_table.ipynb`](notebooks/bus_stop_en/line_table.ipynb) | Builds the preset CSVs from the shapefile                   |
| [`classical_search.ipynb`](notebooks/classical_search.ipynb)             | Brute force and random search                               |
| [`algorithm/T3_oracle.ipynb`](notebooks/algorithm/T3_oracle.ipynb)       | Builds the oracle and checks all 64 inputs                  |
| [`algorithm/T4_grover.ipynb`](notebooks/algorithm/T4_grover.ipynb)       | Runs 0–5 Grover iterations and plots success against theory |
| [`algorithm/noise_experiment.ipynb`](notebooks/algorithm/noise_experiment.ipynb) | Compares ideal and FakeGuadalupeV2 runs at four transpilation levels |

## Results

All runs use the project code in `backend/src/algorithm/` on the five presets. There are 28 possible pairs.

| Preset | Valid pairs | Marked states (of 64) | Brute force checks | Random search, avg checks (1000 trials) | Random search, expected | Grover iterations (oracle calls) | Grover success, theory | Grover success, ideal sim (1024 shots) | Grover success, noisy |
| ------ | ----------- | --------------------- | ------------------ | --------------------------------------- | ----------------------- | -------------------------------- | ---------------------- | -------------------------------------- | --------------------- |
| **0**  | 8           | 16                    | 28                 | 3.22                                    | 3.22                    | 1                                | 100.0%                 | 100.0%                                 | Pending               |
| **A**  | 1           | 2                     | 28                 | 14.12                                   | 14.50                   | 4                                | 99.9%                  | 99.9%                                  | Pending               |
| **B**  | 2           | 4                     | 28                 | 9.34                                    | 9.67                    | 3                                | 96.1%                  | 97.1%                                  | Pending               |
| **C**  | 3           | 6                     | 28                 | 7.46                                    | 7.25                    | 2                                | 100.0%                 | 100.0%                                 | Pending               |
| **D**  | 2           | 4                     | 28                 | 9.61                                    | 9.67                    | 3                                | 96.1%                  | 95.7%                                  | Pending               |

- Random search expected checks = `(N + 1) / (M + 1)` with `N = 28` pairs and `M` valid pairs. Seed 42.
- Grover theory = `sin²((2k + 1)θ)` with `sin²θ = marked / 64` and `k` iterations. Ideal simulation on `AerSimulator`, seed 42.
- Brute force always checks all 28 pairs, so it finds every valid pair.

**What it shows:** Grover needs 1–4 oracle calls to find a valid pair with 96–100% probability. Random search needs about 3–15 checks on average, and brute force needs 28. The fewer valid pairs a preset has, the larger the gap: preset A (one valid pair) needs 4 Grover calls against about 14.5 random checks.

In T4, preset 0 also shows Grover overshooting: success is 100% at 1 iteration, drops to about 25% at 2 and 3, and comes back to 100% at 4. More iterations is not always better.

**Noisy results:** the run on `FakeGuadalupeV2` is not done yet. `backend/src/algorithm/experiments/run_experiments.py` and `backend/src/shared/data/results.json` are still empty.

## Limitations

- The bus-stop data is from 2018, so routes may have changed.
- Distances are straight lines, not walking routes.
- The circuit runs on simulators, not real quantum hardware.
- The instance is small enough for a classical computer to solve instantly. We compare the number of checks, not speed.

## Project structure

```
Q-Bus_Quantum-Project/
├── backend/
│   ├── requirements.txt          # FastAPI, Uvicorn, Qiskit, Aer, pandas
│   └── src/
│       ├── main.py               # FastAPI app and CORS
│       ├── algorithm/
│       │   ├── brute_force/      # Checks all 28 pairs
│       │   ├── random_search/    # Shuffled search, trial statistics
│       │   ├── grover/           # t3_oracle.py (oracle), grover.py (circuit + Aer run)
│       │   ├── services/         # SolverService: loads presets, runs solvers
│       │   └── experiments/      # run_experiments.py (noisy runs)
│       ├── shared/
│       │   ├── api/routes.py     # API endpoints
│       │   ├── schema/models.py  # Pydantic request/response models
│       │   └── data/             # places_*, line_table_*, line_distances_* CSVs, results.json
│       └── tests/                # pytest for brute force and Grover
├── frontend/                     # Vite + Leaflet website
│   ├── index.html
│   └── src/
│       ├── components/           # Sidebar, MapView, Compare, AlgorithmsDrawer
│       ├── core/                 # API client, config, store, settings, search logic
│       ├── data/presets.js       # Reads the backend CSVs
│       └── widgets/
├── notebooks/
│   ├── bus_stop_en/              # Shapefile and line_table.ipynb
│   ├── algorithm/                # T3_oracle.ipynb, T4_grover.ipynb
│   └── classical_search.ipynb
├── docs/
├── requirements.txt              # Notebook environment (GeoPandas, Qiskit, Jupyter)
└── README.md
```

## Team

- Eang Haysan
- Kong Visal
- Hong Layeang
- Soun Sokhunmony

Quantum Computing course, Cambodia Academy of Digital Technology (CADT)<br>
Lecturer: Ms. HENG Sovanmonynuth

## Disclosure of AI Usage
We used ChatGPT and Codex to assist with understanding research and technical concepts relevant to Q-Bus, including the Set Cover problem, Grover's search algorithm, and quantum circuits. AI tools also helped us organize literature review ideas, improve academic wording and grammar, and arrange references.

Example prompts included:
- "Please help me understand this paper."
- "Explain the main ideas in simple words."
- "Help summarize key findings."
- "Map references ordering."
- "Please help review my understanding and express it academically."

We used the responses to clarify concepts, develop and organize our own ideas, and improve the presentation of this project.

For code-related work, AI assistance was limited to explaining Qiskit and Qiskit Aer concepts, documenting the coverage and oracle workflows, suggesting tests, and improving notebook plots. We wrote the core code ourselves and reviewed, tested, and verified AI-assisted suggestions before using them.

We are the sole creators of this work and take full responsibility for its content, as outlined in CADT policies.

## References

- [Open Development Cambodia](https://opendevelopmentcambodia.net/), Phnom Penh bus-stop data, 2018.
- [Qiskit documentation](https://quantum.cloud.ibm.com/docs)
