# Meeting Intelligence – Project Guide

A conversational AI assistant for meeting transcripts. Users upload transcripts
(speaker labels + timestamps), get extracted insights (summary, decisions, action items),
and ask questions answered with RAG; every answer cites the transcript moment
(speaker + timestamp).

This is an interview assignment. Goal: a **simple, solid, well-engineered** solution,
not a complex one. When in doubt, choose the simpler option and note the alternative
in `docs/decisions.md`.

## Repository layout
```
/
├── CLAUDE.md            # this file – the only CLAUDE.md in the repo
├── README.md            # written by me (see "README rule")
├── docker-compose.yml
├── .env.example
├── docs/
│   ├── decisions.md     # short log of technical decisions
│   └── screenshots/
├── samples/             # sample meeting transcripts (.txt)
├── frontend/            # React + TypeScript + Tailwind
└── backend/             # FastAPI + RAG
```

## Stack (decided – don't change without asking)
| Part           | Choice |
|----------------|--------|
| Frontend       | React 18 + TypeScript (strict) + Vite + Tailwind CSS + react-router-dom + lucide-react |
| Frontend tests | Vitest + React Testing Library |
| Backend        | Python 3.11+ + FastAPI + Pydantic v2 |
| Embeddings     | `all-MiniLM-L6-v2` (sentence-transformers, local) |
| LLM            | Google Gemini Flash via `google-genai` (free tier) |
| Vector DB      | Chroma (local, persistent) |
| Metadata store | SQLite |
| Packaging      | Docker + docker-compose |

## How the system works
Upload: transcript → parse (speaker, time, text) → chunk by speaker turns → embed (MiniLM)
→ Chroma (+ metadata) → Gemini extracts summary/decisions/action items → SQLite.

Question: rewrite follow-up into standalone question → embed → Chroma top-k
(filtered by meeting if selected) → relevance gate ("not found" without LLM call if weak)
→ Gemini answers with [S1] citations → validate citations → answer + citations + trace.

## API contract (single source of truth – frontend and backend must match exactly)
JSON is camelCase. Errors: `{ "error": { "code": string, "message": string } }`.
```ts
type Meeting = { id: string; title: string; createdAt: string; durationS: number;
                 speakers: string[]; utteranceCount: number;
                 decisionCount: number; actionItemCount: number; riskCount: number };
// the three counts are computed by the backend in the list query (0 when a meeting has no insights)
type Utterance = { idx: number; speaker: string; startS: number; text: string };
type Decision = { text: string; timestamp: string | null; speaker: string | null };
type ActionItem = { task: string; owner: string | null; due: string | null; timestamp: string | null };
// due: YYYY-MM-DD when the meeting gave an exact date, otherwise the meeting's own words ("next sprint")
type Risk = { text: string; speaker: string | null; timestamp: string | null };  // risks, blockers, concerns, open questions
type Insights = { summary: string; decisions: Decision[]; actionItems: ActionItem[]; risks: Risk[]; topics: string[] };
type MeetingDetail = Meeting & { utterances: Utterance[]; insights: Insights };

type ChatTurn = { role: "user" | "assistant"; content: string };
type ChatRequest = { question: string; meetingIds: string[] | null; history: ChatTurn[] };
type Citation = { ref: string; meetingId: string; meetingTitle: string; startS: number; endS: number;
                  speakers: string[]; text: string; score: number;
                  utteranceStart: number; utteranceEnd: number;
                  focusUtteranceIdx: number };  // line in the range that best matches the cited sentence
type ChatResponse = { answer: string; citations: Citation[]; grounded: boolean; notFound: boolean;
                      standaloneQuestion: string;
                      trace: Trace };
type Trace = { route: "insights" | "rag" | "smalltalk"; routeReason: string;
               retrievalMs: number; llmMs: number; totalMs: number; chunksConsidered: number;
               topSimilarity: number | null; promptVersion: string;
               promptTokens: number; outputTokens: number };
```
Endpoints:
- `GET /api/meetings` → Meeting[]
- `POST /api/meetings` (multipart: file; `.txt` only, max 2 MB, lines like `[HH:MM:SS] Speaker: text`) → MeetingDetail
- `GET /api/meetings/:id` → MeetingDetail
- `DELETE /api/meetings/:id` → 204
- `POST /api/chat` → ChatResponse
- `GET /api/health` → { status: "ok" | "degraded", modelLoaded: boolean, dbReachable: boolean } (503 when degraded)

Changing the contract = update this section, backend schemas, frontend types and the
frontend mock **in the same change**. Ask me first.

## Common engineering rules
- Clean, readable code over clever code. Small functions, clear names, no dead code.
- One responsibility per file. No file over ~200 lines without a good reason.
- No new dependencies without asking me first.
- No secrets in code or git. Config from env vars; document every var in `.env.example`.
- Handle errors explicitly; never swallow exceptions.
- Every feature comes with tests. A task is done only when lint, type-check and tests pass.
- No commented-out code, no stray print/console.log.
- Don't refactor or reformat files unrelated to the task.

## Frontend rules (`frontend/`)
Commands: `npm run dev` · `npm run build` · `npm run lint` · `npm run test`

Structure – use exactly this, no other folders in `src/`:
```
src/
├── app/            # App.tsx (providers + router), routes.tsx
├── pages/          # one file per route; pages only compose features
├── features/       # each feature owns its components + hooks
│   ├── meetings/  upload/  chat/  insights/  transcript/  welcome/
├── components/
│   ├── layout/     # AppShell, Header, Sidebar, RightPanel
│   └── ui/         # Button, Badge, Avatar, Tabs, Dialog, Spinner, Skeleton, EmptyState, Toast
├── api/            # types.ts, client.ts, meetings.ts, chat.ts, health.ts, samples.ts, mock/, index.ts
├── lib/            # pure helpers: cn, formatTime, parseTimestamp, speakerColor, relativeDate, transcriptLink, loadStatus
└── styles/         # index.css (Tailwind)
```
- Pages compose features → features use components/ui → only `src/api` talks to the server.
- Function components, one per file, PascalCase file name, named exports. No barrel files except `api/index.ts`.
- Components render UI; state and data logic live in hooks inside their feature folder.
- No `any`. Types come from `api/types.ts`. Props get an explicit `type XProps`.
- Tailwind classes only; no inline styles. Use `cn()` for conditional classes.
- Every async view handles loading, empty and error states.
- Accessible: semantic HTML, labels on inputs, `aria-label` on icon buttons, visible focus.
- Mock mode: `VITE_USE_MOCK=true` uses `api/mock/` (same function signatures as the real API).

## Backend rules (`backend/`)
Python 3.12 · FastAPI · Pydantic v2 · pytest · ruff
Commands (from backend/, venv active): `uvicorn app.main:app --reload` · `python -m pytest` · `python -m ruff check .` · `python -m ruff format .` · `python -m pip install -r requirements-dev.txt` (`requirements.txt` is runtime only, the Docker image installs just that; use `python -m …`: the `pytest`/`pip` launcher .exe files are blocked on Windows)

Structure – use exactly this:
```
backend/
├── app/
│   ├── main.py          # app factory: CORS, error handlers, routers
│   ├── config.py        # all settings from env (pydantic-settings)
│   ├── logging.py       # JSON logs with request id
│   ├── schemas.py       # API models (camelCase JSON), match the API contract
│   ├── api/             # thin routers: health.py, meetings.py, chat.py, errors.py
│   ├── ingest/          # parser.py, chunker.py (pure functions, no I/O)
│   ├── rag/             # embeddings.py, vector_store.py, llm.py, prompts.py, guardrails.py, pipeline.py
│   └── db/              # repository.py (SQLite: meetings, utterances, insights)
├── tests/
├── pyproject.toml       # ruff (line length 100; rules E,F,I,B,UP,SIM) and pytest (testpaths = tests)
├── requirements.txt       # runtime only
├── requirements-dev.txt   # pytest, httpx, ruff; includes requirements.txt
└── .env.example
```
- Routers are thin: validate input, call a service, return a schema. No business logic in routes.
- ingest/ and rag/ never import FastAPI.
- Every external call (Gemini, embeddings) goes through one module, so it can be faked in tests.
- Tests never call Gemini or download models: use fakes.
- Type hints everywhere; ruff must pass.
- Errors always return the envelope `{ "error": { "code", "message" } }`.
- All prompts live in rag/prompts.py.

## Git
- Small commits: `type(scope): summary` (feat, fix, refactor, test, docs, chore · frontend, backend, docs, infra).
- Never commit `.env`, `backend/data/`, `node_modules`, model caches.
- Don't commit or push unless I ask.

## README rule
- `README.md` must reflect **my** thinking. Don't write opinion sections for me
  (decisions, trade-offs, AI usage, what I'd do differently).
- You may draft factual sections only (setup, commands, structure, env vars, endpoints),
  marked `<!-- DRAFT: review -->`.

## Decision log
When you make or propose a technical choice, add 3–4 lines to `docs/decisions.md`:
what, why, alternatives, limits. I'll rewrite them in my own words.

## How to work with me
- Before any task bigger than one file: short plan first, wait for my OK.
- Work in small steps; stop after each step for review.
- If something is unclear or conflicts with this file, ask – don't guess.
- If unsure how a library/API works, say so instead of inventing it.
- Prefer the simplest working solution; mention advanced options as "later" ideas.