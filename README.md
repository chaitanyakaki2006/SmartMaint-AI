# SmartMaint AI — Intelligent Digital Twin & Decision Intelligence

An industrial digital twin, predictive maintenance, spare-parts optimization, and decision-intelligence platform built with **FastAPI**, **Scikit-learn**, **SHAP**, **NetworkX**, **React**, **TypeScript**, **Tailwind CSS**, and **Recharts**.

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

## Implemented Capabilities (Phases 1–3)
- **Phase 1 (Core Digital Twin & Simulator)**: Executive Command Center, 2D SVG Factory Digital Twin with directed dependency propagation and WIP buffers, What-If Breakdown Simulator, and Spare-Parts Inventory Matrix.
- **Phase 2 (Intelligence Layer)**: Held-out Random Forest evaluation (Precision, Recall, F1, ROC-AUC, Confusion Matrix) + SHAP local explanations, 7/15/30-day Spare-Parts Demand Forecasting (Baseline vs. ML MAE comparison), Explainable Maintenance Priority Planner, Grounded AI Operations Assistant, and Analytics with CSV exports.
- **Phase 3 (Advanced Digital Twin & Decision Intelligence)**:
  - **Advanced Animated Digital Twin**: Live material flow particles, `Healthy / Warning / Critical / Offline / Recovering` visual states, utilization %, and failure-propagation / recovery-transition modes.
  - **Preventive vs. Reactive Maintenance Simulator**: Planned vs. emergency downtime, production impact, spare-parts usage, and illustrative cost savings.
  - **Multi-Scenario What-If Comparison**: Side-by-side single and simultaneous multi-machine failure simulation.
  - **Intelligent Recovery Recommendation Engine**: Ranked recovery actions with transparent selection rationale and expected impact.
  - **Hackathon Guided Demo Mode**: 9-step interactive judge walkthrough centered on `M-103` Assembly Robot backed by live API outputs.

## Important Limitations
This is a hackathon demonstration using deterministic synthetic data (`seed=7`, `seed=19`, `seed=23`). Failure risk scores, forecasted demand, and preventive-vs-reactive cost estimates are illustrative outputs from synthetic rules and are not industrially validated or an operational safety system.
