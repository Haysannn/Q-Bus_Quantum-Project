import secrets

from fastapi import APIRouter, Depends, HTTPException, Request

from algorithm.services.solver_service import SolverService, UnknownPresetError
from shared.schema.models import (
    HealthResponse,
    PresetDetails,
    PresetSummary,
    RunRequest,
    RunResponse,
)


router = APIRouter()


def get_solver_service(request: Request) -> SolverService:
    service = getattr(request.app.state, "solver_service", None)
    if service is None:
        raise HTTPException(status_code=503, detail="Solver service is not ready")
    return service


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.get("/presets", response_model=list[PresetSummary])
def list_presets(
    service: SolverService = Depends(get_solver_service),
) -> list[PresetSummary]:
    return service.list_presets()


@router.get("/presets/{preset_id}", response_model=PresetDetails)
def get_preset(
    preset_id: int,
    service: SolverService = Depends(get_solver_service),
) -> PresetDetails:
    try:
        return service.get_preset(str(preset_id))
    except UnknownPresetError as error:
        raise HTTPException(
            status_code=404,
            detail=f"Unknown preset: {preset_id}",
        ) from error


@router.post("/presets/{preset_id}/run", response_model=RunResponse)
def run_preset(
    preset_id: int,
    run_request: RunRequest,
    service: SolverService = Depends(get_solver_service),
) -> RunResponse:
    seed = secrets.randbelow(2**32)
    try:
        result = service.run(str(preset_id), run_request.shots, seed)
    except UnknownPresetError as error:
        raise HTTPException(
            status_code=404,
            detail=f"Unknown preset: {preset_id}",
        ) from error
    except TimeoutError as error:
        raise HTTPException(status_code=504, detail=str(error)) from error
    except RuntimeError as error:
        raise HTTPException(
            status_code=500,
            detail=f"Grover simulation failed: {error}",
        ) from error
    return RunResponse(**result)
