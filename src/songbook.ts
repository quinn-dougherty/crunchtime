import './styles/base.css';
import './styles/songbook.css';
import type { Section, Song } from './chordpro';
import { applyDraftNotice } from './draft';
import { program, scoresBySlug, songsBySlug, type SongProgramItem } from './content';
import type { Score } from './scores';
import { transposeChord } from './transpose';
import { commentHtml, creditSpans, escapeHtml, formatBand, formatDate, songBand } from './utils';

applyDraftNotice();

const HIDE_CHORDS_KEY = 'crunchtime:hide-chords';

const headerEl = document.getElementById('songbook-header');
const tocEl = document.getElementById('songbook-toc');
const songsEl = document.getElementById('songbook-songs');
const toggleBtn = document.getElementById('chord-toggle') as HTMLButtonElement | null;

if (headerEl) {
  headerEl.innerHTML = `
    <h1>Songbook</h1>
    <p class="page-subtitle">${escapeHtml(program.title)} — ${escapeHtml(program.subtitle)}</p>
    <p class="page-date">${escapeHtml(formatDate(program.date))}</p>
  `;
}

function applyChordToggle(hideChords: boolean): void {
  document.body.classList.toggle('hide-chords', hideChords);
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-pressed', String(hideChords));
    toggleBtn.textContent = hideChords ? 'Show chords' : 'Hide chords';
  }
}

let hideChords = false;
try {
  hideChords = localStorage.getItem(HIDE_CHORDS_KEY) === 'true';
} catch {
  hideChords = false;
}
applyChordToggle(hideChords);

toggleBtn?.addEventListener('click', () => {
  hideChords = !hideChords;
  applyChordToggle(hideChords);
  try {
    localStorage.setItem(HIDE_CHORDS_KEY, String(hideChords));
  } catch {
    // Ignore storage errors in restricted environments
  }
});

type Unit = { chord?: string; text: string };

/**
 * Regroup chord segments into words, so a chord placed mid-word (`d[G]ying`)
 * never becomes a line-break opportunity. Each group renders unbreakable;
 * groups are joined by plain spaces, which are the only places a line wraps.
 */
export function wordGroups(segments: { chord?: string; text: string }[]): Unit[][] {
  const groups: Unit[][] = [[]];
  const current = () => groups[groups.length - 1];
  for (const seg of segments) {
    let chord = seg.chord;
    for (const part of seg.text.split(/(\s+)/)) {
      if (part === '') continue;
      if (/^\s+$/.test(part)) {
        if (chord) current().push({ chord, text: '' });
        chord = undefined;
        if (current().length > 0) groups.push([]);
      } else {
        current().push({ chord, text: part });
        chord = undefined;
      }
    }
    if (chord) current().push({ chord, text: '' });
  }
  return groups.filter((g) => g.length > 0);
}

function renderSection(section: Section): string {
  if (section.kind === 'comment') {
    const text = section.lines
      .map((line) => line.segments.map((s) => s.text).join(''))
      .join(' ');
    return `<p class="song-comment">${commentHtml(text)}</p>`;
  }

  const label =
    section.kind === 'chorus'
      ? '<div class="stanza-label">Chorus</div>'
      : section.kind === 'bridge'
        ? '<div class="stanza-label">Bridge</div>'
        : '';

  const linesHtml = section.lines
    .map((line) => {
      const segsHtml = wordGroups(line.segments)
        .map(
          (group) =>
            `<span class="word">${group
              .map(
                (u) =>
                  `<span class="seg"><span class="chord">${u.chord ? escapeHtml(u.chord) : ''}</span><span class="lyric">${escapeHtml(u.text)}</span></span>`,
              )
              .join('')}</span>`,
        )
        .join(' ');
      return `<div class="lyric-line">${segsHtml}</div>`;
    })
    .join('');

  return `<div class="stanza stanza-${section.kind}">${label}${linesHtml}</div>`;
}

function renderScores(slug: string, scores: Score[] | undefined): string {
  if (!scores?.length) return '';
  const items = scores
    .map((score) => {
      const links = [
        score.files.pdf
          ? `<a href="${escapeHtml(score.files.pdf)}" target="_blank" rel="noopener">PDF</a>`
          : '',
        score.files.musicxml
          ? `<a href="${escapeHtml(score.files.musicxml)}" download="${escapeHtml(`${slug}${score.version ? `--${score.version}` : ''}.musicxml`)}">MusicXML</a>`
          : '',
      ].filter(Boolean);
      const label = score.version
        ? `<span class="score-version">${escapeHtml(score.version.replaceAll('-', ' '))}</span> `
        : '';
      return `<li>${label}${links.join(' · ')}</li>`;
    })
    .join('');
  return `<div class="song-scores no-print"><span class="song-scores-label">Sheet music</span><ul>${items}</ul></div>`;
}

/** For a song with a capo: switch between the shapes played and the chords that sound. */
function renderCapoSwitch(song: Song | undefined): string {
  if (!song?.capo) return '';
  const actual = transposeChord(song.key, song.capo, song.key);
  return `<div class="capo-switch no-print" role="group" aria-label="Chords shown">
    <button type="button" data-chords="shapes">Capo ${song.capo}: ${escapeHtml(song.key)} shapes</button>
    <button type="button" data-chords="actual">Actual key: ${escapeHtml(actual)}</button>
  </div>`;
}

const songItems = program.items.filter(
  (item): item is SongProgramItem => item.type === 'song',
);

if (tocEl) {
  tocEl.innerHTML = songItems
    .map((item) => {
      const song = songsBySlug[item.slug];
      const title = song?.title || item.slug;
      const tentative = item.tentative
        ? '<span class="tentative-badge">(maybe)</span>'
        : '';
      const todoTag = song?.todo ? '<span class="toc-todo">· soon</span>' : '';
      return `<li><a href="#${encodeURIComponent(item.slug)}">${escapeHtml(title)}</a>${tentative}${todoTag}</li>`;
    })
    .join('');
}

if (songsEl) {
  songsEl.innerHTML = songItems
    .map((item) => {
      const song = songsBySlug[item.slug];
      const title = song?.title || item.slug;
      const tentative = item.tentative
        ? '<span class="tentative-badge">(maybe)</span>'
        : '';

      const metaParts: string[] = [];
      if (song?.artist) {
        metaParts.push(`<span>${escapeHtml(song.artist)}</span>`);
      }
      if (song) metaParts.push(...creditSpans(song.credits));
      if (song?.key) {
        metaParts.push(`<span class="song-key">Key: <span class="key-name">${escapeHtml(song.key)}</span></span>`);
      }
      if (item.leader) {
        metaParts.push(`<span>Led by ${escapeHtml(item.leader)}</span>`);
      }
      const band = songBand(program.band, item.band);
      if (band.length > 0) {
        metaParts.push(`<span class="song-band">${escapeHtml(formatBand(band))}</span>`);
      }

      const todoHtml = song?.todo
        ? '<p class="song-todo">Lyrics coming soon</p>'
        : '';
      const sectionsHtml = song ? song.sections.map(renderSection).join('') : '';

      return `
        <article class="song" id="${escapeHtml(item.slug)}">
          <header class="song-header">
            <h2 class="song-title">${escapeHtml(title)}${tentative}</h2>
            ${metaParts.length > 0 ? `<div class="song-meta">${metaParts.join('')}</div>` : ''}
            ${renderCapoSwitch(song)}
            ${renderScores(item.slug, scoresBySlug[item.slug])}
            ${todoHtml}
          </header>
          ${sectionsHtml}
        </article>
      `;
    })
    .join('');
}

// Capo songs: show the shapes as written, or the actual (sounding) chords.
// One choice for the whole songbook, remembered between visits.
const ACTUAL_KEY_KEY = 'crunchtime:actual-key';

function applyCapoView(actual: boolean): void {
  for (const item of songItems) {
    const song = songsBySlug[item.slug];
    const article = document.getElementById(item.slug);
    if (!song?.capo || !article) continue;
    const { capo, key } = song;
    article.querySelectorAll<HTMLElement>('.chord, .comment-chord, .key-name').forEach((el) => {
      el.dataset.shape ??= el.textContent ?? '';
      el.textContent = actual ? transposeChord(el.dataset.shape, capo, key) : el.dataset.shape;
    });
    article.querySelectorAll<HTMLElement>('.capo-switch button').forEach((button) => {
      button.setAttribute('aria-pressed', String((button.dataset.chords === 'actual') === actual));
    });
  }
}

let showActualKey = false;
try {
  showActualKey = localStorage.getItem(ACTUAL_KEY_KEY) === 'true';
} catch {
  // Storage unavailable: start with the shapes
}
applyCapoView(showActualKey);

songsEl?.addEventListener('click', (event) => {
  const button = (event.target as Element).closest<HTMLElement>('.capo-switch button');
  if (!button) return;
  const actual = button.dataset.chords === 'actual';
  applyCapoView(actual);
  try {
    localStorage.setItem(ACTUAL_KEY_KEY, String(actual));
  } catch {
    // Ignore storage errors in restricted environments
  }
});

// Keep --draft-h / --nav-h in sync with the sticky banner and nav heights
// (the banner wraps to several lines on phones), so the sticky nav, the
// sidebar, and anchor scrolling all sit below them.
function syncStickyOffsets(): void {
  const root = document.documentElement.style;
  const banner = document.querySelector<HTMLElement>('.draft-banner');
  const nav = document.querySelector<HTMLElement>('.site-nav');
  root.setProperty('--draft-h', `${banner?.offsetHeight ?? 0}px`);
  root.setProperty('--nav-h', `${nav?.offsetHeight ?? 0}px`);
}
syncStickyOffsets();
const stickyObserver = new ResizeObserver(syncStickyOffsets);
document.querySelectorAll('.draft-banner, .site-nav').forEach((el) => stickyObserver.observe(el));

// Songs are rendered client-side, after the browser's initial jump-to-anchor,
// so re-apply the hash once the content exists (and again after webfonts reflow).
function scrollToHash(): void {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id) document.getElementById(id)?.scrollIntoView();
}
scrollToHash();
document.fonts?.ready.then(scrollToHash);

// Highlight the song currently on screen in the index.
const tocLinks = new Map(
  Array.from(document.querySelectorAll<HTMLAnchorElement>('.toc-list a')).map((a) => [
    decodeURIComponent(a.hash.slice(1)),
    a,
  ]),
);
const visible = new Set<string>();
const observer = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (e.isIntersecting) visible.add(e.target.id);
      else visible.delete(e.target.id);
    }
    // The topmost visible song (in document order) is the current one.
    const current = songItems.find((item) => visible.has(item.slug))?.slug;
    for (const [slug, a] of tocLinks) {
      if (slug === current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  },
  // A song counts as "current" while it crosses the upper part of the viewport.
  { rootMargin: '0px 0px -60% 0px' },
);
document.querySelectorAll('article.song').forEach((el) => observer.observe(el));
