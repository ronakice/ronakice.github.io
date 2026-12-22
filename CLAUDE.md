# Agent Guide

This file provides guidance to AI coding agents when working with code in this repository.

## Project Overview

Personal academic website for Ronak Pradeep: a static Astro site deployed to GitHub Pages via the `master` branch. No UI framework; the only client JavaScript is a few small scripts.

## Commands

- `pnpm dev`: local dev server at localhost:4321
- `pnpm check`: type check (CI runs this, and it must pass)
- `pnpm build`: production build to `./dist`

No test suite exists. Verify changes with `pnpm check && pnpm build`, then look at the page in both themes and at phone width.

## Architecture

| Path | Purpose |
|------|---------|
| `src/data/` | Content: `papers.ts` (newest first, shown in file order), `updates.ts`, `students.ts`, `topics.ts` |
| `src/pages/index.astro` | Section order |
| `src/components/` | One file per section, with scoped styles; bio text is in `Hero.astro` and `About.astro` |
| `src/styles/global.css` | Design tokens and shared classes (`.wrap`, `.split`, `.button`, `.quiet`) |
| `src/lib/scene.ts`, `src/scripts/prism.ts` | Brick prism: geometry, and the canvas renderer with its physics |
| `src/lib/search.ts`, `src/scripts/papers.ts` | Paper search; equal matches stay newest first |
| `src/scripts/portrait.ts` | Sketched self-portrait in the footer |
| `src/scripts/mosaic.ts` | Playlist covers: animated stud mosaics, one scene function per playlist |

## Design

- **Colour:** Databricks palette. Red `#ff3621` is the one accent; navy and oat are the neutrals; the dark theme sits on true black. The full spectrum belongs only to the prism and the playlist covers. Red on oat is 3.4:1, so use it only for large or bold text and shapes.
- **Type:** Archivo only (self-hosted, variable, cut to weights 400–600 and widths 78–100%; see `global.css` to widen it). Headings use its narrow widths.
- **Prism:** a toy made of studded bricks, not a data visualisation. Hovered bricks rise straight towards you and catch the light, clicking the prism knocks it apart, swaps the photo for Mr Penguin and drains the rainbow until it is rebuilt, clicking the rainbow scatters only rainbow bricks, clicking the beam sends a pulse of light.
- **Controls:** quiet and thin: hairlines, regular weight, no filled boxes. The bricks carry the play; text and controls stay plain.
- No cards, shadows, all-caps labels, or scroll-in animations.

## CV Workflow

The CV lives in two places that should stay in sync:
- **Source:** `cv/main.tex` (LaTeX)
- **Compiled PDF:** `public/data/RonakPradeep-CV.pdf`

When updating CV content (publications, experience, etc.), update both `cv/main.tex` and the matching file in `src/data/`. After editing the LaTeX, recompile and copy the PDF to `public/data/`. The CV directory's `.gitignore` only tracks `.tex` files — intermediate LaTeX artifacts are excluded.

## Deployment

Push to `master` triggers GitHub Actions (`.github/workflows/deploy.yml`): Node 22 + pnpm → type check → build → deploy to GitHub Pages. No branch workflow — commit and push directly to `master`.

For any user-requested repository change that you complete, commit and push it automatically without asking for extra confirmation. Stage the intended source/artifact changes, leave out obvious local/generated junk such as `.DS_Store` and temporary build directories, create a reasonable commit message, and push `master` to `origin`.

## Gotchas

- Animation loops must stop when nothing moves or the element is offscreen. The prism redraws only while something is in motion.
- Theme is `data-theme` on `<html>`, set before first paint in `src/layouts/Base.astro`. Dark is the default.
- Spotify players load through Spotify's iFrame API when the visitor scrolls near them, never on initial page load. The round button by each title toggles playback; the covers are toys. The eclipse and the day follow page scroll, then the pointer (whichever moved last); the piano plays, and its moon performs Clair de lune (`src/data/clair.ts`). Only one of Spotify and Clair de lune sounds at a time.
- `public/images/og.png` (1200×630) is a screenshot of the name, role and prism, used for link previews. Retake it if any of those change.
- Source images live in `src/assets/` and are converted at build time. Only files needing a fixed URL go in `public/`.
- Astro is held at 6.x because 7.x needs Node 22.23 or newer.
