# SmartMaint AI — Intelligent Digital Twin & Decision Intelligence

An industrial digital twin, predictive maintenance, spare-parts optimization, and decision-intelligence platform built with **FastAPI**, **SQLAlchemy**, **MySQL 8.0**, **Scikit-learn**, **SHAP**, **NetworkX**, **React**, **TypeScript**, **Tailwind CSS**, and **Recharts**.

---

## MySQL Database Setup (Phase 4)

1. **Install & Start MySQL 8.0** (ensure MySQL Server is listening on `127.0.0.1:3306`).
2. **Create the Database**:
   ```sql
   CREATE DATABASE IF NOT EXISTS smartmaint_ai CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. **Configure Environment Variables**:
   Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials:
   ```powershell
   cd backend
   Copy-Item .env.example .env
   ```
   Edit `backend/.env`:
   ```env
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password_here
   DB_NAME=smartmaint_ai
   ```
   *(Never commit `.env` to Git; it is listed in `.gitignore`.)*
4. **Seed Synthetic Demonstration Data (Idempotent)**:
   ```powershell
   cd backend
   python -m app.seed
   ```
   Running `python -m app.seed` multiple times will not create duplicate records.

---

## Run Backend & Frontend (Windows PowerShell)

**Terminal 1 — Backend:**
```powershell
cd C:\Users\Asus\Downloads\SmartMaint_AI_Starter\smartmaint-ai\backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs

**Terminal 2 — Frontend:**
```powershell
cd C:\Users\Asus\Downloads\SmartMaint_AI_Starter\smartmaint-ai\frontend
npm install
npm run dev
```
Open http://localhost:5173 (Vite proxies `/api` requests to `http://127.0.0.1:8000`).

---

## Run Automated Tests & Production Build
```powershell
# Backend unit, ML, simulation, and database tests
cd backend
python -m pytest -v

# Frontend TypeScript check & Vite production build
cd frontend
npm run build
```

---

## Implemented Capabilities (Phases 1–4)
- **Phase 1**: Executive Command Center, 2D SVG Digital Twin with directed dependency propagation and WIP buffers, What-If Breakdown Simulator, Spare-Parts Inventory Matrix.
- **Phase 2**: Held-out Random Forest evaluation (Precision, Recall, F1, ROC-AUC, Confusion Matrix) + SHAP explanations, 7/15/30-day Spare-Parts Demand Forecasting, Explainable Maintenance Priority Planner, Grounded AI Operations Assistant, Analytics & CSV Exports.
- **Phase 3**: Animated Digital Twin flow & failure/recovery transitions, Preventive vs. Reactive Maintenance Strategy comparison, Multi-Scenario What-If Comparison (including simultaneous failures), Intelligent Recovery Engine, and 9-step Hackathon Guided Demo Mode.
- **Phase 4**: Persistent MySQL 8.0 + SQLAlchemy ORM storage for machines, dependencies, sensor readings, spare parts, inventory transactions, maintenance records, and simulation history.

## Important Limitations
All sensor telemetry, failure labels (`seed=7`), consumption history (`seed=19`), and cost multipliers are **deterministic synthetic demonstration assumptions**, not calibrated real-world factory actuals or an operational safety system.
