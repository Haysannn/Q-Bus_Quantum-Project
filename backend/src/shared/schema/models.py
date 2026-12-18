from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok"]


class PresetSummary(BaseModel):
    id: int
    places: list[str]


class PlaceDetails(BaseModel):
    name: str
    lat: float
    lon: float


class SavedResults(BaseModel):
    brute_force_checks: int | None = None
    random_search_average_checks: float | None = None
    grover_ideal_success_rate: float | None = None
    grover_noisy_success_rate: float | None = None


class PresetDetails(BaseModel):
    id: int
    places: list[PlaceDetails]
    lines_per_place: dict[str, list[str]]
    valid_pairs: list[str]
    results: SavedResults


class RunRequest(BaseModel):
    shots: Literal[256, 1024, 2048] = 1024


class RunResponse(BaseModel):
    preset: int
    method: Literal["grover-ideal-aer"]
    shots: int
    seed: int
    iterations: int
    counts: dict[str, int]
    valid_pairs: list[str]
    success_rate: float
    runtime_ms: float
    sample: bool
