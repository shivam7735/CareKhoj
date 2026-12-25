# CareKhoj

**Bilingual healthcare discovery and cost-planning prototype for Bhopal.**

CareKhoj helps people discover nearby care options, compare estimated costs, and build a simple healthcare budget plan. It is designed to make early healthcare decisions easier to understand in both English and Hindi.

## Live demo

- Frontend: https://care-khoj.vercel.app
- API: https://carekhoj-api.onrender.com
- API health check: https://carekhoj-api.onrender.com/health

## Key features

- English and Hindi interface
- Hospital discovery with search, speciality, availability, saved-only, and sorting filters
- Hospital cards with consultation-fee range, rating, distance, availability, and details
- Smooth navigation to hospital details, estimates, and comparison results
- Healthcare cost estimator with:
  - Consultation fee
  - Diagnostic tests
  - Doctor-advised treatment options
  - Room category cost per day
  - Medicines, transport, and follow-up options
  - Budget guidance: within budget, possibly within budget, or above budget
- Compare 2–3 hospitals for the same care scenario
- Recommended lower-estimate option with distance and availability context
- My Care Plan for local budget tracking and planned expenses
- Transparent cost breakdowns and synthetic-data disclaimer

## Important data notice

CareKhoj is a working prototype that uses **synthetic demonstration data** for hospitals and medical-cost estimates.

All figures are indicative only. They are not hospital quotations or medical advice. Actual treatment costs may vary.

## Tech stack

### Frontend

- Next.js
- TypeScript
- Tailwind CSS
- Lucide React icons

### Backend

- Python
- FastAPI
- Uvicorn
- Pydantic

## Run locally

### 1. Start the backend

```bash
cd CareKhoj
source .venv/bin/activate
uvicorn backend.main:app --reload --port 8002
```

The backend will run at:

```text
http://127.0.0.1:8002
```

### 2. Start the frontend

In a second terminal:

```bash
cd CareKhoj/frontend
```

Create or update `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://127.0.0.1:8002
```

Then run:

```bash
npm install
npm run dev
```

Open the local URL shown by Next.js, usually:

```text
http://localhost:3000
```

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check backend status |
| GET | `/hospitals` | List and filter hospitals |
| GET | `/diagnostics` | Get diagnostics, treatments, room categories, and cost data |
| POST | `/estimate` | Create a healthcare cost estimate |
| POST | `/compare` | Compare estimated costs across 2–3 hospitals |

## Demo flow

1. Search or filter hospitals in Bhopal.
2. Open hospital details and save a hospital.
3. Create a cost estimate using diagnostics, treatment, room category, and budget.
4. Switch between English and Hindi to show bilingual support.
5. Compare two hospitals for the same care requirements.
6. Add a planned expense in My Care Plan.

## Project goal

CareKhoj demonstrates how a simple, transparent digital tool can help people understand healthcare choices and estimated expenses before visiting a hospital.
