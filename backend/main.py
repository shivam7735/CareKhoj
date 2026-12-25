import os
import json
from pathlib import Path
from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi import HTTPException
from pydantic import BaseModel, Field
from backend.cost_engine import estimate_cost
from backend.ai_engine import get_assistant_response
from backend.ai_engine import evaluate_report

app = FastAPI(
    title="CareKhoj API",
    description="Healthcare discovery and cost estimation platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGIN",
        "http://localhost:3000,http://localhost:3001"
    ).split(",")
    if origin.strip()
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
    open_now: bool = False,
    government_only: bool = False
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
    if government_only:
        hospitals = [hospital for hospital in hospitals if hospital.get("is_government", False)]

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
    treatment_id: str | None = None
    room_category_id: str | None = None
    budget: int | None = Field(default=None, ge=0)

class AssistantRequest(BaseModel):
        message: str = Field(min_length=1, max_length=1000)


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
        "treatments": data["treatments"],
"room_categories": data["room_categories"],
        "treatments": data["treatments"],
"room_categories": data["room_categories"],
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
treatment_id=request.treatment_id,
room_category_id=request.room_category_id,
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

class HospitalComparisonRequest(BaseModel):
    hospital_ids: list[int] = Field(
        min_length=2,
        max_length=3
    )
    diagnostic_ids: list[str] = Field(default_factory=list)
    include_medicines: bool = True
    include_transport: bool = True
    include_follow_up: bool = False
    treatment_id: str | None = None
    room_category_id: str | None = None
    budget: int | None = Field(default=None, ge=0)

@app.post("/compare")
def compare_hospitals(request: HospitalComparisonRequest):

    if len(set(request.hospital_ids)) != len(request.hospital_ids):
        raise HTTPException(
            status_code=400,
            detail="Select different hospitals for comparison"
        )

    file_path = Path(__file__).parent / "hospitals.json"

    with open(file_path, "r", encoding="utf-8") as file:
        hospitals = json.load(file)

    hospital_lookup = {
        hospital["id"]: hospital
        for hospital in hospitals
    }

    comparisons = []

    for hospital_id in request.hospital_ids:

        hospital = hospital_lookup.get(hospital_id)

        if hospital is None:
            raise HTTPException(
                status_code=404,
                detail=f"Hospital not found: {hospital_id}"
            )

        try:
            result = estimate_cost(
                hospital=hospital,
                diagnostic_ids=request.diagnostic_ids,
                include_medicines=request.include_medicines,
                include_transport=request.include_transport,
                include_follow_up=request.include_follow_up,
                treatment_id=request.treatment_id,
room_category_id=request.room_category_id,

                budget=request.budget
            )

        except ValueError as error:
            raise HTTPException(
                status_code=400,
                detail=str(error)
            )

        comparisons.append({
            "hospital": hospital,
            "estimate": result
        })

    comparisons.sort(
        key=lambda item: item["estimate"]["estimated_average"]
    )

    return {
        "success": True,
        "total": len(comparisons),
        "comparisons": comparisons,
        "source": "Synthetic demonstration data",
        "disclaimer": (
            "Cost comparisons are indicative only. "
            "Actual medical expenses may vary. "
            "Lower estimated cost does not indicate better medical care."
        )
    }

@app.post("/assistant")
def ask_assistant(request: AssistantRequest):
    try:
        result = get_assistant_response(request.message)

        return {
            "success": True,
            **result,
        }

    except RuntimeError as error:
        import logging
        logging.exception("CareKhoj AI assistant failed")

        raise HTTPException(
            status_code=503,
            detail=str(error)
        )


@app.post("/report-evaluator")
async def report_evaluator(file: UploadFile = File(...)):
    """Explain a lab report without diagnosing or prescribing."""
    allowed = {
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/webp",
    }
    if file.content_type not in allowed:
        raise HTTPException(status_code=400, detail="Upload a PDF, JPG, PNG, or WEBP report.")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Report must be smaller than 10 MB.")

    try:
        result = evaluate_report(content, file.content_type)
        return {"success": True, **result}
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error))
