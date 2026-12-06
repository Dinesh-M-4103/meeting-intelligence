# Meeting Intelligence

[![CI](https://github.com/Dinesh-M-4103/meeting-intelligence/actions/workflows/ci.yml/badge.svg)](https://github.com/Dinesh-M-4103/meeting-intelligence/actions/workflows/ci.yml)

A conversational assistant for meeting transcripts: upload a transcript, get a summary, decisions, action items and risks, and ask questions that are answered with citations to the exact speaker and timestamp.

![Asking a question in the app: the answer cites Arjun at 01:52, and "How this answer was made" shows route, similarity and timings](docs/screenshots/03-chat-citation.png)

## Contents

1. [Features](#features) · 2. [Quick start with Docker](#quick-start-with-docker) · 3. [Troubleshooting](#troubleshooting) · 4. [Local development](#local-development-without-docker) · 5. [Architecture](#architecture) · 6. [RAG and LLM approach](#rag-and-llm-approach) · 7. [Key technical decisions](#key-technical-decisions) · 8. [Productionizing on AWS](#productionizing-on-aws) · 9. [Engineering standards](#engineering-standards) · 10. [How I used AI tools](#how-i-used-ai-tools) · 11. [Known limitations](#known-limitations) · 12. [What I would do with more time](#what-i-would-do-with-more-time)

## Features

- Upload a `.txt` transcript (`[HH:MM:SS] Speaker: text`, up to 2 MB). Several meetings can be stored.
- Insights extracted once at upload: summary, decisions, action items (owner, due date), risks and open questions, topics. Every item links to its transcript line. "Copy as Markdown" and a speaker talk-share chart.
- Chat over one meeting or across all meetings, with follow-up questions (a follow-up is rewritten into a standalone question first). Each scope (all meetings, each meeting) keeps its own conversation.
- Every answer cites speaker and timestamp (`S1 · Arjun · 01:52`). Hovering a citation shows the quoted text; clicking it opens the transcript and highlights that line.
- "How this answer was made" under each answer: route, route reason, top similarity, retrieval / LLM / total time, chunks considered, cited chunks with scores.
- A fixed "not found" answer, without an LLM call when retrieval is weak, instead of a guess.
- Home page with meeting cards, collapsible sidebar, transcript search, dark mode, loading / empty / error states.

| | |
|---|---|
| ![Home](docs/screenshots/01-home.png) **Home:** one card per meeting with decision, action item and risk counts. | ![Insights](docs/screenshots/02-meeting-insights.png) **Insights:** summary, decisions, action items and risks, each with a timestamp. |
| ![Transcript jump](docs/screenshots/04-transcript-jump.png) **Citation jump:** a click on `S2 · Arjun · 01:52` opens that line in the transcript. | ![Aggregate answer](docs/screenshots/05-aggregate-answer.png) **Aggregate question:** "What was decided?" is answered from the extracted insights. |
| ![Not found](docs/screenshots/06-not-found.png) **Not found:** "What is the weather in Paris?" gets the fixed answer, no guess. | ![Dark mode](docs/screenshots/07-dark-mode.png) **Dark mode:** meeting page with chat and insights. |
| ![Ask all meetings](docs/screenshots/08-ask-all-meetings.png) **All meetings:** one question over every transcript, answers grouped by meeting. | |

## Quick start with Docker

**Prerequisites:** Docker with Compose v2, and your own Gemini API key from https://aistudio.google.com/ (free tier). Port 8080 must be free.

```bash
cp backend/.env.example backend/.env      # Windows: copy backend\.env.example backend\.env
# edit backend/.env and set GEMINI_API_KEY
docker compose up --build
```

Open **http://localhost:8080**. Stop with `docker compose down` (add `-v` to also delete the stored meetings).

- **First build:** downloads CPU-only PyTorch and the embedding model. On the development machine the `pip install` of the dependencies alone took about 218 s and the model download about 38 s; later builds use the Docker cache.
- **Image size:** the backend image is 2.73 GB (almost all PyTorch and the embedding model); the frontend image is 93.6 MB.
- **Start-up:** the backend loads the embedding model before it accepts requests, about 20 s after the container starts. During that time `http://localhost:8080/api/*` answers `502`; the frontend container starts once the backend reports healthy.
- **Data:** meetings and the search index live in the named volume `meeting-data` and survive restarts.
- **Offline:** the embedding model is baked into the image (`HF_HUB_OFFLINE=1`); only the Gemini calls need the network.

### Try it

1. Click **Try with sample meetings** on the empty home page (loads all four files from [`samples/`](samples/)), or **Upload** a file from that folder.
2. Open a meeting and ask:
   - `Who is fixing MOB-517?` (specific question, RAG path, cited line)
   - `Why was read-only offline mode chosen over full sync?`
   - `What caused the checkout outage?` (needs the Incident Postmortem sample)
   - `What decisions were made across all meetings?` (switch the scope to **All meetings**, or open `/ask`)
   - `What is the weather in Paris?` (not in any transcript: "not found")

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| The backend does not start (the container keeps restarting) | `GEMINI_API_KEY` is missing or empty in `backend/.env`. `docker compose logs backend` shows `llm_not_configured` ("GEMINI_API_KEY is not set"). Set the key and run `docker compose up` again. |
| `port is already allocated` / `address already in use` for 8080 | Another program uses port 8080. Stop it, or change the left side of `"8080:80"` under `frontend` in `docker-compose.yml` (for example `"8081:80"`) and open that port. |
| The first `docker compose up --build` takes many minutes | It downloads CPU-only PyTorch and the embedding model (`pip install` alone took about 218 s here). Later builds use the Docker cache. |
| `502 Bad Gateway` for about 20 s after start | The backend is loading the embedding model; nginx answers 502 until it is ready. Wait for `docker compose ps` to show `backend` as `healthy`, then reload. |
| The app says "Wait a minute and try again" (`llm_rate_limited`) | The Gemini free tier hit its rate limit; the backend already retried 3 times. Wait a minute and ask again. A daily quota only resets the next day. |
| "Cannot reach the server" in the app when running locally | The backend is not running on port 8000, or the page is not opened at exactly `http://localhost:5173` (`CORS_ORIGINS`). |

## Local development without Docker

Requirements: Python 3.12, Node.js 20.19 or newer, a Gemini API key.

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

`GET /api/health` returns `ok` once the model is loaded (about 90 MB, downloaded on first start). Data is stored in `backend/data/`. API docs: http://localhost:8000/docs

### Frontend (http://localhost:5173)

```bash
cd frontend
npm install
copy .env.example .env                # macOS/Linux: cp .env.example .env
npm run dev
```

`.env` holds `VITE_USE_MOCK=false` and `VITE_API_URL=http://localhost:8000`. Open exactly `http://localhost:5173`; the backend allows only that origin by default (`CORS_ORIGINS`).

**Mock mode:** set `VITE_USE_MOCK=true` in `frontend/.env` and restart `npm run dev` to run the UI on built-in sample data without the backend.

### Tests and checks

```bash
cd backend
python -m pytest                      # fakes only: no network, no model download
python -m ruff check .
python -m ruff format --check .

cd frontend
npm run test
npm run lint
npm run build                         # also type-checks
```

Optional backend tests with the real models: `python -m pytest -m model` (downloads MiniLM) and `python -m pytest -m llm -s` (needs `GEMINI_API_KEY`).

### Evaluation

```bash
cd backend
python -m evals.run                   # retrieval and routing only: real embeddings, no LLM, no key
python -m evals.run --answers         # also ingests the samples with Gemini and checks the answers (about 16 calls)
```

Writes [`docs/eval-report.md`](docs/eval-report.md). Questions are in `backend/evals/questions.jsonl`.

### Regenerating the screenshots

Needs the Docker stack running, and Google Chrome installed (Playwright drives it; no browser download).

```bash
cd frontend && npm install            # once: playwright is a devDependency
cd .. && node scripts/screenshots.mjs # from the repository root
```

The script uploads any missing sample, asks the real backend the questions, and writes `docs/screenshots/01…08-*.png` (1440×900, scale 2). `BASE_URL` overrides `http://localhost:8080`. Answers come from Gemini, so wording differs between runs.

### Configuration

All variables are optional except `GEMINI_API_KEY`; see [`backend/.env.example`](backend/.env.example).

| Variable | Default |
|---|---|
| `GEMINI_API_KEY` | (required) |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `EMBEDDING_MODEL` | `all-MiniLM-L6-v2` |
| `DATA_DIR` | `./data` (`/data` in Docker) |
| `CHUNK_MAX_CHARS` / `CHUNK_OVERLAP_TURNS` | `800` / `1` |
| `TOP_K` / `MIN_RELEVANCE` | `5` / `0.22` |
| `MAX_UPLOAD_MB` / `MAX_QUESTION_CHARS` / `MAX_TRANSCRIPT_CHARS` | `2` / `1000` / `60000` |
| `CORS_ORIGINS` / `LOG_LEVEL` | `http://localhost:5173` / `INFO` |

## Architecture

| Part | Technology |
|---|---|
| Frontend | React 19, TypeScript (strict), Vite, Tailwind CSS 4, React Router; Vitest + React Testing Library |
| Backend | Python 3.12, FastAPI, Pydantic v2; pytest, ruff |
| Embeddings | `all-MiniLM-L6-v2` (sentence-transformers, local, CPU) |
| LLM | Google Gemini (`gemini-3.5-flash-lite`) through `google-genai` |
| Vector database | Chroma (local, persistent) |
| Metadata store | SQLite |
| Packaging | Docker, docker-compose, nginx (serves the frontend, proxies `/api`) |

### Upload flow

```mermaid
flowchart LR
    U[Browser: upload .txt] --> C[POST /api/meetings<br/>.txt, max 2 MB, UTF-8]
    C --> P[Parse lines into<br/>speaker, time, text]
    P --> DB[(SQLite<br/>meeting + utterances)]
    P --> K[Chunk by speaker turns<br/>800 chars, 1-turn overlap]
    K --> E[Embed with MiniLM<br/>384 dims]
    E --> V[(Chroma<br/>chunks + meeting_id)]
    DB --> L[Gemini: one call<br/>summary, decisions, actions, risks]
    L --> G[Grounding check<br/>timestamps, speakers, dates]
    G --> I[(SQLite insights)]
    V -. any step fails .-> R[Roll back SQLite and Chroma,<br/>return ingestion_failed]
```

### Question flow

```mermaid
flowchart TD
    Q[POST /api/chat] --> V[Validate question<br/>not empty, max 1000 chars]
    V --> S{Greeting or thanks?}
    S -- yes --> SR[Canned reply, no LLM call]
    S -- no --> RW[Rewrite follow-up into a<br/>standalone question<br/>last 4 turns, only if history]
    RW --> RT{Keyword router}
    RT -- decided, action items,<br/>risks, summary... --> IP[Insights path:<br/>stored insights as sources]
    RT -- everything else --> RP[RAG path:<br/>embed question, Chroma top 5<br/>filtered by meeting]
    RP --> GATE{Best similarity<br/>at least 0.22?}
    GATE -- no --> NF[Fixed not-found answer<br/>no LLM call]
    GATE -- yes --> LLM[Gemini answers with<br/>S1-style source ids]
    IP --> LLM
    IP -. no insights or<br/>no answer in them .-> RP
    LLM --> CV[Citation validation:<br/>drop unknown ids, build citations]
    CV --> F[Focus line: best matching<br/>utterance per citation]
    F --> OUT[answer, citations, grounded,<br/>notFound, trace]
    NF --> OUT
    SR --> OUT
```

### Repository layout

```text
frontend/             React app (src/app, pages, features, components, api, lib, styles)
  Dockerfile          build, then nginx (build context is the repository root)
  nginx.conf          static files, /api proxy, SPA fallback
backend/
  app/api/            thin HTTP routes: health, meetings, chat, errors
  app/ingest/         transcript parser and chunker (pure functions)
  app/rag/            embeddings, vector store, llm, prompts, router, guardrails, insights, ingestion, qa
  app/db/             SQLite repository
  evals/              evaluation questions and `python -m evals.run`
  tests/
  Dockerfile          CPU torch, embedding model baked in, non-root user
docker-compose.yml    backend + frontend on http://localhost:8080
samples/              four sample transcripts
scripts/              screenshots.mjs
docs/                 decisions.md, eval-report.md, screenshots/
CLAUDE.md             project guide and API contract
```

### API

JSON is camelCase. Errors always use `{ "error": { "code", "message" } }`. The full types are in [`CLAUDE.md`](CLAUDE.md).

| Endpoint | Description |
|---|---|
| `GET /api/meetings` | List meetings, with decision / action item / risk counts |
| `POST /api/meetings` | Upload a `.txt` (multipart `file`); returns the meeting with utterances and insights (`201`) |
| `GET /api/meetings/:id` | One meeting with utterances and insights |
| `DELETE /api/meetings/:id` | Delete a meeting and its chunks (`204`) |
| `POST /api/chat` | `{ question, meetingIds \| null, history }` → answer, citations, `grounded`, `notFound`, `standaloneQuestion`, `trace` |
| `GET /api/health` | `{ status, modelLoaded, dbReachable }`; `503` when degraded |

## RAG and LLM approach

### Chunking
**What's implemented**
- One utterance per transcript line is stored; chunks are built from whole utterances (`app/ingest/chunker.py`).
- Chunk limit 800 characters, measured with the context header included; the next chunk repeats the last utterance of the previous one (overlap 1).
- Each chunk is embedded with a header `Meeting: <title> | <start>–<end> | Speakers: <names>`; the LLM and the UI see the text without it.
- An utterance longer than a chunk is cut at sentence ends, then at words; each part keeps speaker, time and utterance index.
- Chunk ids are `<meeting_id>-<seq>`. On the three original samples: 7–10 chunks per meeting, 670–720 characters on average, 785 at most, about 5 turns each. All four samples together: 32 chunks.
- On the three original samples the longest chunk is 226 tokens (`python -m app.scripts.measure_chunks`); MiniLM reads about 256.
- Chunk counts on the three samples:

| Overlap / max chars | 500 | 800 | 1200 |
|---|---|---|---|
| 1 turn | 53 | 25 | 15 |

| Overlap (800 chars) | 0 | 1 | 2 |
|---|---|---|---|
| Chunks | 21 | 25 | 30 |

I thought about three other options. Fixed-size windows (for example 500 characters) cut sentences in the middle, can split a question from its answer, and lose who said what. One line per chunk is too small: a line like "yes lets do that" means nothing alone. Topic or semantic chunking may be better, but it needs an extra model and tuning, which was too much for a one-day project, so I kept it as a later idea.

I chose speaker turns because a meeting is a conversation and people ask who said what and when. Whole turns keep the speaker and the time together, so a citation can point to the exact line. I chose 800 characters because MiniLM reads only about 256 tokens and silently cuts the rest, and 800 leaves space for the header. I measured with the real tokenizer: the longest chunk is 226 tokens, so nothing is cut. I chose 1 turn of overlap so a question and its reply stay in the same chunk. It added only 4 extra chunks on the 3 samples, which is cheap.

What I gave up: a small fact inside a chunk with many topics gets diluted. The S1 question "Who is out on December 10th?" was missed because of this. Characters are only an approximation of tokens. The chunk end time is the start time of its last line, because the transcript has no end times.

I compared chunk counts for 500, 800 and 1200 characters and for overlap 0, 1 and 2, and I measured tokens for 800. I have not run the evaluation with other sizes yet. Next I would run it with 400, 800 and 1200 and pick by hit rate, and add hybrid BM25 search for exact facts like dates (S1).

### Embeddings
**What's implemented**
- `all-MiniLM-L6-v2` through sentence-transformers: 384 dimensions, normalised, batch size 32, loaded at start-up and cached. Runs on CPU; CPU-only PyTorch 2.15.0.
- Everything else depends on an `Embedder` protocol; tests use a fake (hashed bag of words), so no test downloads a model.
- Average retrieval latency in the evaluation: 20.7 ms (embedding the question + search), slowest 37.9 ms.
- The collection stores the model name; a different model without a new index makes the app refuse to start.

I use a local MiniLM model because it is free and needs no extra API key, so a reviewer only needs the Gemini key. The meeting text stays local for embedding and only the LLM call goes out. The model is small (about 90 MB), fast on CPU and enough for short English conversation. It is downloaded at Docker build time, so the app works offline and the first upload is fast.

The alternatives were Gemini or OpenAI embeddings (better, but they cost money, need the network and the data leaves the machine), bge-small or bge-base (better, but bigger), and Chroma's built-in embedder (I wanted control, and I store the model name so vectors can't be mixed).

What I gave up: the model is weak on exact words like ids and dates (S1), it reads only about 256 tokens, it is English only, and PyTorch makes the image 2.73 GB. Next I would try bge-small with the evaluation, and ONNX to shrink the image.

### Vector DB
**What's implemented**
- Chroma, persistent in `DATA_DIR/chroma`, one collection `chunks` for all meetings; each chunk has `meeting_id` metadata and a search over selected meetings uses `where meeting_id $in [...]`.
- Cosine similarity, `similarity = 1 - distance`, top 5.
- Deleting a meeting removes its chunks by metadata.

I use Chroma because it needs no setup and runs inside the backend, so the reviewer needs only one key. I use one collection with a meeting_id filter because searching all meetings is a core feature; one collection per meeting gives stronger isolation but makes searching all meetings harder. SQLite sits next to it for the meetings, the lines in order and the insights, which is a normal database job.

The alternatives were numpy in memory (no persistence), pgvector (vectors and data in one database), OpenSearch (good for hybrid search but heavy) and Pinecone (managed, but another account).

What I gave up: Chroma is single process and doesn't work with many stateless containers. On AWS I would move to pgvector or Pinecone, and only vector_store.py changes.

### LLM
**What's implemented**
- `google-genai` with `gemini-3.5-flash-lite` (configurable), temperature 0.1, 60 s timeout; all calls go through one module (`rag/llm.py`) behind an `LLM` protocol (tests use a fake).
- Retries: up to 3 attempts with exponential backoff and jitter for 429, 5xx, timeouts, connection errors and empty or invalid output. Other errors are not retried. Failures become `llm_rate_limited` (429) or `llm_unavailable` (502).
- Insights use structured output: a Pydantic model is passed as the response schema and the reply is validated with the same model.
- Calls per request: insights path 1 (plus 1 when it falls back to RAG), RAG path 1, follow-up rewrite +1, small talk 0, "not found" from the relevance gate 0.
- Measured in one `--answers` run: 0.6–5.7 s total per question that reached the LLM (see the table in [`docs/eval-report.md`](docs/eval-report.md)).

I use Gemini Flash-Lite because it has a free tier, is fast, the whole meeting fits in one call, and its JSON output is good. It sits behind one LLM interface, so switching provider is one new class. I did not use LangChain because the pipeline is small, and explicit code is easier to debug and explain. I use temperature 0.1 for factual, repeatable answers.

What I have seen: the model is conservative. It sometimes says not found when the answer is there, and its answers vary between runs. A bigger model is the next thing to try. The free tier has rate limits, and the data may be used by Google, so I only used sample data.

### Retrieval & routing
**What's implemented**
- Vector-only retrieval, top 5, optionally filtered by the selected meeting.
- A keyword router (`rag/router.py`, no LLM) picks one of three routes and returns a reason that is shown in the trace: **smalltalk** (whole-message greeting or thanks, canned reply), **insights** (decide, decision, agreed, action item, to-do, tasks, next steps, follow-ups, risk, concern, blocker, open question, summary, overview, recap, topics), **rag** (everything else).
- The insights path builds its sources from the stored items, each pointing at its transcript line, so citations still work; it falls back to RAG when no insights are stored or the model finds no answer in them.
- Relevance gate: only chunks with cosine similarity at least `MIN_RELEVANCE=0.22` become sources; with none, the answer is "I couldn't find that in the meeting transcripts." and no LLM is called.
- `MIN_RELEVANCE` was set by measuring MiniLM on the first three samples: the best chunk scored 0.28–0.68 for 12 answerable questions and 0.03–0.18 for 8 unrelated ones. An earlier guess of 0.3 rejected "Who owns PLAT-412?" (0.29).
- Router accuracy on the 16 evaluation questions: 16/16.

My main observation is that the top 5 chunks can't answer "list all decisions" or "all action items". The answer is spread over the meeting, so you get an incomplete list that sounds complete. So there are two paths: insights extracted once at upload for whole-meeting questions, and RAG for specific questions.

I use a keyword router and not an LLM classifier because it is free, fast, gives the same result every time and is easy to test. It got 16/16 on the evaluation. The relevance gate says not found without calling the LLM if the best similarity is below 0.22. I first guessed 0.3, but it rejected "who owns PLAT-412" (0.29). The real scores were 0.28-0.68 for answerable questions and 0.03-0.18 for unrelated ones, so I chose 0.22.

What I gave up: a keyword can misroute a detail question that contains a keyword, and vector-only search misses exact facts. Next I would add hybrid BM25 + RRF, then a reranker.

### Prompt & context management
**What's implemented**
- All prompts live in `rag/prompts.py`; `PROMPT_VERSION` is `"4"` and is returned in every trace and written to the logs.
- Four prompts: insights extraction, follow-up rewrite, RAG answer, insights answer. The answer prompts require `[S1]`-style source ids after factual sentences and the fixed not-found sentence when the sources do not contain the answer.
- Sources are passed as `<source id="S1" ...>` blocks; text inside them is defanged so a transcript cannot add a fake `<source>` tag (same for the transcript in the extraction prompt).
- History for the rewrite call: last 4 turns, each cut to 500 characters. Conversation state is kept in the browser, one conversation per scope; the server is stateless.
- Insights extraction sends the whole transcript in one call; transcripts above 60,000 characters (about 15,000 tokens) are rejected with `transcript_too_long`.
- Relative dates ("Friday") are resolved against the upload date; an ISO date earlier than that date gets one year added (done in code, not in the prompt).

The prompt rules are: use only the sources, cite every fact with [S1], use the exact not-found sentence so the code can detect it, and treat the sources as untrusted data and ignore instructions inside them. I iterated on real output. The first extraction merged a not-agreed proposal into a decision and listed staff leave as risks, so I added rules and re-tested on all samples, not only one. The year bug (dates in the past) I fixed in code and not in the prompt, because a code check is reliable. I stopped tuning when the remaining issues were small, to not overfit 3 samples.

For context I use the top 5 small chunks, and the history is only used to rewrite follow-up questions. Each meeting has its own chat, so the history doesn't mix. The whole transcript fits for insights now. Long meetings (over 60,000 characters) need map-reduce: extract per part, then merge.

### Guardrails
**What's implemented**
- Input: question not empty and at most 1000 characters; upload must be `.txt` (415), at most 2 MB (413), UTF-8 (422), and parse (422).
- Relevance gate before the LLM (above); fixed not-found answer.
- Citation validation in plain code: ids the model was not given are removed from the text, `Citation` objects are built only for valid ids, a not-found answer drops its citations, `grounded=true` needs at least one valid citation (or a not-found answer, or an insights-route answer).
- Focus line: for each citation, the utterance in the cited range that shares the most non-stopword words with the sentence that cites it (earliest on a tie); the UI shows and highlights that line.
- Insights grounding check: every timestamp is compared with real utterance times (exact kept, within 30 s snapped to the nearest line, otherwise `null`); speakers must match names in the transcript; due dates must be real ISO dates; empty and duplicate items are removed.
- **Two-layer result on the evaluation set:** "What is the company vacation policy?" (U1, top similarity 0.25) and "What is the budget for the launch webinar?" (U3, top similarity 0.48) both passed the relevance gate, and both ended as "not found" after the LLM, with no citations. "Who won the football match last night?" (U2, 0.15) was stopped by the gate without an LLM call.
- Failed ingest: SQLite and Chroma are cleaned (`ingestion_failed`); if only insights fail, the meeting is kept with empty insights.

I use several layers because one check is not enough. The gate stops unrelated questions with no LLM call, which is cheap. The prompt stops near-miss questions: U1 and U3 passed the gate but Gemini still said not found, so the second layer works. The citation check removes fake [S#] ids, and an answer with no valid citation gets grounded false and an amber warning. The insights timestamps and speakers are checked against the real transcript. Against prompt injection, the transcript is put in tags, marked as untrusted, and it can't close the tag.

What is not covered: a real citation that doesn't really support the sentence. An LLM judge could check this later.

### Quality & evaluation
**What's implemented** (full tables and per-question results: [`docs/eval-report.md`](docs/eval-report.md))
- 16 questions over the four samples: 10 specific (expected meeting and time range), 3 aggregate (expected route `insights`), 3 unanswerable. The questions were written before the first run and were not tuned afterwards.
- Retrieval and routing, no LLM (`python -m evals.run`), top 5 of 32 chunks, `MIN_RELEVANCE` 0.22:

| Metric | Value |
|---|---|
| hit@1 | 0.60 (6/10) |
| hit@3 | 0.90 (9/10) |
| hit@5 | 0.90 (9/10) |
| MRR | 0.733 |
| Not-found accuracy of the relevance gate alone | 11/13 (85%) |
| Router accuracy | 16/16 (100%) |
| Retrieval latency | 20.7 ms average, 37.9 ms slowest |

- With answers (`--answers`, one run, `gemini-3.5-flash-lite`): 14/16 passed; the cited focus line was inside the expected range for 8/10 specific questions; U1, U2 and U3 all ended as "not found".
- Failures: S1 "Who is out on December 10th?" (retrieval miss, so "not found"); S3 (right chunk at rank 1, but the answer put two facts in one sentence with one citation and the focus line landed on the wrong one); S4, S6, S7 found at rank 2–3.
- Tests: backend 348 passed (3 deselected: the optional real-model tests), frontend 109 passed; ruff, ESLint and `tsc` clean.

I wrote 16 questions: 10 specific, 3 aggregate and 3 unanswerable. The retrieval metrics run without LLM cost: hit@1 0.60, hit@3 0.90 and MRR 0.733. My reading is that the right area is found (90% in the top 3) but the ranking needs work, so a reranker is next. The router got 16/16 and the answers 14/16.

To be honest, the sample is small: one question moves hit@1 by 10 points, and the LLM part is one run. Next I would add more questions, compare chunk sizes, compare hybrid with vector search, and add an LLM judge.

### Observability
**What's implemented**
- JSON logs, one line each, with a request id on every request (`X-Request-ID` header, accepted from the client if short and safe, returned in the response).
- Ingest logs the time of each stage (parse, store, chunk, embed, index, insights, total) and counts (utterances, chunks, parse warnings).
- Every LLM call logs task, model, tokens, latency and attempts; never the key or the prompt.
- Every chat response carries a `trace`: route, route reason, retrieval / LLM / total milliseconds, chunks considered, top similarity, prompt version, prompt and output tokens. The UI shows it under "How this answer was made".
- `GET /api/health` reports readiness (model loaded, database reachable) and returns `503` when degraded; the Docker `HEALTHCHECK` uses it.

Now I have JSON logs with a request id. The LLM logs tokens, latency and attempts, never the key or the prompt. Every answer has a trace that is shown in the UI, and the health check reports the model and database status.

For production I would add CloudWatch dashboards with metrics like latency, error rate, not-found rate and cost per question, tracing with OpenTelemetry or Langfuse, and alerts on errors and rate limits.

## Key technical decisions

The full log (what / why / alternatives / limits) is in [`docs/decisions.md`](docs/decisions.md). Titles:

- ESLint instead of oxlint · Self-hosted Inter font · Custom `cn()` instead of `clsx` · One typed API client with a mock that has identical signatures · Mock meetings from the shared samples
- Citation and timestamp clicks use router state · Conversation lives in a provider · Native `<dialog>` for modals · Conversations per scope · Home / Ask / Meeting routes and collapsible sidebar
- FastAPI app factory · Settings with pydantic-settings · JSON logs with a request id · One error shape for every failure
- Transcript parser: one utterance per line, strict format · Chunker: speaker turns, 800 characters, 1-turn overlap, context header
- Embeddings: MiniLM, CPU-only torch · Vector store: one Chroma collection, cosine · SQLite without an ORM
- LLM: Gemini Flash through one module · Structured JSON output for insights · Insights extracted once at upload · Timestamp grounding check · Due dates and the year fix in code
- Two-path answering: insights vs RAG by a keyword router · Relevance gate and threshold · Citation validation · Rollback on a failed ingest · Retrieval is vector-only (hybrid BM25 + RRF as a later idea)
- Citation focus line · Insight counts on the list endpoint (N+1 avoided) · Grounded flag on the insights path
- API layer: thin routes, services built once at start-up · Health reports readiness · Delete order and upload checks
- Docker packaging · Evaluation harness

These are the decisions that matter most to me. Two answer paths (insights and RAG), because top-k can't list everything. Speaker-turn chunks with a measured size (226 tokens max). A threshold of 0.22 from real scores, not guessed. The date fix in code, not in the prompt. Rollback on a failed upload, so there is no half-saved meeting. And a feature freeze in the evening to protect a working app.

## Productionizing on AWS

**What changes (components in this repository and what they would map to)**

| Today | Candidate on AWS |
|---|---|
| nginx container serving the built frontend | S3 + CloudFront (static files), or the same container on ECS |
| FastAPI container (`docker compose`) | ECS Fargate or App Runner behind an Application Load Balancer; image from ECR |
| SQLite file in a Docker volume (single connection, one writer) | Amazon RDS for PostgreSQL |
| Chroma persistent client inside the backend process | A shared vector store: OpenSearch Service / Serverless, or pgvector on RDS |
| `GEMINI_API_KEY` from `backend/.env` through `env_file` (visible in `docker inspect`) | AWS Secrets Manager; or Amazon Bedrock models instead of Gemini |
| Upload processed inside the request (parse, embed, one Gemini call, about seconds) | S3 upload + queue (SQS) + worker; status endpoint |
| MiniLM on CPU inside the API container (2.73 GB image) | A separate embedding service, or a managed embedding model |
| JSON logs to stdout, request id | CloudWatch Logs and metrics, X-Ray tracing |
| No authentication; one shared set of meetings | Cognito (or another IdP), a tenant / user id on every row and chunk |
| `docker compose up` | CI/CD pipeline (build, test, push, deploy), infrastructure as code |

I would run the containers on ECS Fargate or App Runner with images in ECR, and the frontend on S3 and CloudFront. The first change is to move Chroma and SQLite out (pgvector on Aurora or Pinecone, and RDS), because containers must be stateless to scale. Transcripts would go to S3, and upload processing through SQS and a worker, so uploads don't time out. The key goes in Secrets Manager, logs in CloudWatch, and CI and CD deploy it.

For cost, the LLM calls are the main cost. Extraction happens once per upload, the gate skips the LLM for unrelated questions, and I would cache repeated questions. For privacy I would use paid Gemini or Vertex AI so the data isn't used for training, plus encryption, login and a user id on every query.

## Engineering standards

**What's in place**
- Frontend: TypeScript strict, no `any`, ESLint (type-aware, `no-console` as error) with `npm run lint`, Tailwind only (no inline styles), accessible components (labels, `aria-label` on icon buttons, visible focus), loading / empty / error state for every async view.
- Backend: type hints everywhere, ruff (E, F, I, B, UP, SIM; line length 100), Pydantic v2 schemas, thin routers, `ingest/` and `rag/` never import FastAPI, every external call (Gemini, embeddings) behind one module so tests use fakes.
- Tests: backend 348 passed (3 deselected), frontend 109 passed. Backend tests never call Gemini or download a model.
- One error envelope for every failure: `{ "error": { "code", "message" } }`.
- JSON logs with a request id.
- API contract in one place (`CLAUDE.md`); a contract change updates the backend schemas, frontend types and mock together.
- Conventional commits (`type(scope): summary`); branches `feature/*` → `develop` → `main`.
- Docker: CPU-only torch, model baked in, non-root user, healthcheck, runtime-only `requirements.txt` (dev tools in `requirements-dev.txt`).
- Decision log in `docs/decisions.md`; evaluation report in `docs/eval-report.md`; secrets only through environment variables (`.env.example` documents every one).

What I followed: TypeScript strict, ESLint, ruff, 348 backend and 109 frontend tests, GitHub Actions CI, one error format, JSON logs, a decision log, the PR flow feature -> develop -> main, Docker, and no secrets in git.

What I skipped on purpose because of the one-day scope: login and auth, database migrations, deployment (CD), browser end-to-end tests in CI, and streaming answers.

## How I used AI tools

**Facts**
- A project guide, [`CLAUDE.md`](CLAUDE.md), defines the stack, the API contract, the folder structure, the engineering rules and how to work (short plan first, small steps, stop after each step for review).
- Work was done in small, reviewed steps: each prompt asked for one module, with a stop for review.
- Independent reviewers (separate review passes over the changes) found real bugs.
- Testing against the real Gemini API found a bug the fake-based tests could not: `google-genai` 3.x uses the `httpx2` package, so transport errors from it were not caught by the retry logic (fixed; see "LLM: Gemini Flash through one module" in `docs/decisions.md`).
- Decisions made by the owner during the work: ESLint instead of oxlint (blocked by Windows Application Control), TypeScript pinned to `~6.0` (typescript-eslint does not support 7 yet), a feature freeze before the final documentation.

I used Claude Code for coding and Claude chat for planning and design discussion. I wrote CLAUDE.md with the rules: stack, structure, API contract, small steps, no new packages without asking, and the README is mine. I built module by module and reviewed after each step. Separate review passes found real bugs (wrong speaker, hidden characters, timeouts). I tested on the real Gemini, which found the httpx2 bug and prompt quality issues that fakes can't show.

I overruled it several times: oxlint was blocked, so I moved to ESLint; I didn't use --force, so I pinned TypeScript 6; and the citation chip showed the wrong line, so I had it fixed.

I don't delegate design decisions, trade-offs and the thinking in this README. What I do: give rules, work in small steps, review everything and test on the real API. What I don't do: accept code blindly, let it bypass security, or let it write my reasoning.

## Known limitations

- **Retrieval misses:** "Who is out on December 10th?" (S1) is not retrieved in the top 5: the answer is one line inside a chunk that covers several topics. Over the 10 specific evaluation questions hit@1 is 0.60, hit@5 0.90.
- **Relevance gate lets near-misses through:** 2 of 3 unanswerable questions passed the gate (similarities 0.25 and 0.48); the LLM then said "not found". The gate alone is 11/13 (85%) on the evaluation set.
- **Focus line:** an answer sentence with several facts and one citation can highlight the wrong line (S3); the line is chosen by word overlap, not by meaning. 8 of 10 specific questions had the focus line in the expected range.
- **Keyword router:** a specific question that contains a router keyword goes to the insights path ("Who writes up the Postgres risks?"), which only holds the extracted lists.
- **Insight extraction:** staff availability is sometimes listed as a risk; postmortem risks can mix past causes with future ones; some concerns are dropped; dates inside the summary are not corrected; the summary can state a wrong year. Insights are not re-extracted when the prompt changes.
- **Meeting date = upload date:** transcripts carry no date, so relative dates ("Friday") are resolved against the day of upload. A past meeting uploaded late gets wrong dates.
- **Answer variance:** `gemini-3.5-flash-lite` sometimes answers "not found" although the source contains the answer, and answers to the same question vary between runs even at temperature 0.1. The evaluation numbers for the answer step come from one run.
- **Long meetings:** transcripts above 60,000 characters (about 15,000 tokens) are rejected for insights; there is no map-reduce.
- **Format:** only `.txt` in the bracket format, up to 2 MB, English-centric embeddings.
- **Image size:** the backend image is 2.73 GB.
- **Warm-up:** about 20 s after start the backend is ready; until then nginx answers `502`. Recreating only the backend container shows this again.
- **Single process:** Chroma runs inside the backend process and SQLite uses one shared connection (writes are serialised); a crash between SQLite and Chroma writes can leave a half-saved meeting that is only cleaned up by a normal delete.
- **No authentication:** every user sees every meeting; `GEMINI_API_KEY` is visible in `docker inspect`.
- **Free-tier limits:** Gemini free tier has rate limits and a daily quota; retries (3 attempts) cannot fix a daily quota (`llm_rate_limited`).
- **Evaluation size:** 16 questions on 4 short meetings; not enough for statistical claims.

## What I would do with more time

First, hybrid BM25 + RRF, because S1 proves that exact facts are missed. Second, a reranker, because hit@1 is only 0.60. Then a bigger evaluation set and an LLM judge, and streaming answers, because the LLM is most of the latency. Whisper voice to transcript, which is a bonus in the assignment. And map-reduce for long meetings, a smaller image with ONNX, and login with multiple users.

Candidates (not a plan):

- Hybrid retrieval: BM25 keyword ranking merged with vector ranking by reciprocal rank fusion, to help ticket ids, names and dates (S1).
- A reranker on the top results.
- An LLM or embedding-based router instead of keywords.
- Streaming answers.
- WebVTT / SRT / Zoom / Teams transcript formats; a real meeting date from the file or a form field.
- Voice input with Whisper.
- Map-reduce extraction for long meetings.
- A smaller image (ONNX runtime for embeddings, no PyTorch).
- Authentication and multi-tenant data; a start-up consistency check between SQLite and Chroma.
- A larger evaluation set and an LLM judge for answer quality.
