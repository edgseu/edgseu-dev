<div align="center">
  <img src="./public/favicon.svg" width="48" height="48" alt="edgseu logo" />
  <h1>edgseu.dev</h1>
  <p>Personal portfolio and technical writing site for <strong>Aman Bhushan Singh</strong>, Cloud &amp; Platform Engineer.</p>
  <p>
    <a href="https://github.com/edgseu/edgseu-dev/actions/workflows/site.yml"><img src="https://github.com/edgseu/edgseu-dev/actions/workflows/site.yml/badge.svg" alt="Site workflow status" /></a>
    <a href="https://edgseu.dev/"><img src="https://img.shields.io/badge/live-edgseu.dev-38BDF8?style=flat&amp;labelColor=0c0e13" alt="Live site edgseu.dev" /></a>
    <img src="https://img.shields.io/badge/Astro-7-BC52EE?style=flat&amp;labelColor=0c0e13" alt="Astro 7" />
    <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat&amp;labelColor=0c0e13" alt="TypeScript 6" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat&amp;labelColor=0c0e13" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/Playwright-E2E-2EAD33?style=flat&amp;labelColor=0c0e13" alt="Playwright E2E" />
  </p>
  <p>
    <a href="https://edgseu.dev/">Live Site</a> ·
    <a href="https://edgseu.dev/projects/">Projects</a> ·
    <a href="https://edgseu.dev/articles/">Articles</a> ·
    <a href="https://edgseu.dev/resume/">Resume</a> ·
    <a href="docs/user-manual.md">User Manual</a>
  </p>
  <p>
    <a href="https://edgseu.dev/"><img src="./public/images/social-card.svg" alt="edgseu.dev cloud-shell terminal preview" width="840" /></a>
  </p>
</div>

## Highlights

- **Terminal-first introduction**: a `cloud-shell` profile intro that works without JavaScript and responds to curated commands
- **Live project enrichment**: curated public repositories enriched at build time with GitHub metadata and safe offline fallback
- **Strict Markdown pipeline**: Sätteri Markdown paired with a build-time validator covering frontmatter, headings, code fences, links, publication states, and cross-article rules
- **Hardened static output**: built-in Astro `security.csp` (`SHA-256`), self-hosted variable fonts, zero-violation Playwright and axe-core checks, and per-route asset budgets
- **Protected release flow**: `main` is branch-protected so every change passes `.githooks/pre-commit` (`pnpm quality`) on a feature branch before squash-merging through a pull request

## Tech stack

| Area | Implementation |
| --- | --- |
| Framework | [Astro](https://astro.build/) 7, static output |
| Language | TypeScript 6 |
| Styling | Tailwind CSS 4 through Vite, design tokens and prose styles in `src/styles/global.css` |
| Typography | Self-hosted Google Sans Flex Variable and JetBrains Mono Variable (Fontsource) |
| Markdown | Sätteri (`@astrojs/markdown-satteri`) with GitHub Flavored Markdown and Shiki |
| Security | Built-in Astro Content Security Policy (`security.csp`, SHA-256 script hashing) |
| Validation | Zod and shared in-process content validators (`src/lib/`) |
| Quality | ESLint (`eslint-plugin-astro`, `typescript-eslint`) and `astro check` |
| Browser & perf | Playwright (Chromium), axe-core, and Lighthouse runner |
| Hosting & ops | GitHub Pages, deploy-only Actions workflow, Dependabot |

## Content layout

```text
src/content/
├── metadata.yaml       # Profile details, links, skills, and resume URL
├── bio.md              # Homepage biography
├── projects.yaml       # Curated project catalog
├── resume.md           # Resume page body (/resume/)
└── articles/<slug>/    # Article index.md + metadata.yaml sidecar
public/                 # Adaptive favicons and social-card.svg
.agents/skills/         # Repository agent skills (site-maintenance, article-writing)
```

## Release flow

`main` is protected by the GitHub `Protect main` ruleset (no direct pushes, force-pushes, or branch deletion). GitHub Actions (`.github/workflows/site.yml`) stays deploy-only because quality checks run locally before commit.

```mermaid
flowchart LR
  A["Feature branch"] --> B["Pre-commit gate<br/>(pnpm quality)"]
  B --> C["Pull Request"]
  C --> D["Squash-merge to main"]
  D --> E["GitHub Actions deploy"]
  E --> F["edgseu.dev"]
```

Article comments (Giscus) activate automatically when the `GISCUS_REPO_ID` and `GISCUS_CATEGORY_ID` repository variables are configured.

## Run locally

Requirements: Node.js 24 and pnpm 11.24.0.

```bash
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
git config core.hooksPath .githooks
pnpm dev
```

Astro serves the dev site at `http://localhost:4321/`. Draft articles appear locally in dev and are excluded from production builds.

## Quality commands

```bash
pnpm validate          # Validate profile, projects, articles, links, and content rules
pnpm lint              # ESLint over TypeScript and Astro components
pnpm check             # Content validation, linting, and Astro type checking
pnpm test              # Build, validation tests, and Playwright end-to-end tests
pnpm quality           # Complete release gate, including artifact checks
pnpm lighthouse        # Repeat performance measurements across representative routes
pnpm check:external    # Review owner-approved external destinations
```

Stop any running `astro dev` process on port `4321` before running `pnpm test:e2e`, `pnpm quality`, or `git commit` so Playwright tests the built preview instead of the dev server.

<details>
<summary><strong>Make this your own (fork and customize)</strong></summary>

1. **Site domain**: update `canonicalUrl` in `src/data/site.ts`.
2. **Profile and identity**: update `src/content/metadata.yaml` with your name, role, email, GitHub, LinkedIn, skills, and focus areas.
3. **Bio narrative**: update `src/content/bio.md`.
4. **Projects catalog**: update `src/content/projects.yaml` with your own repositories, summaries, and tags.
5. **Technical articles**: add articles under `src/content/articles/<slug>/` with `metadata.yaml` and `index.md`.
6. **Resume**: update `src/content/resume.md` and point `resumeUrl` at your own PDF.
7. **Branding and icons**: update `src/components/BrandLogo.astro`, `public/favicon.svg`, `public/favicon.png`, `public/apple-touch-icon.png`, and `public/images/social-card.svg`.

</details>

## Documentation

- **[Site user manual](docs/user-manual.md)**: full operating guide for content updates, Giscus setup, hosting, DNS, rollback, and troubleshooting
- **[Site maintenance skill](.agents/skills/site-maintenance/SKILL.md)**: repo conventions, architecture invariants, and PR workflow for AI agents
- **[Article writing skill](.agents/skills/article-writing/SKILL.md)**: article schema, validator rules, series, and editorial voice
