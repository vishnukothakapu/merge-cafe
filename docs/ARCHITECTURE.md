# Merge Café Architecture

## Product Architecture

Merge Café is a zero-backend, deterministic animated SVG generator powered by GitHub Actions.

```
GitHub Public API (REST + optional GraphQL)
          │
          ▼
  @merge-cafe/github
   ├── Fetch & validate public activity, repos, PRs, reviews, contributors, releases
   ├── Filter bots / self / exclusions
   ├── Score & pick up to 3 collaborators
   ├── Compute personal baseline & activity state (QUIET..RETURNING)
   └── Load / merge / persist .merge-cafe/state.json (permanent memories)
          │
          ▼
   @merge-cafe/core  (pure, deterministic, zero DOM / zero React)
   ├── Resolve theme assets, palette, weather, lighting, time of day
   ├── Generate deterministic character sprites (owner Bean + collaborators + companion)
   ├── Compose layered 320×120 pixel diorama with achievement slots
   ├── Merge adjacent same-color pixels into compact SVG <path> elements
   ├── Emit CSS @keyframes animations (async offsets, rare events, reduced-motion)
   └── Serialize sanitized, XML-escaped, self-contained SVG
          │
          ├──► @merge-cafe/action (bundled dist/index.js for GitHub Actions)
          ├──► @merge-cafe/cli    (local generation, preview, 9 demo fixtures)
          └──► apps/playground    (browser-live customization, URL sharing, export)
```

## Key Technical Decisions

1. **Logical Canvas**: `320 × 120` logical pixels (`viewBox="0 0 320 120"`), `shape-rendering="crispEdges"`, displayed responsively at `width="100%"` (ideal README width 830–960px). Aspect ratio 8:3 fits GitHub profile headers cleanly without overwhelming vertical height.
2. **Compact SVG Pixel Engine**: Instead of emitting one `<rect>` per pixel (~38,400 nodes), our compiler performs greedy 2D rectangle merging grouped by hex color into a single `<path fill="#rrggbb" d="Mx yhwvhz..."/>` per color per layer/frame. This guarantees exact pixel rendering everywhere while keeping standard animated scenes well under 500 KB (target ~80–250 KB).
3. **Animation Strategy**: Pure inline CSS `@keyframes` inside `<style>` with `steps(1, end)` for frame-by-frame pixel sprites (walking, typing, drinking, blinking, ear twitch, tail wag, steam rise, rain drop) and smooth `opacity`/`transform` for subtle lighting glows, distant vehicle lights, and clock hands. Every animation has asynchronous durations and negative delays, wrapped to gracefully disable under `@media (prefers-reduced-motion: reduce)` and a `--static` output mode. No JavaScript, no SMIL reliance issues, no `<foreignObject>`, no external fonts or URLs.
4. **Data Acquisition Strategy**:
   - Uses Node built-in `fetch` with strict timeouts, bounded retries/backoff, pagination caps, and Zod response validation.
   - Prefers public GitHub REST endpoints (`/users/{u}`, `/users/{u}/repos`, `/users/{u}/events/public`, `/repos/{o}/{r}/pulls`, `/repos/{o}/{r}/contributors`, `/repos/{o}/{r}/releases`, `/search/issues`) which work reliably with the default `GITHUB_TOKEN`.
   - Optionally queries GraphQL `contributionsCollection` for 365-day calendar fidelity when token permissions allow; gracefully degrades on `Resource not accessible by integration` or rate limits.
   - Never scrapes GitHub HTML and never fabricates real user activity.
5. **Determinism & Privacy**:
   - Collaborator sprites are derived via FNV-1a 32-bit hash + Mulberry32 PRNG from the lowercased GitHub username (or stable numeric public ID). Same user looks identical across every installation of Merge Café.
   - Zero central database. Persistent milestones live in `.merge-cafe/state.json` (schema v1).
   - No private repository details are fetched or rendered by default.
   - All untrusted GitHub strings are XML-escaped, length-bounded, and stripped of control characters.
6. **Playground Stack**: Vite + React + TypeScript + Tailwind CSS importing `@merge-cafe/core` directly in the browser. Zero server secrets, instant live preview, static deployment ready (GitHub Pages compatible).

## Known GitHub Limitations

- **Camo proxy caching**: External image hosts are proxied by `camo.githubusercontent.com`. Storing `merge-cafe.svg` directly in the repository (or an `output` branch) avoids stale proxy caching.
- **No JavaScript / `<foreignObject>`**: GitHub sanitizes SVGs heavily. All interactivity is omitted inside the README SVG; interactivity lives in the Playground.
- **`GITHUB_TOKEN` scope**: The built-in Action token is repository-scoped; GraphQL `contributionsCollection` may require a personal access token (optional). REST fallback works out of the box with zero extra secrets.
- **No custom fonts in SVG**: All pixel text (usernames, tiny speech bubbles, chalkboard hints) is rendered using our built-in 3×5 / 4×5 pixel bitmap font directly as merged SVG paths!
- **6-hour cron cadence**: GitHub Actions scheduled workflows may drift slightly under runner load. Merge Café skips committing when output is unchanged (ignoring volatile timestamps when unchanged).
