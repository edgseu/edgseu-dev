# Architecture Invariants

Reference for styling, typography, Astro 7 / Sätteri / CSP configuration, brand assets, and artifact budgets in `edgseu-dev`.

## Styling (Tailwind CSS v4 and `src/styles/global.css`)

- Theme switching uses `data-theme="dark"` and `data-theme="light"` on `<html>` with `@custom-variant dark` and `@custom-variant light`.
- Semantic CSS custom properties live in `:root` / `:root[data-theme="light"]` and map to Tailwind via `@theme inline` (`bg-canvas`, `bg-surface`, `text-text`, `text-muted`, `border-border`, `text-accent`, and related tokens).
- Shared custom utilities are `@utility heading-display`, `@utility mono-reset`, and `@utility container-shell`.
- Keep element defaults inside `@layer base`. Unlayered element resets override Tailwind v4 utilities.
- Limit `@layer components` to Markdown/Shiki prose, Sätteri-generated wrappers (`.code-block`, `.table-scroll`), JS-emitted terminal output spans, and `.edgseu-logo` media rules. Style layouts, pages, and Astro components with Tailwind utilities.
- Preserve DOM and class hooks expected by client scripts and E2E tests: `site-header`, `wordmark`, `theme-toggle`, `menu-toggle`, `profile-card`, `terminal-bar`, `article-outline`, `outline-progress-bar`, and `copy-code`.
- Keep `<meta name="theme-color">` synced on initial load and theme toggle (`#050709` dark, `#f9fafb` light) across `src/layouts/BaseLayout.astro` and `src/components/Header.astro`.

## Typography (two-font system)

- Self-host only two variable fonts: `Google Sans Flex Variable` (`@fontsource-variable/google-sans-flex/rond.css`) and `JetBrains Mono Variable` (`@fontsource-variable/jetbrains-mono`).
- Fontsource bundles `wght` and `ROND` for Google Sans Flex (`GRAD` is not bundled).
- Use `heading-display` (`ROND: 30`) on display headings and `mono-reset` (`font-variation-settings: normal`) on monospace spans inside headings.

## Astro 7, Sätteri Markdown, and CSP

- `astro.config.ts` uses `@astrojs/markdown-satteri` (`satteri()`) with `articleEnhancementsPlugin` and `features: { smartPunctuation: false }`.
- Shiki runs before user HAST plugins. In `articleEnhancementsPlugin`, use `ctx.replaceNode` to wrap `<pre>` together with `.code-block-header` inside `.code-block`. Calling `ctx.wrapNode` and `ctx.insertBefore` on the same node in one pass drops the header. Use `ctx.wrapNode` for `<table>` inside `.table-scroll`.
- Keep `unified`, `remark-parse`, `remark-gfm`, and `unist-util-visit` in `package.json`. `src/lib/articles.ts` uses them for content validation independently of Sätteri.
- Built-in `security.csp` is active with `algorithm: 'SHA-256'`, `style-src-elem 'self'` plus `style-src-attr 'unsafe-inline'` for Shiki styles, and `font-src 'self' data:` for Fontsource inlined subsets.
- Register the SHA-256 hash of any `<script is:inline>` via `Astro.csp?.insertScriptHash(...)` as `src/layouts/BaseLayout.astro` does for `themeInitScript`. `tests/e2e/quality.spec.ts` asserts zero `securitypolicyviolation` events across routes.
- Giscus (`https://giscus.app`) is conditionally added to CSP `script-src` and `frame-src` and rendered on article pages only when `PUBLIC_GISCUS_REPO_ID` and `PUBLIC_GISCUS_CATEGORY_ID` are set (fed from repository variables `GISCUS_REPO_ID` and `GISCUS_CATEGORY_ID` in `.github/workflows/site.yml`).

## Brand assets and artifact budgets

- Logo component: `src/components/BrandLogo.astro` (rendered at 26px in `Header.astro` and 16px in `Terminal.astro`).
- Static brand files: `public/favicon.svg` (adaptive via `prefers-color-scheme`), `public/favicon.png` (256x256, also used in JSON-LD), `public/apple-touch-icon.png` (180x180), and `public/images/social-card.svg`.
- After editing an SVG, rasterize it to a scratch PNG outside `public/` with `sharp` to inspect visually. Regenerate the PNG favicons if the logo mark changes.
- `scripts/check-artifact.ts` enforces:
  - JS <= 40 KiB gzip
  - CSS <= 50 KiB gzip
  - Fonts <= 100 KiB gzip
  - Initial transfer <= 500 KiB gzip
  - Initial first-party requests <= 20
  - Every image and responsive `srcset` candidate <= 200 KiB
  - Exactly one `<h1>` per non-redirect page
  - Unique non-noindex titles, descriptions, and canonical URLs
  - Valid internal links, `sitemap.xml` coverage, and `robots.txt` sitemap declaration
