# Meeting Intelligence – Project Guide

A conversational AI assistant for meeting transcripts. Users upload transcripts
(speaker labels + timestamps), get extracted insights (summary, decisions, action items),
and ask questions answered with RAG; every answer cites the transcript moment
(speaker + timestamp).

This is an interview assignment. The goal is a **simple, solid, well-engineered** solution,
not a complex one. When in doubt, choose the simpler option and note the alternative
in `docs/decisions.md`.

## Repository layout
```
/
├── CLAUDE.md            # this file – rules for the whole repo
├── README.md            # written by me (see "README rule" below)
├── docker-compose.yml   # runs frontend + backend together
├── .env.example         # all env vars, no real secrets
├── docs/
│   ├── api-contract.md  # API shapes – single source of truth for both sides
│   ├── decisions.md     # short log of technical decisions (what / why / alternatives)
│   └── screenshots/
├── samples/             # sample meeting transcripts (.txt) for demo and tests
├── frontend/            # React + TS + Tailwind  → see frontend/CLAUDE.md, frontend/DESIGN.md
└── backend/             # FastAPI + RAG          → see backend/CLAUDE.md
```
Always read the CLAUDE.md of the folder you are working in, in addition to this file.

## Stack (decided – don't change without asking)
| Part              | Choice                                   |
|-------------------|------------------------------------------|
| Frontend          | React 18 + TypeScript (strict) + Vite + Tailwind CSS |
| Backend           | Python 3.11+ + FastAPI + Pydantic v2     |
| Embeddings        | `all-MiniLM-L6-v2` (sentence-transformers, local) |
| LLM               | Google Gemini Flash via `google-genai` (free tier) |
| Vector DB         | Chroma (local, persistent)               |
| Metadata store    | SQLite                                   |
| Packaging         | Docker + docker-compose                  |

## How the system works (keep this mental model)
Upload: transcript → parse (speaker, time, text) → chunk by speaker turns → embed (MiniLM)
→ store in Chroma (+ metadata) → Gemini extracts summary/decisions/action items → SQLite.

Question: rewrite follow-up into standalone question → embed → Chroma top-k
(filtered by meeting if selected) → relevance gate ("not found" without LLM call if weak)
→ Gemini answers with [S1] citations → validate citations → return answer + citations + trace.

## API contract
- Lives in `docs/api-contract.md`. Frontend types and backend schemas must match it exactly.
- JSON is camelCase. Errors always use `{ "error": { "code": string, "message": string } }`.
- Changing the contract = update `docs/api-contract.md`, backend schemas, frontend types
  and the frontend mock **in the same change**. Ask me before changing it.

## Common engineering rules
- Clean, readable code over clever code. Small functions, clear names, no dead code.
- One responsibility per file/module. No file over ~200 lines without a good reason.
- No new dependencies without asking me first.
- No secrets in code or git. Config comes from env vars; document every var in `.env.example`.
- Handle errors explicitly; never swallow exceptions silently.
- Every feature comes with tests. Don't mark a task done until lint, type-check and tests pass.
- No commented-out code, no stray print/console.log.
- Don't refactor or reformat files unrelated to the current task.

## Commands
- Run everything: `docker compose up --build`
- Frontend: see `frontend/CLAUDE.md`
- Backend: see `backend/CLAUDE.md`

## Git
- Small, focused commits. Message format: `type(scope): summary`
  (types: feat, fix, refactor, test, docs, chore; scope: frontend, backend, docs, infra).
  Example: `feat(backend): add speaker-turn chunker`
- Never commit `.env`, data folders (`backend/data/`), `node_modules`, or model caches.
- Don't commit or push unless I ask.

## README rule
- `README.md` must reflect **my** thinking. Do not write opinion sections for me
  (decisions, trade-offs, AI usage, "what I'd do differently").
- You may draft factual sections only: setup steps, commands, folder structure, env vars,
  API endpoints. Mark any draft clearly with `<!-- DRAFT: review -->`.

## Decision log
When you make or propose a technical choice, add 3–4 lines to `docs/decisions.md`:
what was chosen, why, alternatives considered, known limits. I will rewrite these in my own words.

## How to work with me
- Before any task bigger than one file: give a short plan, wait for my OK.
- Work in small steps; stop after each step for review.
- If a requirement is unclear or conflicts with this file, ask – don't guess.
- When you are unsure an API/library works the way you think, say so instead of inventing it.
- Prefer the simplest working solution; mention more advanced options as "later" ideas.