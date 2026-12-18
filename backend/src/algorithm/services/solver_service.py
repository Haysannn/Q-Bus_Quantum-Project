"""Load preset data once and expose the project solvers to the API."""

from __future__ import annotations

import json
import math
import multiprocessing
from pathlib import Path
from typing import Any

import pandas as pd
from pandas import DataFrame

from algorithm.brute_force import brute_force
from algorithm.grover.grover import run_grover
from shared.schema.models import PlaceDetails, PresetDetails, PresetSummary, SavedResults


DATA_DIR = Path(__file__).resolve().parents[2] / "shared" / "data"
RUN_TIMEOUT_SECONDS = 20
ANSWER_STATES = 64
PRESET_FILES = {"0": "0", "1": "A", "2": "B", "3": "C", "4": "D"}

def _grover_worker(connection, line_table, places, shots, seed, iterations):
    try:
        connection.send(
            (
                "ok",
                run_grover(
                    line_table,
                    places,
                    shots=shots,
                    seed=seed,
                    iterations=iterations,
                ),
            )
        )
    except Exception as error:
        connection.send(("error", f"{type(error).__name__}: {error}"))
    finally:
        connection.close()


class UnknownPresetError(KeyError):
    """Raised when a requested preset is not loaded."""


class SolverService:
    def __init__(self, data_dir: Path = DATA_DIR) -> None:
        self._data_dir = Path(data_dir)
        self._presets: dict[str, dict[str, Any]] = {}
        self._load_presets()
        self._saved_results = self._load_results()

    def _load_presets(self) -> None:
        for preset_id, file_key in PRESET_FILES.items():
            table_path = self._data_dir / f"line_table_{file_key}.csv"
            if not table_path.is_file():
                raise FileNotFoundError(f"Missing preset line table: {table_path}")
            table = pd.read_csv(
                table_path,
                dtype={"code": "string", "line": "string"},
            )
            place_columns = [
                column for column in table.columns if column not in {"code", "line"}
            ]
            if len(place_columns) != 3:
                raise ValueError(
                    f"Preset {preset_id!r} must have exactly three place columns"
                )
            if "line" not in table.columns:
                raise ValueError(
                    f"Preset {preset_id!r} is missing the 'line' column"
                )
            lines = table["line"].astype(str).tolist()
            if len(lines) != len(set(lines)):
                raise ValueError(f"Preset {preset_id!r} has duplicate line labels")

            expected_codes = {format(value, "03b") for value in range(8)}
            if (
                "code" not in table.columns
                or len(table) != len(expected_codes)
                or set(table["code"].astype(str)) != expected_codes
            ):
                raise ValueError(
                    f"Preset {preset_id!r} must contain each 3-bit line code once"
                )

            place_path = self._data_dir / f"places_{file_key}.csv"
            if not place_path.is_file():
                raise FileNotFoundError(
                    f"Missing place details for preset {preset_id!r}: {place_path}"
                )
            place_table = pd.read_csv(place_path)
            required_place_fields = {"place", "lat", "lon"}
            if not required_place_fields.issubset(place_table.columns):
                raise ValueError(
                    f"{place_path} must contain place, lat, and lon columns"
                )
            names = place_table["place"].astype(str).tolist()
            if len(names) != len(set(names)) or set(names) != set(place_columns):
                raise ValueError(
                    f"Place names in {place_path} must match preset {preset_id!r}"
                )

            valid_pairs = brute_force(table, place_columns)
            lines_per_place = {
                place: table.loc[table[place] == 1, "line"].astype(str).tolist()
                for place in place_columns
            }
            place_details = [
                PlaceDetails(
                    name=str(row.place),
                    lat=float(row.lat),
                    lon=float(row.lon),
                )
                for row in place_table.itertuples(index=False)
            ]
            self._presets[preset_id] = {
                "table": table,
                "places": place_columns,
                "place_details": place_details,
                "lines_per_place": lines_per_place,
                "valid_pairs": [
                    f"{first} + {second}" for first, second in valid_pairs
                ],
            }

    def _load_results(self) -> dict[str, SavedResults]:
        path = self._data_dir / "results.json"
        with path.open(encoding="utf-8") as file:
            payload = json.load(file)
        if not isinstance(payload, dict) or not isinstance(
            payload.get("presets"), dict
        ):
            raise ValueError(f"{path} must contain a 'presets' object")
        return {
            preset_id: SavedResults.model_validate(results)
            for preset_id, results in payload["presets"].items()
        }

    def list_presets(self) -> list[PresetSummary]:
        return [
            PresetSummary(id=int(preset_id), places=data["places"])
            for preset_id, data in self._presets.items()
        ]

    def get_preset(self, preset_id: str) -> PresetDetails:
        data = self._get_preset_data(preset_id)
        return PresetDetails(
            id=int(preset_id),
            places=data["place_details"],
            lines_per_place=data["lines_per_place"],
            valid_pairs=data["valid_pairs"],
            results=self._saved_results.get(preset_id, SavedResults()),
        )

    def run(self, preset_id: str, shots: int, seed: int) -> dict[str, Any]:
        data = self._get_preset_data(preset_id)
        # The endpoint is deliberately in sample mode until the live Grover task is ready.
        # Keep counts valid and chart-ready, with a total equal to the requested shots.
        counts = {pair: 0 for pair in data["valid_pairs"]}
        counts["other"] = shots
        return {
            "preset": int(preset_id),
            "method": "grover-ideal-aer",
            "shots": shots,
            "seed": seed,
            "iterations": 2,
            "counts": counts,
            "valid_pairs": data["valid_pairs"],
            "success_rate": 0.0,
            "runtime_ms": 0,
            "sample": True,
        }

    def run_live(self, preset_id: str, shots: int, seed: int) -> dict[str, Any]:
        """Run the ideal simulator; available when sample mode is removed."""
        data = self._get_preset_data(preset_id)
        marked_states = 2 * len(data["valid_pairs"])
        if marked_states:
            theta = math.asin(math.sqrt(marked_states / ANSWER_STATES))
            iterations = max(0, round(math.pi / (4 * theta) - 0.5))
        else:
            iterations = 0

        parent_connection, child_connection = multiprocessing.get_context(
            "spawn"
        ).Pipe(duplex=False)
        process = multiprocessing.get_context("spawn").Process(
            target=_grover_worker,
            args=(
                child_connection,
                data["table"],
                data["places"],
                shots,
                seed,
                iterations,
            ),
        )
        process.start()
        child_connection.close()
        process.join(RUN_TIMEOUT_SECONDS)

        if process.is_alive():
            process.terminate()
            process.join()
            parent_connection.close()
            raise TimeoutError("Grover simulation exceeded the 20-second limit")

        if not parent_connection.poll():
            parent_connection.close()
            raise RuntimeError(
                f"Grover worker exited without a result (exit code {process.exitcode})"
            )
        status, result = parent_connection.recv()
        parent_connection.close()
        if status != "ok":
            raise RuntimeError(f"Grover simulation failed: {result}")
        return {
            **result,
            "preset": int(preset_id),
            "method": "grover-ideal-aer",
            "valid_pairs": data["valid_pairs"],
            "sample": False,
        }

    def _get_preset_data(self, preset_id: str) -> dict[str, Any]:
        try:
            return self._presets[preset_id]
        except KeyError as error:
            raise UnknownPresetError(preset_id) from error
