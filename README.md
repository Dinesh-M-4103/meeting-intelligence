# meeting-intelligence

<!-- DRAFT: review -->
## Run locally

You need Python 3.12, Node 20+ and a Gemini API key (free tier, from https://aistudio.google.com/).

### Backend (http://localhost:8000)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate      macOS/Linux: source .venv/bin/activate
python -m pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu
python -m pip install -r requirements.txt
cp .env.example .env          # then set GEMINI_API_KEY (and GEMINI_MODEL if you want another model)
python -m uvicorn app.main:app --reload
```

On start-up the server loads the embedding model (about 90 MB, downloaded from Hugging Face the
first time) and then serves `GET /api/health`. Meetings are stored in `backend/data/`.

Checks: `python -m pytest` · `python -m ruff check .` · `python -m ruff format .`
Optional tests that use the real models (need the key and a network): `python -m pytest -m model`
and `python -m pytest -m llm -s`.

### Frontend (http://localhost:5173)

```bash
cd frontend
npm install
cp .env.example .env          # VITE_USE_MOCK=false uses the real backend, true uses built-in sample data
npm run dev
```

Checks: `npm run lint` · `npm run test` · `npm run build`

### Try it

Open http://localhost:5173, upload a transcript from `samples/` (a `.txt` file with lines like
`[00:01:23] Speaker: text`), then ask a question such as "What was decided?" or "Who owns PLAT-412?".

### API

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | readiness: model loaded, database reachable |
| `GET /api/meetings` | list meetings, newest first |
| `POST /api/meetings` | upload a `.txt` transcript (multipart field `file`, max 2 MB) |
| `GET /api/meetings/{id}` | one meeting with transcript and insights |
| `DELETE /api/meetings/{id}` | delete a meeting and its indexed chunks |
| `POST /api/chat` | ask a question; returns the answer, citations and a trace |

Interactive docs: http://localhost:8000/docs
<!-- /DRAFT -->
