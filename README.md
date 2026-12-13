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

Presets selection group will be added once we start our projects.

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

TBA

## Tools

- **Python** and **Google Colab**: Code & testing environment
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
