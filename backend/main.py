import json
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import HTTPException
from pydantic import BaseModel, Field
from backend.cost_engine import estimate_cost

app = FastAPI(
    title="CareKhoj API",
    description="Healthcare discovery and cost estimation platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001"
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Welcome to CareKhoj API",
        "status": "running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "CareKhoj Backend"
    }

@app.get("/hospitals")
def get_hospitals(
    speciality: str | None = None,
    open_now: bool = False
):
    file_path = Path(__file__).parent / "hospitals.json"

    with open(file_path, "r", encoding="utf-8") as file:
        hospitals = json.load(file)
        if speciality and speciality.strip():
         hospitals = [
            hospital
            for hospital in hospitals
            if any(
                speciality.strip().lower() == s.lower()
                for s in hospital["specialities"]
            )
        ]
    if open_now:
        hospitals = [
            hospital
            for hospital in hospitals
            if hospital["is_open"]
        ]

    return {
        "success": True,
        "total": len(hospitals),
        "hospitals": hospitals
    }
class CostEstimateRequest(BaseModel):
    hospital_id: int
    diagnostic_ids: list[str] = Field(default_factory=list)
    include_medicines: bool = True
    include_transport: bool = True
    include_follow_up: bool = False
    budget: int | None = Field(default=None, ge=0)


@app.get("/diagnostics")
def get_diagnostics():
    file_path = (
        Path(__file__).resolve().parent.parent
        / "datasets"
        / "medical_costs.json"
    )

    with open(file_path, "r", encoding="utf-8") as file:
        data = json.load(file)

    return {
        "success": True,
        "diagnostics": data["diagnostics"],
        "source": data["source"],
        "disclaimer": data["disclaimer"]
    }


@app.post("/estimate")
def create_estimate(request: CostEstimateRequest):
    file_path = Path(__file__).parent / "hospitals.json"

    with open(file_path, "r", encoding="utf-8") as file:
        hospitals = json.load(file)

    hospital = next(
        (
            hospital
            for hospital in hospitals
            if hospital["id"] == request.hospital_id
        ),
        None
    )

    if hospital is None:
        raise HTTPException(
            status_code=404,
            detail="Hospital not found"
        )

    try:
        result = estimate_cost(
            hospital=hospital,
            diagnostic_ids=request.diagnostic_ids,
            include_medicines=request.include_medicines,
            include_transport=request.include_transport,
            include_follow_up=request.include_follow_up,
            budget=request.budget
        )

        return {
            "success": True,
            "estimate": result
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )