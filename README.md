# CareKhoj
## Live Demo

- **Live application:** https://care-khoj.vercel.app
- **Backend API:** https://carekhoj-api.onrender.com
- **API documentation:** https://carekhoj-api.onrender.com/docs

> The Render free backend may take a short time to wake after inactivity.
## Live Demo

- **Live application:** https://care-khoj.vercel.app
- **Backend API:** https://carekhoj-api.onrender.com
- **API documentation:** https://carekhoj-api.onrender.com/docs

> The Render free backend may take a short time to wake after inactivity.

> Find Care, Compare Costs

CareKhoj is an AI-powered healthcare navigation and medical cost-planning platform designed for people in India, with a focus on improving access to understandable healthcare information in Tier 2 and Tier 3 cities.

It helps users discover hospitals, estimate indicative outpatient costs, compare care options, receive safe healthcare navigation guidance, and plan a healthcare budget.

## Features

### AI Healthcare Navigation Assistant

- Supports English, Hindi, and Hinglish conversations
- Suggests an appropriate medical specialty for general symptom-based questions
- Gives clear healthcare navigation guidance
- Does not provide diagnoses, prescriptions, or treatment plans
- Detects selected emergency phrases and advises immediate emergency help through India’s 112 service

### Hospital Discovery

- Browse sample hospitals in Jaipur
- Filter by specialty
- Filter facilities that are currently open
- View hospital ratings, distance, consultation fees, and specialties
- Save favourite hospitals in the browser

### Medical Cost Estimator

- Select a hospital and doctor-advised diagnostic tests
- Includes optional medicine allowance, transportation, and follow-up expenses
- Shows a detailed minimum, maximum, and average cost estimate
- Checks whether the estimate is within a selected budget
- Provides English and Hindi support

### Hospital Comparison

- Compare two or three hospitals
- Compare consultation fees, distance, ratings, estimated total expenses, and budget compatibility
- Highlights the lowest estimated cost
- Supports English and Hindi

### My Care Plan

- Set a healthcare budget
- Add planned healthcare expenses
- Track total planned spending and remaining budget
- Saves plan data in browser local storage

## Responsible AI and Safety

CareKhoj is designed for healthcare navigation only.

- It does not diagnose medical conditions.
- It does not prescribe medicines or treatment.
- It does not replace qualified healthcare professionals.
- Users with urgent symptoms should seek immediate in-person medical help.
- Cost estimates are indicative and based on synthetic demonstration data.
- Lower estimated cost does not indicate better medical care.

## Technology Stack

| Area | Technology |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS |
| Backend | FastAPI, Python |
| AI Assistant | Groq API with OpenAI GPT-OSS 20B |
| Cost Engine | Rule-based Python affordability engine |
| Data | JSON synthetic demonstration datasets |
| Icons | Lucide React |
| Persistence | Browser local storage |
| Version Control | Git and GitHub |

## Project Structure

```text
CareKhoj/
├── backend/
│   ├── ai_engine.py
│   ├── cost_engine.py
│   ├── hospitals.json
│   ├── main.py
│   └── requirements.txt
├── datasets/
│   └── medical_costs.json
├── frontend/
│   └── src/
│       ├── app/
│       │   └── page.tsx
│       └── components/
│           ├── CostEstimator.tsx
│           ├── HospitalComparison.tsx
│           └── MyPlan.tsx
├── .env.example
└── README.md