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
