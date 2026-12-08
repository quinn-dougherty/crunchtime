# Crunchtime

Static site for **Crunchtime** (Dec 18, 2026) — program, songbook, and projector lyrics deck.

## Running locally

```bash
bun install
bun dev
```

Other scripts:

- `bun run typecheck` — TypeScript check (`tsc --noEmit`)
- `bun run test` — run unit tests (`vitest run`)
- `bun run build` — build static output into `dist/`
- `bun run preview` — preview the built `dist/` site

## Adding a song

1. Create `content/songs/<slug>.cho` using ChordPro syntax:

```chordpro
{title: Song Title}
{artist: Artist Name}
{key: G}
{comment: Optional performance note}

# Lines starting with # are ignored

{start_of_verse}
[G]Chords go in [C]brackets right be[G]fore the syllable
{end_of_verse}

{start_of_chorus}
[Em]Chorus lines are [D]highlighted in the songbook
{end_of_chorus}

{start_of_bridge}
[C]Bridge section
{end_of_bridge}
```

- Short directives `{sov}`/`{eov}`, `{soc}`/`{eoc}`, `{sob}`/`{eob}`, `{c: ...}`, `{t: ...}` also work.
- Blank lines separate stanzas (each stanza becomes one projector slide).
- For placeholders before lyrics are ready, add `{x_todo: lyrics and chords not yet entered}`. Remove that line once lyrics are entered.

2. Add an entry to `content/program.json` under `items`:

```json
{ "type": "song", "slug": "<slug>", "leader": "", "tentative": true }
```

(`"tentative"` is optional.)

## Adding a speech

1. Create `content/speeches/<slug>.md` with YAML frontmatter, then the text in Markdown:

```markdown
---
title: Welcome
author: Jane Doe
---

This is the tradition known as secular solstice…
```

2. Add `{ "type": "speech", "slug": "<slug>", "reader": "" }` to `content/program.json`. The file holds what the speech *is* (title, author); `program.json` holds this event's details (`reader`, `tentative`, `note`). On the program page, the author shows as "By …" and the reader as "Read by …".

## Deck controls (`/deck/`)

- **Next slide:** `ArrowRight`, `ArrowDown`, `PageDown`, `Space`, or click
- **Previous slide:** `ArrowLeft`, `ArrowUp`, `PageUp`, or `Backspace`
- **First / Last slide:** `Home` / `End`
- **Blackout toggle:** `b`
- **Fullscreen toggle:** `f`
- Slide position is stored in `location.hash` (e.g. `#12`).

## Deployment

Pushing to `main` triggers `.github/workflows/deploy.yml`, which runs tests, builds `dist/`, and deploys to GitHub Pages. `vite.config.ts` sets `base: './'` so all asset and page links resolve properly when hosted under a repository subpath.
