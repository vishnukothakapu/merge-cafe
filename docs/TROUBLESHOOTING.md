# Troubleshooting & GitHub Compatibility

## Broken image icon in README or browser

Standalone SVGs loaded via `<img>` are parsed strictly as XML. Never put raw `&`, `<`, or `>` characters inside `<style>` or text attributes. Our test suite verifies XML safety automatically.

## SVG not updating after Action runs

GitHub proxies external URLs via `camo.githubusercontent.com`. Prefer committing `merge-cafe.svg` inside your profile repository (or an `output` branch) and referencing `./merge-cafe.svg`.

## `GraphQL calendar unavailable (falling back to REST)`

The built-in `GITHUB_TOKEN` is repository-scoped and may not be allowed to read GraphQL `contributionsCollection`. Merge Café automatically falls back to public REST endpoints so your café still updates reliably with zero extra setup.

## Reducing SVG size

- Set `animation: subtle` or `animation: static` (removes `@keyframes`).
- Keep `max_visitors` lower if desired.
- Standard scenes are already **126–170 KB** thanks to greedy 2D rectangle merging.
