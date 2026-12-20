import json
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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
def get_hospitals():
    file_path = Path(__file__).parent / "hospitals.json"

    with open(file_path, "r", encoding="utf-8") as file:
        hospitals = json.load(file)

    return {
        "success": True,
        "total": len(hospitals),
        "hospitals": hospitals
    }