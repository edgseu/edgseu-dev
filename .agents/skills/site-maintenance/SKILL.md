---
name: site-maintenance
description: >-
  Maintain, modify, update, and ship changes to the edgseu.dev Astro site
  (UI, Tailwind CSS v4 styling, profile/projects/bio/resume content, brand
  assets, Astro/CSP/Satteri config, dependencies, and PR-based deploys).
  Use when working on this repository outside pure article drafting, or as
  the entry point to route article work to article-writing.
---

# Working on edgseu.dev

`edgseu-dev` is a static Astro 7 site deployed to GitHub Pages at `https://edgseu.dev`. Every commit passes a strict build, test, E2E, and artifact gate, and `main` is protected so all changes ship through pull requests.

## Where to look first

- Articles in `src/content/articles/`: read and follow `.agents/skills/article-writing/SKILL.md` for metadata schema, body validation, series rules, images, and article voice.
- UI, Tailwind CSS v4 styling, fonts, Astro 7 / Sätteri / CSP config, or brand assets: read [references/architecture-invariants.md](./references/architecture-invariants.md).
- Deep operator background and Giscus setup: see `docs/user-manual.md`.

## Content sources and editorial rules

Content lives in:

- `src/content/metadata.yaml` (strict Zod schema, no `avatar` field)
- `src/content/bio.md`
- `src/content/projects.yaml`
- `src/content/resume.md`
- `src/content/articles/<slug>/` (managed via `article-writing`)

Site-wide editorial rules:

- Write without em-dashes or semicolons in all site prose (bio, page copy, headings, summaries, captions, alt text, and SVG text). Use periods, commas, parentheses, or split sentences instead. Code blocks and inline code are exempt.
- Keep the role title consistent as `Cloud & Platform Engineer`.
- Display humanized article dates (`Sep 3, 2026`, ISO in `datetime`) with no reading-time (`min read`) metrics.
- Keep the footer minimal (`© YYYY edgseu`, no trailing period, no social links).
- Keep the `cloud-shell ~` `whoami` output unchanged unless the user explicitly asks to edit it.

## Local preview and verification

- Fresh clone hook setup: `git config core.hooksPath .githooks` (runs `pnpm quality` before every commit).
- Canonical verification gate: `pnpm quality`. It runs content validation, ESLint, `astro check`, production build, unit tests (`tests/*.test.ts`), Playwright E2E (`tests/e2e/*.spec.ts`), and `scripts/check-artifact.ts`.
- **Playwright port-4321 gotcha:** `playwright.config.ts` sets `reuseExistingServer: !process.env.CI` on `http://127.0.0.1:4321`. Stop any running `astro dev` process before running `pnpm test:e2e`, `pnpm quality`, or `git commit`, otherwise the Astro dev toolbar injects an extra `Menu` button that breaks `tests/e2e/homepage.spec.ts`.
- Preview `state: Draft` articles locally with `pnpm dev`. Production builds and the artifact gate exclude drafts.
- Optional checks: `pnpm lighthouse` and `pnpm check:external`.

## Dependency and Dependabot updates

- When upgrading Astro, `@astrojs/markdown-satteri`, Tailwind CSS, or Playwright, inspect diffs against `astro.config.ts` and `tests/e2e/quality.spec.ts`.
- After upgrading `@playwright/test`, run `pnpm exec playwright install chromium` before `pnpm quality` so the local browser binary matches the package version.
- CI pins `node@24` in `.github/workflows/site.yml`. Local Node versions outside `engines` (`>=24 <25`) print a harmless pnpm warning.

## Branch protection, PRs, and deployment

`main` is protected by the GitHub ruleset `Protect main` (no direct pushes, no force-pushes, no branch deletion, `delete_branch_on_merge: true`).

1. Branch from an up-to-date `main`: `git checkout -b <type>/<short-slug>`
2. Make edits and stop any `astro dev` process on port `4321`.
3. Commit on the branch (`.githooks/pre-commit` runs `pnpm quality`).
4. Push and open a PR: `git push -u origin <branch>` then `gh pr create`.
5. When ready to ship, squash-merge and sync local `main`:
   ```bash
   gh pr merge <pr> --squash --delete-branch
   git checkout main && git pull --ff-only
   ```
6. Merging to `main` triggers `.github/workflows/site.yml` (GitHub Pages deploy). Watch it with `gh run list --workflow=site.yml --limit 3` and `gh run watch <run-id> --exit-status`, then verify `https://edgseu.dev/` live.
