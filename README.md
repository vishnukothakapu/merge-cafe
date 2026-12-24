<div align="center">
  <h1>☕ Merge Café</h1>
  <p><strong>Your GitHub activity, turned into a living pixel-art café.</strong></p>
  <p>Every commit brings your café to life. Every collaboration brings a friend through the door.<br/>Work, rest, celebrate releases, and collect memories as your open-source journey unfolds.</p>
  <p>
    <a href="#install-in-60-seconds">Install in 60 Seconds</a> ·
    <a href="#themes">Explore Themes</a> ·
    <a href="#collaborator-visits">Collaborator Visits</a> ·
    <a href="https://github.com/marketplace/actions/merge-cafe">Marketplace</a> ·
    <a href="#local-development">Local Playground</a>
  </p>
  <br />
  <img src="./examples/midnight/cafe.svg" alt="Merge Café — Midnight Café animated pixel-art scene" width="900" />
</div>

---

- **Your own little world** — A cozy animated café that lives right inside your GitHub profile README.
- **Friends drop by for coffee** — Real developers who review, merge, or contribute to your public repositories visit your café with consistent, recognizable pixel-art characters.
- **Memories that stay** — First merged PR, first release, star milestones, anniversaries, and frequent collaborators unlock permanent decorations kept in `.merge-cafe/state.json`.
- **Kind by design** — No dead pets, no broken streaks, no guilt. Quiet days simply mean reading a book by the rain while the cat naps.

## Install in 60 Seconds

1. Create `.github/workflows/merge-cafe.yml` in your profile repository (`<username>/<username>`):

```yaml
name: Merge Café

on:
  schedule:
    - cron: '17 */6 * * *'
  workflow_dispatch:

permissions:
  contents: write

concurrency:
  group: merge-cafe
  cancel-in-progress: false

jobs:
  generate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: vishnukothakapu/merge-cafe@v1
        id: cafe
        with:
          username: ${{ github.repository_owner }}
          theme: midnight
          pet: cat
          visitors: true
          token: ${{ secrets.GITHUB_TOKEN }}
      - name: Commit updated café
        if: steps.cafe.outputs.changed == 'true'
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
          git add merge-cafe.svg .merge-cafe/state.json
          git commit -m "chore(merge-cafe): update café scene"
          git pull --rebase --autostash
          git push
```

2. Add the generated SVG to your profile `README.md`:

```markdown
![My Merge Café](./merge-cafe.svg)
```

3. Trigger **Actions → Merge Café → Run workflow** once to brew your first scene.

> **Using the default `GITHUB_TOKEN`:** Works out of the box using GitHub's public REST APIs (`/users`, `/repos` capped to 100 recently pushed public repos, `/events/public`, `/contributors` and `/releases` on top 3 owned non-fork repos). Optional fine-grained or classic PATs enhance 365-day contribution calendar fidelity via GraphQL `contributionsCollection`—if GraphQL is restricted, Merge Café degrades gracefully.

> **Prefer not to commit generated SVGs on `main`?** Push `merge-cafe.svg` to a dedicated `output` branch and link to `https://raw.githubusercontent.com/<user>/<user>/output/merge-cafe.svg`.

---

## Themes

### Midnight Café (Default)

Rainy Tokyo evening, distant illuminated skyline, warm amber pendant lights, and shimmering street reflections.
<img src="./examples/midnight/cafe.svg" alt="Midnight Café theme" width="830" />

### Sakura Café

Dreamy spring dusk, cherry blossom trees, falling petals, soft rose-cream interiors, and a window-seat rabbit.
<img src="./examples/sakura/cafe.svg" alt="Sakura Café theme" width="830" />

### Forest Café

Cedar cabin tucked inside misty evergreens, twinkling fireflies, mossy roof ridge, and a sleeping shiba companion.
<img src="./examples/forest/cafe.svg" alt="Forest Café theme" width="830" />

---

## Activity States & Permanent Memories

|                                Celebrating a release                                |                          All 12 permanent memories unlocked                          |                                Quiet solo morning                                |
| :---------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------: | :------------------------------------------------------------------------------: |
| <img src="./examples/states/celebrating.svg" alt="Celebrating state" width="280" /> | <img src="./examples/states/achievements.svg" alt="Unlocked memories" width="280" /> | <img src="./examples/states/quiet-solo.svg" alt="Quiet solo café" width="280" /> |

| State           | Recency Window & Trigger                                        | Café Mood                                          |
| :-------------- | :-------------------------------------------------------------- | :------------------------------------------------- |
| `QUIET`         | No commits (24h), merges (48h), releases (72h), or collabs (7d) | Reading a book by the rain, cozy & peaceful        |
| `LIGHT`         | Casual activity below personal baseline (24h)                   | Relaxed browsing & sipping coffee                  |
| `FOCUSED`       | Steady day near personal baseline (24h)                         | Active typing, animated laptop cursor, fresh steam |
| `BUSY`          | Higher than usual activity (≥1.6× baseline, 24h)                | Fast typing bursts & energized glow                |
| `CELEBRATING`   | Merged PR (48h) or published release (72h)                      | Cheerful animation & subtle sparkles               |
| `COLLABORATING` | Recent human reviews, merges, or shared PRs (7d)                | Visitors gathered with laptops & coffee            |
| `RETURNING`     | Back after a gentle break (7+ days)                             | Warm welcoming wave & fresh brew                   |

## Collaborator Visits

When real developers review your pull requests, merge work, or contribute to your public repositories, up to **3 visitors** appear inside your café:

- **Deterministic cross-installation identity:** Character traits (hair style, colors, outfit, accessory, laptop sticker, coffee preference) are derived deterministically from a hash of their GitHub username or stable public user ID. If both of you install Merge Café, your characters remain recognizable in both cafés—with no central database.
- **Respectful filtering & privacy:** Automated bots (`[bot]`, `dependabot`, `renovate`, `github-actions`, etc.), organization accounts, and self-interactions are ignored, and you can exclude any handle via `excluded_collaborators`. Public visitor handles are stored in `.merge-cafe/state.json` only when `visitors: true` (removing a user prunes them from future state snapshots, though existing Git history keeps past commits). Live collaborator discovery currently reads the profile owner's public GitHub event feed.
- **Decorative dialogue:** Minimal pixel speech bubbles (`LGTM!`, `Merged!`, `Coffee?`, `PR #1618`) are purely decorative animations, never presented as actual GitHub comments. Disable anytime with `show_bubbles: false` or `show_usernames: false`.

---

## Configuration

| Option                   | Type      | Default                  | Description                                               | Example                       |
| :----------------------- | :-------- | :----------------------- | :-------------------------------------------------------- | :---------------------------- |
| `username`               | `string`  | _(required)_             | GitHub username                                           | `vishnukothakapu`             |
| `token`                  | `string`  | `""`                     | GitHub token (`GITHUB_TOKEN` works for public REST)       | `${{ secrets.GITHUB_TOKEN }}` |
| `theme`                  | `string`  | `midnight`               | `midnight`, `sakura`, or `forest`                         | `sakura`                      |
| `pet`                    | `string`  | `cat`                    | `cat`, `dog`, `rabbit`, or `none`                         | `rabbit`                      |
| `weather`                | `string`  | `auto`                   | `auto`, `rain`, `clear`, `petals`, `fireflies`, `mist`    | `rain`                        |
| `time_of_day`            | `string`  | `auto`                   | `auto`, `night`, `dusk`, `day`, `dawn`                    | `dusk`                        |
| `timezone`               | `string`  | `UTC`                    | IANA timezone for `time_of_day: auto`                     | `Asia/Tokyo`                  |
| `visitors`               | `boolean` | `true`                   | Show real collaborators visiting the café                 | `true`                        |
| `max_visitors`           | `number`  | `3`                      | Maximum simultaneous visitors (`0`–`3`)                   | `2`                           |
| `show_usernames`         | `boolean` | `true`                   | Render pixel nameplates for visitors                      | `true`                        |
| `show_bubbles`           | `boolean` | `true`                   | Render decorative mini speech bubbles                     | `false`                       |
| `show_achievements`      | `boolean` | `true`                   | Display unlocked memory decorations                       | `true`                        |
| `show_caption`           | `boolean` | `false`                  | Show subtle owner/state plaque                            | `false`                       |
| `animation`              | `string`  | `full`                   | `full`, `subtle`, or `static`                             | `subtle`                      |
| `reduced_motion`         | `boolean` | `false`                  | Emit static reduced-motion output                         | `false`                       |
| `excluded_collaborators` | `string`  | `""`                     | Comma-separated handles to exclude                        | `alice,bob`                   |
| `hair_style`             | `string`  | `""`                     | `short`, `bob`, `spiky`, `wavy`, `bun`, `curly`           | `bun`                         |
| `outfit_style`           | `string`  | `""`                     | `hoodie`, `apron`, `sweater`, `cardigan`, `jacket`        | `hoodie`                      |
| `accessory`              | `string`  | `""`                     | `none`, `glasses`, `beanie`, `cap`, `scarf`, `headphones` | `glasses`                     |
| `output`                 | `string`  | `merge-cafe.svg`         | Output SVG path relative to repo root                     | `assets/cafe.svg`             |
| `state_file`             | `string`  | `.merge-cafe/state.json` | Versioned memory state JSON path                          | `.merge-cafe/state.json`      |

---

## Local Development

```bash
pnpm install
pnpm build
pnpm test
pnpm typecheck
pnpm lint

# Generate deterministic demo SVGs (no token or network needed)
pnpm generate --demo --fixture active --theme midnight --out merge-cafe.svg
pnpm generate --demo --fixture collaborators --theme sakura --pet rabbit --out sakura.svg
pnpm generate --demo --fixture inactive --theme forest --pet dog --out forest.svg
pnpm generate --demo --fixture achievements --theme midnight --static --out static.svg

# Generate an interactive HTML preview
pnpm preview --demo --fixture active --theme midnight --out preview.html

# Run the live browser Playground locally
pnpm dev
```

Available demo fixtures (`node packages/cli/dist/bin.js fixtures`):
`new-user`, `inactive`, `casual`, `active`, `maintainer`, `collaborators`, `release`, `returning`, `achievements`.

## Architecture

- **`packages/core`** — Pure, deterministic pixel-art engine (zero DOM / zero React). Compiles a 320×120 diorama via greedy 2D rectangle merging into compact XML-safe SVGs (~121–152 KB), with CSS `@keyframes`, `prefers-reduced-motion` support, static fallback, and a built-in 3×5 bitmap font (zero `<script>`, `<foreignObject>`, external fonts, or network requests).
- **`packages/github`** — Lightweight native-`fetch` REST + optional GraphQL client, bot filtering, compassionate baseline classification, achievement evaluation, and atomic `.merge-cafe/state.json` persistence.
- **`packages/cli`** — Local generator, HTML previewer, and 9 deterministic fixtures.
- **`packages/action`** — Bundled `dist/index.cjs` GitHub Action runner (`action.yml`).
- **`apps/playground`** — Interactive Vite + React + Tailwind web customizer sharing `@merge-cafe/core` directly in the browser.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/SPRITES.md](docs/SPRITES.md), [docs/THEMES.md](docs/THEMES.md), and [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## Roadmap

- [ ] Additional themes: Coastal Café, Winter Café, Cyberpunk Café, Space Café
- [ ] Seasonal events (autumn leaves, snowdrifts, summer fireworks)
- [ ] Full animated door-opening walk-in sequence for arriving visitors
- [ ] Companion jumping onto an empty café chair during quiet periods

## Contributing

Contributions from engineers and pixel artists are warmly welcome! Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE) © 2026 Vishnu Kothakapu and Merge Café contributors.
