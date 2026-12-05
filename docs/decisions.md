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
- **Limits:** `vite.config.ts` allows the dev server to read `..`, and the Docker build context must include `samples/` (set the frontend build context to the repo root). Mock chat is keyword matching, not semantic search, and the mock only parses the bracket format, not real `.vtt` cues.
