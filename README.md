<!-- DRAFT: review -->
# Meeting Intelligence

A conversational assistant for meeting transcripts: upload a transcript, get a summary, decisions, action items and risks, and ask questions that are answered with citations to the exact transcript line.

> Work in progress – full design notes coming next.

## Features

- Upload a `.txt` transcript (speaker labels and timestamps).
- Extracted insights: summary, decisions, action items (owner, due date), risks and open questions, topics.
- Chat over one meeting or all meetings; every answer cites speaker and timestamp, and a citation jumps to that line in the transcript.
- "Not found" answer when the transcripts do not contain the answer.
- Dark mode.

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router; Vitest + React Testing Library |
| Backend | Python 3.12, FastAPI, Pydantic v2; pytest, ruff |
| Embeddings | `all-MiniLM-L6-v2` (sentence-transformers, runs locally on CPU) |
| LLM | Google Gemini through `google-genai` (default model `gemini-3.5-flash-lite`) |
| Vector database | Chroma (local, persistent) |
| Storage | SQLite |

## Run locally

Requirements: Python 3.12, Node.js 20.19 or newer, and a Gemini API key from https://aistudio.google.com/.

### Backend (http://localhost:8000)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate                # macOS/Linux: source .venv/bin/activate
python -m pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements-dev.txt   # runtime + test tools (requirements.txt = runtime only)
copy .env.example .env                # macOS/Linux: cp .env.example .env
# edit .env and set GEMINI_API_KEY
python -m uvicorn app.main:app --reload
```

The server loads the embedding model at start-up (about 90 MB, downloaded the first time), then `GET /api/health` returns `ok`. Data is stored in `backend/data/`. Interactive API docs: http://localhost:8000/docs

### Frontend (http://localhost:5173)

```bash
cd frontend
npm install
copy .env.example .env                # macOS/Linux: cp .env.example .env
npm run dev
```

`.env` contains `VITE_USE_MOCK=false` and `VITE_API_URL=http://localhost:8000`. Open the app at exactly `http://localhost:5173`; the backend only allows that origin by default (`CORS_ORIGINS`).

### Mock mode

Set `VITE_USE_MOCK=true` in `frontend/.env` and restart `npm run dev` to run the UI with built-in sample data, without the backend.

## Run with Docker

Requirements: Docker with Compose, and `backend/.env` with `GEMINI_API_KEY` (copy `backend/.env.example`).

```bash
docker compose up --build
```

Open http://localhost:8080. The first build downloads PyTorch (CPU) and the embedding model, so it takes several minutes; later builds use the cache.

- `backend` (FastAPI, port 8000 inside the network only) has the embedding model baked into the image, so it works offline apart from the Gemini calls. It runs as a non-root user and reports its health at `GET /api/health`.
- `frontend` (nginx) serves the built app on port 8080, forwards `/api` to the backend and falls back to `index.html` for `/ask` and `/meetings/:id`.
- Meetings are kept in the named volume `meeting-data`, so they survive `docker compose down` and restarts. `docker compose down -v` deletes them.
- The frontend waits until the backend is healthy; the model loads at start-up, which can take about a minute.

## Evaluation

```bash
cd backend
python -m evals.run                   # retrieval and routing only: real embeddings, no LLM, no API key
python -m evals.run --answers         # also ingests the samples with Gemini and checks the answers
```

`evals/questions.jsonl` has 16 questions over the four sample meetings: specific (with the expected meeting and time range), aggregate (expected route `insights`) and unanswerable (expected "not found"). The script measures hit@1/3/5, MRR, not-found accuracy at the current `MIN_RELEVANCE`, router accuracy and retrieval latency, and writes [`docs/eval-report.md`](docs/eval-report.md). With `--answers` it also checks that the cited focus line is inside the expected range (needs `GEMINI_API_KEY`).

## Run tests

```bash
cd backend
python -m pytest                      # uses fakes: no network, no model download
python -m ruff check .
python -m ruff format --check .

cd frontend
npm run test
npm run lint
npm run build                         # also type-checks
```

Optional backend tests that use the real models: `python -m pytest -m model` (downloads MiniLM) and `python -m pytest -m llm -s` (needs `GEMINI_API_KEY`).

## Transcript format

One line per utterance: `[HH:MM:SS] Speaker: text` (or `[MM:SS]`). Lines without a timestamp continue the previous utterance. An optional first line `Title: ...` sets the meeting title; otherwise the file name is used. Only `.txt` files up to 2 MB are accepted.

```text
[00:00:08] Priya: Okay, let's get started. Today is Wednesday, December 2nd.
[00:00:41] Marcus: The miss was mostly SSO. PLAT-412 rolled over.
```

Four sample meetings are in [`samples/`](samples/): `sprint-planning.txt`, `incident-postmortem.txt`, `product-launch-sync.txt` and `mobile-app-roadmap-review.txt`. The "Try with sample meetings" button loads the first three.

## Project structure

```text
frontend/             React app
  src/app/            App and routes
  src/pages/          one file per route
  src/features/       meetings, upload, chat, insights, transcript, welcome
  src/components/     layout and ui components
  src/api/            API client, types, mock
  src/lib/            pure helpers
  Dockerfile          build, then nginx (build context is the repository root)
  nginx.conf          static files, /api proxy, SPA fallback
backend/              FastAPI app
  app/api/            HTTP routes
  app/ingest/         transcript parser and chunker
  app/rag/            embeddings, vector store, LLM, prompts, insights, ingestion, question answering
  app/db/             SQLite repository
  evals/              evaluation questions and the `python -m evals.run` script
  tests/
  Dockerfile          CPU torch, embedding model baked in, non-root user
docker-compose.yml    backend + frontend on http://localhost:8080
samples/              sample meeting transcripts
docs/decisions.md     log of technical decisions
docs/eval-report.md   evaluation results (written by the script)
CLAUDE.md             project guide and API contract
```
