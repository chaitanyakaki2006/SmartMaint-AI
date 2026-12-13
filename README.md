# SmartMaint AI — Phase 1

An industrial digital twin and what-if breakdown simulator built with **FastAPI**, **Scikit-learn**, **NetworkX**, **React**, **TypeScript**, **Tailwind CSS**, and **Recharts**.

## Run Backend (Windows PowerShell)
```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs

## Run Frontend (Second Terminal)
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173 (Vite proxies `/api` requests to `http://127.0.0.1:8000`).

## Run Automated Tests & Build
```powershell
# Backend unit & API integration tests
cd backend
python -m pytest -v

# Frontend TypeScript check & production build
cd frontend
npm run build
```

## Phase 1 Capabilities
- **Executive Command Center**: Real-time plant KPIs, critical machine alerts, inventory shortage indicators, and recent maintenance events.
- **Interactive 2D SVG Digital Twin**: Two production lines (`Line A` and `Line B`) with directed dependency edges, WIP buffer hours, and clickable machine telemetry inspection (`M-101` through `M-104`).
- **What-If Breakdown Simulator**: Simulates failure day, downtime duration, and spare-part stock overrides; computes direct + downstream cascade losses, disrupted stages, and before-vs-after output comparisons.

## Important Limitations
This is a hackathon demonstration using deterministic synthetic data (`seed=7`). Failure risk scores come from a `RandomForestClassifier` trained on synthetic rules and are not calibrated real-world probabilities or an operational safety system.
