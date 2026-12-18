"""FastAPI application entry point (run from backend/src with uvicorn main:app)."""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from algorithm.services.solver_service import SolverService
from shared.api.routes import router


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.solver_service = SolverService()
    yield


app = FastAPI(title="Q-Bus API", version="1.0.0", lifespan=lifespan)
allowed_origins = [
    "http://localhost:3000",
    "http://localhost:5173",
    os.getenv("QBUS_VERCEL_ORIGIN", "https://q-bus-quantum-project.vercel.app"),
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(router)
