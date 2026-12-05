# Decision log

Short log of technical decisions: what / why / alternatives / limits.

## Frontend

### ESLint (flat config) instead of oxlint
- **What:** `eslint` + type-aware `typescript-eslint` + react-hooks + react-refresh; `no-console` and `no-explicit-any` are errors. `npm run lint` lints `src/`.
- **Why:** oxlint's native Windows binary is blocked by Windows Application Control, so lint could not run.
- **Alternatives:** oxlint (faster, but unusable here); Biome (new tool, would need approval).
- **Limits:** slower than oxlint. TypeScript is pinned to `~6.0` because `typescript-eslint` does not support TypeScript 7 yet; revisit when it does.

### Self-hosted Inter via `@fontsource-variable/inter`
- **What:** Inter is bundled with the app and imported in `main.tsx`; `system-ui` is the fallback.
- **Why:** works offline and inside Docker, with no third-party request at page load.
- **Alternatives:** Google Fonts CDN (simpler, needs network); system font only (no extra file, less consistent look).
- **Limits:** adds one dependency and some font files to the bundle.

### Custom `cn()` instead of `clsx`
- **What:** a three-line helper in `src/lib/cn.ts` that joins truthy class names.
- **Why:** avoids a dependency for a trivial job.
- **Alternatives:** `clsx` / `tailwind-merge`.
- **Limits:** no conflict resolution between Tailwind classes (what `tailwind-merge` does) and no object/array syntax.

### API layer: one typed client, mock with identical signatures
- **What:** `api/client.ts` wraps `fetch` and turns every failure into `ApiError { code, message, status }`; a server that is down becomes `network_error` (status 0). `api/index.ts` picks real or mock modules by `VITE_USE_MOCK`; the mock modules are checked against the real ones with `typeof`.
- **Why:** the UI never knows which backend it talks to, so switching to the real backend is one env var.
- **Alternatives:** axios / TanStack Query (more features, new dependencies); MSW to mock at the network level (more realistic, more setup).
- **Limits:** `uploadMeeting` has no progress callback (`fetch` cannot report upload progress), so the UI shows an indeterminate state. Both mock and real code ship in the bundle.

### Mock meetings come from the shared `samples/` transcripts
- **What:** the three demo transcripts live in `../samples/*.txt` and are imported with Vite `?raw`. The mock starts empty; "Try with sample meetings" uploads these files through `uploadMeeting`, so it works the same against the real backend. The mock parses the same `[HH:MM:SS] Speaker: text` format and returns hand-written insights for the three samples (placeholder insights for other files). Meetings are kept in localStorage so deep links survive a refresh.
- **Why:** one source of demo data for frontend and backend; no sample-only API endpoint.
- **Alternatives:** duplicating the transcripts as TypeScript objects (drifts from the backend); a `/api/samples` endpoint (extends the contract).
- **Limits:** the samples are bundled at build time, so the Docker build context for the frontend must be the repo root (so `samples/` is inside the context). `vite.config.ts` allows the dev server to read `..` for the same reason. Mock chat is keyword matching, not semantic search. Only `.txt` uploads are accepted.

### Later idea: WebVTT support
- **What:** accept `.vtt` transcripts as well as `.txt`.
- **Why later:** `.txt` with `[HH:MM:SS] Speaker: text` is enough for the demo; `.vtt` needs a second parser on the backend and in the mock.
- **Limits:** the contract, backend parser, mock parser and upload validation would all change together.

## Frontend scope (one-day project)

### Scope cuts
- **Cut:** the cross-meeting OverviewPanel (home page right panel shows a hint instead), `?t=` line state in the URL, MobileTabBar (small screens simply stack), the large drop area on the welcome screen (it has an Upload button; the drop area lives in the upload dialog), and tests beyond formatTime, Dropzone, ChatInput and CitationChip.
- **Why:** one day for the whole project; chat with citations, insights and the transcript are the core of the demo.
- **Later:** an overview of open action items across meetings; deep links to a transcript line that survive a refresh; a mobile tab bar; tests for `useChat`, `Message` and the upload flow. `CLAUDE.md` says every feature gets tests, so this is a known gap.
- **Limits:** a jump to a transcript line is kept in router state, so it survives a refresh in the same tab but cannot be shared as a link. The 3-column layout needs 1024px; below that the panels stack.

### Citation and timestamp clicks use router state
- **What:** clicking a citation chip or an insight timestamp navigates to `/meetings/:id` with `{ jumpToIdx }` in the router state. The meeting page switches to the Transcript tab, scrolls to the line and highlights it for 2 seconds (a CSS animation that replays when the line remounts).
- **Why:** no URL format to design, and the chat, insights and transcript features stay independent: the pages wire them together with callbacks.
- **Alternatives:** `?t=<seconds>` query parameter (shareable, but cut for time); a global store.
- **Limits:** see above.

### The conversation lives in a provider, not in ChatPanel
- **What:** `ChatProvider` holds messages, loading and error for the whole app; `ChatPanel` only chooses the scope (all meetings or this meeting).
- **Why:** clicking a citation navigates to another page, which would otherwise remount the chat and lose the conversation.
- **Alternatives:** one layout route containing the chat (fewer providers, but pages would no longer be one file per route).
- **Limits:** one conversation for the whole app; it is not saved across a full page reload.

### Native `<dialog>` for modals
- **What:** `Dialog` uses the browser's `<dialog>` with `showModal()`.
- **Why:** focus trapping, Esc and focus return come from the browser, so there is no custom focus code to maintain.
- **Alternatives:** a custom portal with a hand-written focus trap.
- **Limits:** jsdom does not implement `showModal`, so tests that open dialogs need a small stub.

### Test tooling
- **What:** Vitest + React Testing Library + jsdom. `@testing-library/dom` is installed too because Testing Library requires it as a peer dependency. Tests use `fireEvent` instead of `@testing-library/user-event`, and plain assertions instead of `jest-dom`, to avoid two more packages.
- **Limits:** `fireEvent` does not simulate real typing or focus movement.

## Backend

### FastAPI with a `create_app()` factory
- **What:** `app/main.py` builds the app in `create_app(settings)` and also exposes `app = create_app()` for `uvicorn app.main:app`. Routers live under `/api`.
- **Why:** tests can build an app with their own settings and extra routes; FastAPI gives typed request/response models and the Pydantic v2 schemas the API contract needs.
- **Alternatives:** Flask (no built-in validation or typing), Django (too heavy), a global app only (harder to test).
- **Limits:** importing `app.main` reads the settings and configures logging, so keep module-level work there small.

### Settings with pydantic-settings
- **What:** one `Settings` class in `app/config.py`, read from environment variables or `backend/.env`, cached by `get_settings()`. The Gemini key is a `SecretStr`; `CORS_ORIGINS` is a comma-separated list; invalid values (for example `MIN_RELEVANCE=1.5`) stop startup.
- **Why:** typed, validated config with every variable documented once in `.env.example`.
- **Alternatives:** `os.environ` calls spread through the code (no validation); python-dotenv alone.
- **Limits:** the chunk settings (`CHUNK_MAX_CHARS=800`, `CHUNK_OVERLAP_TURNS=1`) and defaults (`TOP_K=5`, `MIN_RELEVANCE=0.22`, measured in Module 6, `GEMINI_MODEL=gemini-3.5-flash-lite`) are first guesses to tune once chunking and retrieval exist. 800 characters because MiniLM reads about 256 tokens and each chunk also gets a context header.

### JSON logs with a request id
- **What:** one JSON object per line (`ts`, `level`, `msg`, `request_id`, extra fields). A small ASGI middleware sets `X-Request-ID` (it keeps a safe client-sent id, otherwise makes one) and logs method, path, status and duration. Uvicorn's own logs go through the same formatter.
- **Why:** easy to read in a terminal today and easy to search or ship to a log tool later; one id ties together every line of a request, including a stack trace.
- **Alternatives:** plain-text logs (harder to filter); `structlog` or `python-json-logger` (a new dependency for a 40-line formatter).
- **Limits:** no log rotation or log shipping; the query string is not logged, on purpose.

### One error shape for every failure
- **What:** `AppError(code, message, status)` plus handlers for HTTP errors (unknown route, wrong method), validation errors and unexpected exceptions; all return `{ "error": { "code", "message" } }`. Unexpected errors log the stack trace and return a generic message.
- **Why:** the frontend handles one shape, and internal details never reach the client.
- **Limits:** validation errors report only the first problem.

### Transcript parser: one utterance per line, strict format
- **What:** `app/ingest/parser.py` turns `[HH:MM:SS] Speaker: text` (or `[MM:SS]`) lines into utterances. Every line stays its own utterance; a line without a timestamp is appended to the previous one. A first `Title: ...` line (or the file name) gives the title. Unusable input raises `ParseError` (`empty_transcript` or `invalid_format`); odd but usable input (backwards times, skipped lines) is kept and reported in `warnings`.
- **Why one utterance per line:** citations must point at exact lines, so we do not merge consecutive lines of the same speaker. Grouping into chunks is the chunker's job and can change without touching the stored transcript.
- **Why a strict format:** one documented format is predictable and cheap to test, and a wrong guess about an unknown format would silently produce wrong citations. A malformed line that starts like a timestamp (`[75:10] ...`) is skipped with a warning instead of being glued onto the previous line.
- **Alternatives:** guessing many formats (Zoom, Teams, WebVTT, SRT); an LLM to structure free text (slow, costly, can invent timestamps).
- **Also:** the text is cleaned before parsing (BOM and zero-width characters removed anywhere, every Unicode line break splits a line), and plain lines that follow a skipped line are skipped too, so words are never credited to the wrong speaker. A speaker line with an empty body keeps the next lines as its text.
- **Limits:** only the bracket format, `.txt` only (WebVTT is a later idea); timestamps below 60 for minutes and seconds; a speaker name is at most 60 characters and cannot contain a colon; warnings beyond 10 per kind are only counted.

### Chunker: speaker-turn chunks, 800 characters, 1-turn overlap, context header
- **What:** `app/ingest/chunker.py` packs consecutive whole utterances (one `[mm:ss] Speaker: text` line each) into chunks of at most 800 characters, measured on `embed_text` (header included). The next chunk starts with the last utterance of the previous one. An utterance that cannot fit in a chunk on its own is cut on sentence ends, then on words, and every part keeps its speaker, time and utterance idx. Chunk ids are `<meeting_id>-<seq:04d>`, so re-indexing a meeting gives the same ids.
- **Why speaker turns:** a turn is the natural unit of meaning in a conversation, so a chunk never starts in the middle of someone's sentence, and every chunk can cite exact lines (speaker + time). Fixed-size character windows would cut turns apart and lose who said what.
- **Why 800 characters:** MiniLM reads about 256 tokens (roughly 1000 characters) and silently ignores the rest, and the header takes about 70 characters. On the three samples that gives 7–10 chunks per meeting averaging 670–720 characters (max 785), about 5 turns each: enough context for an answer, small enough that one chunk is about one topic. Whole sample set, chunks at overlap 1: 500 chars → 53, 800 → 25, 1200 → 15.
- **Why 1-turn overlap:** a question and its answer are usually adjacent turns; repeating the last turn keeps them together when a boundary falls between them. It costs about 4 extra chunks across the three samples (21 without overlap, 25 with 1, 30 with 2). If the repeated turn leaves no room for new text, it is dropped, so every chunk adds at least one new line and the loop always ends.
- **Why a context header:** a turn like "Fine, I can test it Thursday" means little alone. The header (`Meeting: <title> | <start>–<end> | Speakers: <names>`) is embedded with the text so searches that mention a meeting or a person match better. The LLM and the UI use `text` without the header.
- **Alternatives:** fixed windows with overlap (cuts turns, no exact citations); one chunk per utterance (too short to embed well, many chunks); topic segmentation with an LLM (slow, costly, not repeatable); larger chunks (diluted embeddings, vague citations).
- **Limits:** `end_s` is the time of the last line in the chunk because utterances have no end time. Sentence splitting is a simple regex, so an abbreviation like "Dr." can cause a cut, but this only matters for utterances longer than a chunk. A single word longer than a chunk is kept whole. Numbers above come from three small samples; tune `CHUNK_MAX_CHARS` and `CHUNK_OVERLAP_TURNS` once retrieval can be evaluated.

### Embeddings: MiniLM via sentence-transformers, CPU-only torch
- **What:** `app/rag/embeddings.py` wraps `all-MiniLM-L6-v2` (384 dims, normalised, batch 32, loaded lazily on first use and cached). Everything else uses the `Embedder` protocol; tests use `FakeEmbedder` (hashed bag-of-words), so no test downloads a model. Install torch from the CPU index first: `python -m pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu`, then `requirements-dev.txt` (or `requirements.txt` for runtime only).
- **Why:** free, local, no API key or rate limit, good enough for English meeting speech, and 384 dims keep the index small. The CPU wheel avoids a multi-GB CUDA download we cannot use on the free tier.
- **Alternatives:** Gemini embeddings (network call per chunk, shares the free quota); a larger model such as bge-base (better recall, slower, 768 dims); Chroma's built-in ONNX embedder (fewer dependencies, but hides the model behind Chroma and is harder to fake).
- **Limits:** about 256 tokens per input (the three samples peak at 226, see `python -m app.scripts.measure_chunks`); first call loads the model (about 1 s warm cache, longer on first download); English-centric.

### Vector store: one Chroma collection with a meeting filter, cosine similarity
- **What:** `ChromaVectorStore` keeps all chunks in one persistent collection `chunks` (`DATA_DIR/chroma`). Each chunk carries `meeting_id` metadata, and a search with selected meetings uses `where meeting_id $in [...]`. We always pass our own embeddings. The collection stores the embedding model name and raises `VectorStoreError` on a mismatch.
- **Why one collection:** "ask across all meetings" is one query instead of N merged ones, deleting a meeting is a metadata delete, and there is no collection lifecycle to manage.
- **Why cosine:** vectors are normalised and MiniLM is trained for cosine; `similarity = 1 - distance` gives a 0..1 score that the relevance gate (`MIN_RELEVANCE`) can use directly.
- **Alternatives:** one collection per meeting (hard filter for free, but cross-meeting search needs merging and ranking across collections); plain numpy or SQLite vectors (simplest at this size, but no persistence work done for us and not what a real system would use).
- **Limits:** a different embedding model needs a fresh index; the filter is applied inside Chroma, so very small `top_k` with a heavy filter can return fewer hits than exist.

### SQLite repository without an ORM
- **What:** `app/db/repository.py` uses stdlib `sqlite3` with three tables (meetings, utterances, insights), foreign keys on and `ON DELETE CASCADE`. The file is `DATA_DIR/meetings.db`; the schema is created when the repository is opened. Insights are stored as one JSON document per meeting.
- **Why:** three tables and six queries do not justify an ORM or migrations; plain SQL is easy to read and review. Utterances stay in SQLite (the source of truth for the transcript view) while Chroma only holds searchable chunks.
- **Alternatives:** SQLAlchemy/SQLModel (more code and a dependency for no gain here); JSON files (no cascade, no transactions); storing insights in normalised tables (not needed, we never query inside them).
- **Limits:** no migrations, so a schema change means a new `data/` folder for now; one connection shared across threads (`check_same_thread=False`), fine for a single-user demo but not for heavy concurrent writes.

### LLM: Gemini Flash through one module (`rag/llm.py`)
- **What:** `GeminiLLM` uses the official `google-genai` SDK with `GEMINI_MODEL` (default `gemini-3.5-flash-lite`, tested with the real API), temperature 0.1 and a 60 s timeout. All calls go through the `LLM` protocol (`generate_text`, `generate_json`), so tests use `FakeLLM`. Rate limits (429), server errors (5xx) and unusable output (empty or invalid JSON), timeouts and connection errors are retried up to 3 attempts with exponential backoff plus jitter (about 1-2 s, then 2-3 s); every other API error (400, 401, 403...) is not retried. Failures become `AppError` `llm_rate_limited` (429) or `llm_unavailable` (502). Logs carry task, model, tokens, latency and attempts, never the key or the prompt.
- **Why:** a free tier, fast, and big enough context to read a whole transcript in one call. One module means one place for retries, error mapping and logging.
- **Alternatives:** a larger Gemini model (better answers, slower, tighter free quota); the SDK's own retry option (less control over which errors are retried and what we log); an LLM framework such as LangChain (a heavy dependency for two calls).
- **Limits:** timeouts and connection errors are retried like 5xx and end as `llm_unavailable` (google-genai 3.x uses the `httpx2` package, so both `httpx` and `httpx2` transport errors are caught); the free tier has a daily quota that retries cannot fix. `AppError` moved to `app/errors.py` (no FastAPI import) so `rag/` can raise it; `api/errors.py` still re-exports it.

### Structured JSON output for insights
- **What:** `generate_json` passes a Pydantic model as the Gemini `response_schema` (with `application/json`) and validates the reply with the same model. Optional fields are required-but-nullable, so the model must always say "null" instead of leaving a field out.
- **Why:** the schema is enforced by the API, so there is no regex or "please return JSON" prompt, and a reply that does not fit is caught by Pydantic and retried.
- **Alternatives:** asking for JSON in the prompt and parsing it (fragile, markdown fences); function calling (same effect, more setup).
- **Limits:** the schema guarantees shape, not truth, which is why the grounding check below exists. The schema is a private model in `rag/insights.py` (snake_case); the API models in `schemas.py` are camelCase.

### Insights are extracted once at upload time
- **What:** `extract_insights` makes one LLM call over the whole transcript when a meeting is uploaded and the result is stored in SQLite. If the LLM fails, the upload still succeeds with empty insights and a warning (`InsightsResult.warning`); a transcript above `MAX_TRANSCRIPT_CHARS` (default 60,000) is rejected with `transcript_too_long`.
- **Why upload time:** the questions "what did we decide?" or "who owns what?" are aggregate questions across a whole meeting. RAG with top-k chunks answers them badly, because the answer is spread over the transcript, and the right answer is the same every time. Extracting once also makes the insights panel instant and free to open.
- **Alternatives:** extract on demand (slow, costs a call per view); answer aggregate questions only through chat (incomplete lists); map-reduce over chunks for long transcripts (a later idea, needed above 60,000 characters, about 15,000 tokens).
- **Limits:** insights can be out of date if the prompt changes (`PROMPT_VERSION` is logged, there is no re-extraction yet); relative dates such as "Friday" are resolved against the upload date, because transcripts carry no date.

### Timestamp grounding check
- **What:** after the LLM call every timestamp is compared with the real utterance times. An exact match is kept, a timestamp within 30 s of a real line snaps to the nearest line, and anything else becomes `null` with a warning. Speakers are matched (case-insensitively) to names in the transcript, a due date must be a real ISO date, and empty or duplicate items are removed. Timestamps are written in the transcript format (`mm:ss`, `h:mm:ss`).
- **Why:** a link that jumps to the wrong moment is worse than no link, and models do invent or round timestamps. The check is plain code, so it is cheap and testable.
- **Alternatives:** trust the model (wrong links); ask the model for the utterance index instead of a time (more robust, but a worse fit for the contract and harder for the model to produce); verify with a second LLM call (slow, costly).
- **Limits:** a timestamp can snap to the wrong line if two lines are close together, and the check cannot tell whether the line really supports the claim.

### Contract change: `risks` added to Insights
- **What:** `Insights.risks: Risk[]` with `Risk = { text, speaker | null, timestamp | null }` for risks, blockers, concerns and open questions. Updated in `CLAUDE.md`, `backend/app/schemas.py`, `frontend/src/api/types.ts`, the mock `sampleInsights.ts` and the insights panel ("Risks & open questions").
- **Why:** proposals that were not agreed (the Postgres 16 upgrade, the Friday deploy freeze, the Team Plus tier) are not decisions, but they matter to the team. Without a place for them they were either lost or wrongly listed as decisions.
- **Alternatives:** an `openQuestions` list plus a separate `risks` list (finer, but the split is blurry and the UI would show two near-identical sections); a `status` field on decisions (mixes agreed and not agreed in one list).
- **Limits:** one list mixes risks and open questions; split it later if the UI needs to.

### Insights: due dates and the year fix (in code, not in the prompt)
- **What:** `due` keeps the meeting's own words ("next sprint", "end of month"); the model writes `YYYY-MM-DD` only for an exact date. In `insights.py`, an ISO date earlier than the meeting date gets one year added; if it is still earlier, it is kept as it was. The UI shows a date as a date and any other text as it is (`formatDue`).
- **Why in code:** models pick the wrong year for dates after New Year ("January 5th" in a December meeting became 2026). The rule is deterministic and tested, a prompt rule is not.
- **Alternatives:** tell the model the year in the prompt (it still gets it wrong sometimes); drop dates the model is unsure of.
- **Limits:** the "meeting date" is the upload date, because transcripts carry no date. A past meeting uploaded after its own due dates have passed gets those dates pushed one year ahead. A real meeting date (from the file name or a form field) would fix this. Also, with the version 3 prompt the model mostly writes free text ("Friday, December 18th") for dates without a year, so the year fix is rarely exercised on real output; a rule like "use ISO whenever a calendar date is named" is a prompt change to try.

### Known extraction limitations
- Staff availability ("Elena is off December 10th") is sometimes listed as a risk even when it threatens nothing.
- Postmortem risks can mix past causes with future risks.
- Some concerns are dropped (for example the 2,300-account migration guide in the launch sync), and a proposal is not always written as "proposed but not approved".
- Dates inside the summary are not corrected (the launch sync summary said "January 12th, 2026").
- **Later mitigation:** an evaluation set of transcripts with expected items, then prompt iteration against it; or a second "critic" pass that checks the first result against the transcript.

### Two-path answering: insights vs RAG, chosen by a keyword router
- **What:** `rag/router.py` sends a question to one of three paths with fixed rules on the lower-cased text without punctuation. A whole-message greeting or thanks gets a canned reply (no LLM call). Words such as decided, decision(s), agreed, action item(s), to-do, tasks, next steps, follow-ups, risk(s), concern(s), blocker(s), open question(s), summary, overview, recap or topics use the insights path. Everything else uses RAG. The reason is returned and shown in the trace.
- **Why two paths:** "what did we decide?" or "list the action items" are aggregate questions. Top-k chunks cannot answer them completely, because the answer is spread over the whole meeting. The insights, extracted once at upload, hold the complete list, and each item points at its transcript line, so citations still work. Specific questions ("who said what about Postgres?") need the transcript text, which is what RAG retrieves.
- **Why a keyword router, not an LLM classifier:** it costs no call and no latency, gives the same result every time, is trivial to test and to explain, and can be read in 30 lines. An LLM classifier handles odd phrasing better but adds a call per question and a way to be wrong that is hard to reproduce.
- **Alternatives:** an LLM (or embedding) classifier; always RAG with a bigger top-k (still incomplete, and the context gets long); always insights (cannot answer detail questions).
- **Limits:** a specific question that contains a keyword goes to the insights path ("Who writes up the Postgres risks?"), which only holds the extracted lists. `decide` was added to the keyword list because "what did we decide" is the most common phrasing. A follow-up is routed after it is rewritten into a standalone question, but a greeting is detected on the original text, so thanks never costs a rewrite call. The insights path falls back to RAG when no insights are stored, and also when the model finds no answer in them (this costs a second LLM call; the trace reason says which). A second answer of "not found" is final.

### Relevance gate and threshold (`MIN_RELEVANCE=0.22`)
- **What:** after the vector search, only chunks with cosine similarity of at least `MIN_RELEVANCE` become sources. If none do, the answer is the fixed sentence "I couldn't find that in the meeting transcripts." with `notFound=true` and no LLM call.
- **Why 0.22:** measured with the real MiniLM on the three samples. The best chunk scored 0.28-0.68 for 12 answerable questions and 0.03-0.18 for 8 unrelated ones, so 0.22 separates them. The earlier guess of 0.3 rejected "Who owns PLAT-412?" (0.29).
- **Why a gate:** the LLM is not asked questions the meetings cannot answer, which saves a call and prevents made-up answers.
- **Alternatives:** no gate and trust the prompt (a model will often answer anyway); a gate on the score gap between hits; a reranker.
- **Limits:** the numbers come from 20 questions on 3 short meetings. Short questions about one small fact can fall below the threshold ("Who is out on December 10th?" scored 0.18 although the answer is in the transcript), because a chunk covers several topics and dilutes the match. That is the vector-only limit that the hybrid idea below addresses.

### Citation validation
- **What:** the model must end each factual sentence with `[S1]`-style ids. `guardrails.py` reads `[S1]`, `[S2][S3]` and `[S1, S2]`, keeps only ids that were really provided, removes the others from the text, and builds `Citation` objects only for valid ones. `grounded` is true when at least one citation is valid (or the answer is "not found"). If the model answers with the not-found sentence, citations are dropped and `notFound` is set. Everything inside a source is defanged so a transcript cannot add a fake `<source>` tag.
- **Why:** a citation is only worth showing if it points at something the model was given. The check is plain code, so it cannot be argued out of it by a prompt.
- **Alternatives:** trust the model's citations; an LLM judge that checks each sentence against its source (slow, costly, later idea).
- **Limits:** the check proves a cited source exists, not that it supports the sentence. An answer with no citation is returned but marked `grounded=false`.

### Rollback on a failed ingest
- **What:** `ingest_meeting` saves to SQLite, then chunks, embeds and indexes. If any of these fails, the meeting is deleted from SQLite and Chroma and `AppError("ingestion_failed")` is raised. If only the insights fail, the meeting is kept with empty insights and an error is logged. A transcript too long for insights is rejected and removed.
- **Why:** two stores cannot be updated in one transaction, so a failure between them could leave a meeting with a transcript but no search index, which looks like it works and then answers "not found". Deleting is simpler and safer than repairing.
- **Alternatives:** write to Chroma first (same problem the other way round); a "status" column and a retry job (more machinery than a demo needs); one transaction by storing vectors in SQLite.
- **Limits:** a crash of the process between the steps still leaves a half meeting; a start-up check that compares the two stores would catch it. Insights take a Gemini call, so an upload takes a few seconds longer.

### Retrieval is vector-only for now; hybrid BM25 + RRF is a later idea
- **What:** retrieval is cosine search over MiniLM embeddings only.
- **Why:** it is the simplest thing that works and is enough to show the whole pipeline.
- **Later idea:** hybrid search, which adds a keyword (BM25) ranking and merges the two lists with reciprocal rank fusion (RRF). It would help exact terms such as ticket ids ("PLAT-412"), names and dates, which embeddings match weakly, and it would fix cases like the 0.18 score above. It needs a keyword index next to Chroma and an evaluation set to prove it helps.

### Answer quality with `gemini-3.5-flash-lite`
- The model sometimes answers "not found" although the source holds the answer ("Who owns the CSV export?"), and its answers to the same question vary between runs even at temperature 0.1. The prompt allows combining lines and asks for a partial answer instead of "not found", which fixed "Who owns PLAT-412?". A larger model, or an evaluation set to tune the prompt, is the next step.

### API layer: thin routes, services built once at start-up, blocking work in the thread pool
- **What:** `api/meetings.py` and `api/chat.py` only validate input (file type, size, UTF-8, request shape), call `rag/`, and return schemas. A `RagDeps` bundle (SQLite repository, Chroma store, MiniLM embedder, Gemini client) is created once in the FastAPI lifespan, and the embedding model is loaded there, so the first upload is not slow. `create_app(settings, deps)` takes fakes for tests. Routes are plain `def`, so FastAPI runs them in its thread pool and embedding or Gemini calls never block the event loop. Until the services exist, routes answer `503 not_ready`.
- **Why:** one place builds the services, tests swap them without patching, and the sync-route thread pool is the simplest way to keep a slow call from freezing other requests.
- **Alternatives:** `async def` routes with `run_in_threadpool` around every call (more code for the same effect); a dependency-injection library; creating the services on the first request (slow first upload, and a failure shows up late).
- **Limits:** the thread pool has a default size of 40, which is enough here. A missing `GEMINI_API_KEY` stops the server at start-up with a clear message instead of failing later. SQLite uses one shared connection, so the repository holds a lock around every method; writes are serialised, which is fine for a single-user demo.

### Health reports readiness, not only liveness
- **What:** `GET /api/health` returns `{ status, modelLoaded, dbReachable }`: `200 "ok"` when the model is loaded and the database answers, `503 "degraded"` otherwise. The contract in `CLAUDE.md`, the backend schema, the frontend type and the mock were updated together.
- **Why:** a container health check and the UI banner then mean "can serve requests", not just "the process exists".
- **Alternatives:** always 200 with flags (a plain `curl -f` health check would never fail); separate `/live` and `/ready` endpoints (more surface for one app).
- **Limits:** the model is loaded before the server accepts requests, so "degraded" mostly shows a broken database or a start-up still in progress.

### Delete order and upload checks
- **What:** deleting a meeting removes the SQLite rows first and the Chroma chunks second; a missing meeting is `404`. Uploads must end in `.txt` (415), be at most `MAX_UPLOAD_MB` (413, checked from the reported size and again while reading), decode as UTF-8 with an optional BOM (422), and parse (422 with the parser's code).
- **Why this order:** if the second step fails, the leftover chunks belong to an unknown meeting and are ignored when answering; the other order could leave a meeting that looks fine but has no search index.
- **Limits:** only the file name is checked for the type, not the content type, because browsers and OSes report `.txt` inconsistently. Orphaned chunks after a failed delete are not cleaned up until a start-up consistency check exists.

## Citation focus line (`focusUtteranceIdx`)
- **What:** each citation names the one transcript line it is about. After validation, the backend takes the answer sentence that carries `[Sn]` and picks the utterance inside the cited chunk with the most shared content words (stopwords ignored, speaker name counts; ties and no overlap go to the earliest). Insights sources already point at one line, so their focus is that line. The chip shows that line's speaker and time and the click scrolls to and highlights it.
- **Why:** a chunk spans several turns, so "first speaker + chunk start" often labelled and opened the wrong line.
- **Alternatives:** ask the LLM to cite line numbers (more tokens, more ways to be wrong); embed each sentence and compare (extra model calls); send the focus speaker/time in the contract (the frontend reads them from the quoted text instead, to keep the contract to one new field).
- **Limits:** word overlap misses paraphrases, so it can pick a neighbouring line; the chip label is read from `Citation.text`, so it depends on the `[mm:ss] Speaker: text` format and falls back to the chunk's first speaker if that ever changes.

## Home / Ask / Meeting routes and collapsible sidebar
- **What:** `/` is a Home page that is always reachable (welcome screen when empty, otherwise meeting cards); `/ask` is the chat over all meetings; `/meetings/:id` is the meeting workspace and starts with the sidebar collapsed. The sidebar choice is saved in localStorage (every access wrapped in try/catch). The chat state lives above the router, so the conversation survives navigation.
- **Why:** the old "/" switched between welcome and workspace depending on data, so it could not be reached once meetings existed.
- **Alternatives:** the cards first fetched each meeting for its counts (N+1 requests); that was replaced, see "Insight counts on the meeting list" below.
- **Limits:** none known beyond the browser-only checks.

## Citation tooltip, chat actions, insights extras
- **What:** the citation tooltip is rendered in a portal with `position: fixed` and placed from the chip's bounding box (above, flips below, kept 8px inside the viewport; recalculated on scroll/resize). It opens on hover and focus and Esc closes it. Copy, "New chat" (confirm above 2 messages) and the "/" shortcut are small additions to the chat. "Copy as Markdown" and the speaker talk-time bars are computed in the browser from data we already have (no LLM).
- **Why:** an absolutely positioned tooltip is clipped by any panel with `overflow`, and these actions are cheap quality-of-life features.
- **Alternatives:** a tooltip/popover library (new dependency, not allowed); the CSS Anchor Positioning API (not available in every browser yet). The tooltip position is set with `element.style` from a layout effect because it depends on measurements; there is no inline `style` prop in the JSX.
- **Limits:** talk time is share of words, not of speaking time (the transcript has no end times); percentages are rounded and can add up to 99 or 101.

## Insight counts on the meeting list (N+1 avoided)
- **What:** `Meeting` (and so `MeetingDetail`) now has `decisionCount`, `actionItemCount` and `riskCount`. The repository reads them in the same query that lists the meetings: a LEFT JOIN on the stored insights JSON and SQLite's `json_array_length`, with 0 for a meeting that has no insights or no such list. The Home cards use them and no longer fetch each meeting.
- **Why:** opening Home with N meetings made N extra requests, each one loading a whole transcript just to count three lists.
- **Alternatives:** store the counts in their own columns (needs a migration and two places to keep in sync); count in Python after loading every insights row (still reads every JSON, only saves the requests). Counting in SQL keeps the insights table as the single source.
- **Limits:** relies on the SQLite JSON functions (built in since 3.38 and in the Python 3.12 build used here) and on the stored camelCase keys (`decisions`, `actionItems`, `risks`); a test covers both.

## Conversations per scope
- **What:** the chat keeps a separate conversation for "all meetings" and for each meeting id, in one provider above the router. Switching meetings shows that meeting's own conversation; the history sent with a question (last 4 turns) comes only from the current scope; "New chat" clears only the current scope; deleting a meeting removes its conversation, and an answer that arrives after a reset is dropped. Each scope waits for its own answer, so two scopes can be loading at once.
- **Why:** one shared thread showed meeting A's messages under meeting B and sent them to the backend as history for B's questions.
- **Alternatives:** clear the chat on every navigation (loses the conversation when you open a citation); label each message with its meeting (still mixes history).
- **Limits:** conversations live in memory only, so a page reload clears them all; a scope that is never reset or deleted keeps its messages until reload.

## Grounded flag on the insights path
- **What:** an answer from the insights route (summary, decisions, action items, risks) that is not "not found" counts as grounded even when it has no `[Sn]` citation. The RAG route is unchanged: no valid citation still means ungrounded.
- **Why:** "Summarize the meeting" showed the "may not be fully supported" warning although it was written from the stored summary, which has no transcript line to cite.
- **Alternatives:** cite the summary against some transcript line (a chip that points nowhere useful); only soften the warning text in the UI.
- **Limits:** on this route the flag no longer proves that a transcript line backs each sentence; the notes themselves come from the extraction step, whose own grounding check is the only guard.

## Docker packaging
- **What:** the backend image installs CPU-only PyTorch first, then runtime-only `requirements.txt`, and downloads the embedding model at build time (`HF_HUB_OFFLINE=1` at run time), so the container needs no network except for Gemini and the first upload is fast. It runs as a non-root user with `/data` as a named volume and a `HEALTHCHECK` on `/api/health`. The frontend image builds the app (context = repo root, for `../samples`) and serves it with nginx, which forwards `/api` to the backend and falls back to `index.html` for client routes; the app uses a relative API URL there, so there is no CORS. Compose starts the frontend only after the backend is healthy.
- **Why:** the default torch wheel adds gigabytes of unused CUDA libraries; a model downloaded at start-up makes the first run slow and fails offline; one origin avoids CORS settings.
- **Alternatives:** a multi-stage build with a venv copy (smaller image, more Dockerfile); downloading the model into the volume on first start (smaller image, needs network at run time); one container with the API serving the static files (fewer containers, mixes two jobs).
- **Limits:** the backend image also contains only `requirements.txt` (runtime); pytest, ruff and httpx live in `requirements-dev.txt`. Changing `EMBEDDING_MODEL` needs the same value as a build argument, and a new index. `GEMINI_API_KEY` comes from `backend/.env` through `env_file`, so it is visible in `docker inspect`.

## Evaluation harness
- **What:** `python -m evals.run` indexes the four sample meetings with the real embedding model and runs 16 questions (10 specific with an expected meeting and time range, 3 aggregate, 3 unanswerable) through the same search, relevance gate and router as the app, without calling the LLM. A chunk is a hit when it is from the expected meeting and its time span overlaps the expected range. `--answers` also runs the whole pipeline with Gemini and checks that a cited focus line lies inside the range. The report is `docs/eval-report.md`; notes written by hand below its marker survive a re-run.
- **Why:** MIN_RELEVANCE, chunk size and the router were set by looking at a few examples; a repeatable run shows what a change does to them.
- **Alternatives:** an LLM judge for answer quality (costs quota, adds its own errors); a larger public QA set (not about meetings with speakers and timestamps).
- **Limits:** 16 questions on four short meetings is too small for fine comparisons: one question moves hit@1 by 10 points. The questions were written before the first run and were not tuned to it. All meetings are searched together, which is harder than searching one. The router test uses the original question only, not a rewritten follow-up.

## README screenshots with Playwright
- **What:** `scripts/screenshots.mjs` drives the installed Google Chrome (`channel: 'chrome'`) with `playwright`, a devDependency of `frontend/`, against the running Docker stack and writes `docs/screenshots/01…08-*.png`. Answers are real Gemini answers.
- **Why:** the screenshots can be regenerated with one command instead of being taken by hand.
- **Alternatives:** taking them manually; `@playwright/test` (a test runner we do not need); Playwright's own browser download (large, not needed when Chrome is installed).
- **Limits:** needs Chrome and a running stack; answer wording changes between runs; the script lives outside `src/` and is not part of the test suite.
