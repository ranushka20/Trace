# TRACE

**TRACE — API Intelligence Workspace** is a developer-first API debugging, schema drift analysis, performance monitoring, and ML anomaly detection workbench.

---

## Project Overview

Modern backend teams debug endpoints in one tool, monitor latency regressions in another, and discover breaking API payload changes only after clients fail. **TRACE** unifies live HTTP request testing, response inspection, structural JSON schema intelligence, real-time performance telemetry, and Scikit-learn Isolation Forest latency anomaly detection into a single quiet, dark-themed developer workspace.

---

## Problem Statement

Conventional API clients execute requests in isolation: they do not track how a response payload's structure evolves over time, nor do they learn an endpoint's normal latency profile to flag silent performance regressions. Meanwhile, generic observability dashboards lack an interactive editor to reproduce, inspect, and iterate on requests. TRACE bridges this gap by pairing an editor-first HTTP workbench with automated schema comparison and ML-powered latency anomaly detection backed by PostgreSQL.

---

## Key Features

- **API Request Builder**: Supports `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, and `OPTIONS` with query parameters, custom headers, JSON/raw/form bodies, Bearer/API-Key/Basic auth, configurable timeouts, and redirect controls.
- **Response Inspector**: Syntax-highlighted pretty JSON and raw views, in-response text search with live match counts, response headers table, TTFB and total duration metrics, payload size, and copy-to-clipboard.
- **API Schema Intelligence**: Automatically extracts and persists JSON response structures in PostgreSQL, compares incoming responses against the endpoint's baseline schema, detects added, removed, and type-changed fields, and highlights breaking changes.
- **API Performance Monitoring**: Tracks historical response times, computes average, min, max, and P95 latency alongside success/failure rates, and visualizes latency trends using interactive SVG charts.
- **ML Anomaly Detection (Isolation Forest)**: Python FastAPI + Scikit-learn service evaluates latency, TTFB, payload size, and status class via `StandardScaler` + `IsolationForest`, returning anomaly predictions and normalized severity scores while gracefully reporting insufficient training data (`< 8` historical runs).
- **Collections & Request History**: Organize endpoints into collections, persist definitions and execution records in PostgreSQL, filter history, inspect historical payloads, and reopen saved requests directly in the editor.
- **Workspace Dashboard**: Real PostgreSQL-backed telemetry summarizing total, successful, and failed requests, average latency, detected anomalies, schema changes, and recent execution trends.
- **Security Controls**: Outbound HTTP proxy enforces SSRF validation (blocking `localhost`, loopback/private IPs, DNS-rebound private targets, and cloud metadata endpoints by default), response byte caps, request timeouts, and automatic secret/header redaction.

---

## Technology Stack

- **Frontend**: React 19, Vite 6, TypeScript, modular custom CSS, Lucide icons
- **Backend**: Node.js, Express 5, TypeScript, Zod, Helmet, CORS
- **Database**: PostgreSQL + Prisma ORM (`@prisma/client`)
- **Machine Learning**: Python, FastAPI, Uvicorn, Scikit-learn (`IsolationForest`), NumPy, Pydantic
- **Testing**: Vitest (`backend`), Pytest (`ml`), TypeScript (`tsc`)

---

## System Architecture

```text
┌─────────────────────────┐      /api/* (Vite proxy)      ┌──────────────────────────────┐
│  React + Vite Frontend  │ ────────────────────────────► │  Node.js + Express Backend   │
│  (http://localhost:5173)│ ◄──────────────────────────── │  (http://localhost:4000)     │
└─────────────────────────┘                               └──────┬───────────────┬───────┘
                                                                 │               │
                                             Prisma ORM          │               │ HTTP (JSON)
                                                                 ▼               ▼
                                                       ┌──────────────┐  ┌───────────────────────┐
                                                       │  PostgreSQL  │  │ FastAPI + Scikit-learn│
                                                       │ (Port 5432)  │  │ (http://127.0.0.1:8001│
                                                       └──────────────┘  └───────────────────────┘
```

1. **Frontend (`frontend/`)** provides the editor-first UI and communicates with Express over `/api/*`.
2. **Backend (`backend/`)** validates requests with Zod, persists workspace entities in **PostgreSQL** via Prisma, executes outbound HTTP traffic safely through the SSRF-guarded proxy, computes JSON schema diffs, and calls **FastAPI** for anomaly scoring.
3. **ML Service (`ml/`)** scales historical latency features and runs Scikit-learn `IsolationForest` predictions.

---

## Installation Instructions

### Prerequisites

- **Node.js** `>= 20` and **npm** `>= 10`
- **Python** `>= 3.11` with `pip` and `venv`
- **PostgreSQL 15+** (local installation, `docker compose up -d postgres`, or Prisma local dev server `npx --prefix backend prisma dev`)

### Install Dependencies

```bash
# 1. Frontend
npm --prefix frontend install

# 2. Backend
npm --prefix backend install

# 3. Python ML Service
python -m venv ml/.venv
# Windows PowerShell:
.\ml\.venv\Scripts\pip.exe install -r ml\requirements.txt
# macOS / Linux:
# ./ml/.venv/bin/pip install -r ml/requirements.txt
```

---

## Environment Configuration

Copy `.env.example` to `.env` in the workspace root (and `backend/.env` if running Prisma CLI directly inside `backend/`):

```bash
cp .env.example .env
```

Key environment variables (see [`.env.example`](.env.example)):
- `DATABASE_URL`: PostgreSQL connection string (append `&pgbouncer=true` when using `prisma dev`).
- `PORT`: Express backend port (default `4000`).
- `CORS_ORIGIN`: Allowed frontend origin (default `http://localhost:5173`).
- `REQUEST_TIMEOUT_MS`: Outbound HTTP timeout in ms (default `15000`).
- `MAX_RESPONSE_BYTES`: Max response size read by proxy (default `5242880`).
- `ALLOW_LOCAL_TARGETS`: Keep `false` by default for SSRF protection; set `true` only for explicit local API debugging.
- `ML_SERVICE_URL`: FastAPI ML service URL (default `http://127.0.0.1:8001`).

### Database Setup & Migrations

Start PostgreSQL using either Docker Compose or Prisma local dev:

```bash
# Option A: Docker Compose
docker compose up -d postgres

# Option B: Built-in Prisma local PostgreSQL
npx --prefix backend prisma dev -n trace -P 5432 --shadow-db-port 5433
```

Generate the Prisma client, apply migrations, and optionally seed starter endpoints:

```bash
npm --prefix backend run db:generate
npm --prefix backend run db:migrate
npm --prefix backend run db:seed
```

---

## How to Run the Application

Start the three services in separate terminals from the project root:

```bash
# Terminal 1 — Python ML Service (Port 8001)
.\ml\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir ml --host 127.0.0.1 --port 8001

# Terminal 2 — Express Backend (Port 4000)
npm run dev:backend

# Terminal 3 — React + Vite Frontend (Port 5173)
npm run dev:frontend
```

Open `http://localhost:5173` in your browser.

### Running Tests & Builds

```bash
npm run typecheck
npm run test:backend
npm run test:ml
npm run build
```

---

## Screenshots

> Screenshots will be added here after capturing final workspace views.

- **Workspace Dashboard** — *Placeholder: telemetry summary strip, SVG latency trend chart, recent activity, and anomaly/schema feed*
- **Request Workbench & Response Inspector** — *Placeholder: split editor, syntax-highlighted JSON response, in-response search, and schema diff tab*
- **Trace Intelligence** — *Placeholder: Isolation Forest anomaly scores, performance percentiles, and structural schema comparison*
- **Collections & Request History** — *Placeholder: endpoint tree explorer and chronological PostgreSQL execution log*

---

## Future Improvements

- Environment variable profiles (`Development`, `Staging`, `Production`) with `{{variable}}` interpolation in URLs, headers, and bodies
- OpenAPI / Swagger and Postman collection import & export
- Scheduled background endpoint monitoring probes and webhook alerting for breaking schema drift or latency anomalies
- Multi-user workspace authentication and team shared collections
- GraphQL and WebSocket debugging support
