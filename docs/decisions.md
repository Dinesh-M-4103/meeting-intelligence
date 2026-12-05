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
- **Limits:** the chunk settings (`CHUNK_MAX_CHARS=800`, `CHUNK_OVERLAP_TURNS=1`) and defaults (`TOP_K=5`, `MIN_RELEVANCE=0.3`, `GEMINI_MODEL=gemini-2.5-flash`) are first guesses to tune once chunking and retrieval exist. 800 characters because MiniLM reads about 256 tokens and each chunk also gets a context header.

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
- **What:** `app/rag/embeddings.py` wraps `all-MiniLM-L6-v2` (384 dims, normalised, batch 32, loaded lazily on first use and cached). Everything else uses the `Embedder` protocol; tests use `FakeEmbedder` (hashed bag-of-words), so no test downloads a model. Install torch from the CPU index first: `python -m pip install torch==2.15.0 --index-url https://download.pytorch.org/whl/cpu`, then `requirements.txt`.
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
