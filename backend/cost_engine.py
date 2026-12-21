import json
from pathlib import Path


BASE_DIR = Path(__file__).resolve().parent.parent


def load_cost_data():
    file_path = BASE_DIR / "datasets" / "medical_costs.json"

    with open(file_path, "r", encoding="utf-8") as file:
        return json.load(file)


def estimate_cost(
    hospital,
    diagnostic_ids,
    include_medicines=True,
    include_transport=True,
    include_follow_up=False,
    treatment_id=None,
    room_category_id=None,
    budget=None
):
    data = load_cost_data()
    breakdown = []

    def add_item(name, name_hi, minimum, maximum):
        breakdown.append({
            "name": name,
            "name_hi": name_hi,
            "min_cost": round(minimum),
            "max_cost": round(maximum)
        })

    # Consultation
    add_item(
        "Consultation",
        "डॉक्टर परामर्श",
        hospital["min_fee"],
        hospital["max_fee"]
    )

    # User-selected diagnostic tests
    diagnostics = {
        test["id"]: test
        for test in data["diagnostics"]
    }

    for test_id in dict.fromkeys(diagnostic_ids):
        if test_id not in diagnostics:
            raise ValueError(f"Unknown diagnostic: {test_id}")

        test = diagnostics[test_id]

        add_item(
            test["name"],
            test["name_hi"],
            test["min_cost"],
            test["max_cost"]
        )
            # Optional doctor-advised treatment
    if treatment_id:
        treatments = {
            treatment["id"]: treatment
            for treatment in data["treatments"]
        }

        if treatment_id not in treatments:
            raise ValueError(f"Unknown treatment: {treatment_id}")

        treatment = treatments[treatment_id]

        add_item(
            treatment["name"],
            treatment["name_hi"],
            treatment["min_cost"],
            treatment["max_cost"]
        )

    # Optional room category, priced per day
    if room_category_id:
        room_categories = {
            room["id"]: room
            for room in data["room_categories"]
        }

        if room_category_id not in room_categories:
            raise ValueError(
                f"Unknown room category: {room_category_id}"
            )

        room = room_categories[room_category_id]

        add_item(
            room["name"],
            room["name_hi"],
            room["min_cost"],
            room["max_cost"]
        )

    expenses = data["additional_expenses"]
    

    # Optional medicine allowance
    if include_medicines:
        medicine = expenses["medicines"]

        add_item(
            "Medicine allowance",
            "दवाइयों का अनुमानित खर्च",
            medicine["min_cost"],
            medicine["max_cost"]
        )

    # Round-trip transportation
    if include_transport:
        distance = hospital["distance_km"] * 2
        transport = expenses["transport_per_km"]

        add_item(
            "Round-trip transportation",
            "आने-जाने का खर्च",
            distance * transport["min_cost"],
            distance * transport["max_cost"]
        )

    # Optional follow-up
    if include_follow_up:
        follow_up = expenses["follow_up"]

        add_item(
            "Follow-up consultation",
            "दोबारा परामर्श",
            follow_up["min_cost"],
            follow_up["max_cost"]
        )

    total_min = sum(item["min_cost"] for item in breakdown)
    total_max = sum(item["max_cost"] for item in breakdown)

    budget_status = None

    if budget is not None:
        if total_max <= budget:
            budget_status = "within_budget"
        elif total_min <= budget:
            budget_status = "possibly_within_budget"
        else:
            budget_status = "over_budget"

    return {
        "hospital_id": hospital["id"],
        "hospital_name": hospital["name"],
        "hospital_name_hi": hospital["name_hi"],
        "currency": "INR",
        "breakdown": breakdown,
        "total_min": total_min,
        "total_max": total_max,
        "estimated_average": round((total_min + total_max) / 2),
        "budget": budget,
        "budget_status": budget_status,
        "confidence": "low",
        "confidence_reason": "Based on synthetic demonstration data",
        "source": data["source"],
        "hospital_source": hospital.get("source", "Unknown"),
        "disclaimer": data["disclaimer"]
    }
