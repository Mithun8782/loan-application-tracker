# Loan Application Tracker (P77)

## Requirements

- Node.js 18+ and npm
- Python 3.10+
- PostgreSQL is optional; the backend uses SQLite by default

## Install dependencies

Run from the project root:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cd ../frontend
npm install
```

To use PostgreSQL instead of the default SQLite database, install its optional
driver inside the backend virtual environment:

```bash
cd backend
source .venv/bin/activate
python -m pip install -r requirements-postgres.txt
```

## Start locally

Start the backend in one terminal:

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload
```

The API is at <http://127.0.0.1:8000>, the health endpoint is
<http://127.0.0.1:8000/health>, and interactive API docs are at
<http://127.0.0.1:8000/docs>.

Start the frontend in a second terminal:

```bash
cd frontend
npm run dev
```

Open the Vite URL printed in the terminal (normally
<http://127.0.0.1:5173>). Vite proxies `/api` and `/health` to the backend.

## Database selection

SQLite is the default and creates `backend/loan_tracker.db` automatically.
To connect to PostgreSQL, first install `requirements-postgres.txt`, then set
`DATABASE_URL` before starting Uvicorn. For example:

```bash
cd backend
source .venv/bin/activate
export DATABASE_URL='postgresql+psycopg://postgres:postgres@localhost:5432/loan_tracker'
uvicorn app.main:app --reload
```

The configured database must exist and be reachable. If PostgreSQL is not
running, leave `DATABASE_URL` unset to use SQLite.

## Sample data

The backend creates representative Applicant and Loan Officer records as
applications, document checklist items, approval history, and an approved
loan's amortization schedule on first startup. Applicants can submit a new
application; the Loan Officer demo view can advance stages or reject with a
remark. The UI role switch is a demo view, not an access-control boundary.
See [SPEC.md](./SPEC.md) for entities, workflow stages, and the EMI formula.

Run the workflow unit tests from the backend directory:

```bash
python -m unittest discover -s tests -v
```
