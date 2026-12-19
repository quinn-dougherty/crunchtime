import './styles/base.css';
import './styles/deck.css';
import { applyDraftNotice } from './draft';
import { program, songsBySlug } from './content';
import { buildSlides, type Slide } from './slides';
import { escapeHtml, formatDate } from './utils';

applyDraftNotice('corner');

const slides: Slide[] = buildSlides(program, songsBySlug);

const viewportEl = document.getElementById('deck-viewport');
const contentEl = document.getElementById('slide-content');
const progressEl = document.getElementById('deck-progress');
const backEl = document.getElementById('deck-back');

let currentIndex = 0;
let blackout = false;

function clampIndex(index: number): number {
  return Math.max(0, Math.min(slides.length - 1, index));
}

function readIndexFromHash(): number {
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (!raw) return 0;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) return 0;
  return clampIndex(parsed - 1);
}

function writeHash(index: number, replace = false): void {
  const targetHash = `#${index + 1}`;
  if (window.location.hash === targetHash) return;
  if (replace) {
    history.replaceState(null, '', targetHash);
  } else {
    window.location.hash = targetHash;
  }
}

function fitSlideText(): void {
  if (!viewportEl || !contentEl) return;
  const slide = slides[currentIndex];
  if (!slide || slide.kind !== 'lyric') {
    contentEl.style.fontSize = '';
    return;
  }

  // Start big (for the TV across the room) and shrink until the slide fits.
  const minPx = 18;
  let sizePx = Math.round(
    Math.max(Math.min(window.innerWidth * 0.07, window.innerHeight * 0.13), 30),
  );

  const style = window.getComputedStyle(viewportEl);
  const padX =
    Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.paddingRight);
  const padY =
    Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
  const maxWidth = viewportEl.clientWidth - padX;
  const maxHeight = viewportEl.clientHeight - padY;

  contentEl.style.fontSize = `${sizePx}px`;
  while (
    sizePx > minPx &&
    (contentEl.scrollHeight > maxHeight || contentEl.scrollWidth > maxWidth)
  ) {
    sizePx -= 2;
    contentEl.style.fontSize = `${sizePx}px`;
  }
}

function render(): void {
  if (!viewportEl || !contentEl || !progressEl) return;
  const slide = slides[currentIndex];

  viewportEl.classList.toggle('is-black', slide.kind === 'black');
  document.body.classList.toggle('blackout', blackout);

  if (slide.kind === 'black') {
    contentEl.innerHTML = '';
    contentEl.style.fontSize = '';
    progressEl.textContent = '';
    return;
  }

  if (slide.kind === 'event-title') {
    contentEl.style.fontSize = '';
    contentEl.innerHTML = `
      <div class="slide-event-title">
        <h1>${escapeHtml(slide.title)}</h1>
        <p class="slide-event-subtitle">${escapeHtml(slide.subtitle)}</p>
        <p class="slide-event-date">${escapeHtml(formatDate(slide.date))}</p>
      </div>
    `;
    progressEl.textContent = `${currentIndex + 1}/${slides.length}`;
    return;
  }

  if (slide.kind === 'song-title') {
    contentEl.style.fontSize = '';
    const tentative = slide.tentative
      ? ' <span class="tentative-badge">(maybe)</span>'
      : '';
    contentEl.innerHTML = `
      <div class="slide-song-title">
        <h2>${escapeHtml(slide.title)}${tentative}</h2>
        ${slide.artist ? `<p class="slide-song-artist">${escapeHtml(slide.artist)}</p>` : ''}
      </div>
    `;
    progressEl.textContent = `${slide.title} · ${currentIndex + 1}/${slides.length}`;
    return;
  }

  const tagLabel =
    slide.sectionKind === 'chorus'
      ? '<div class="slide-section-tag">Chorus</div>'
      : slide.sectionKind === 'bridge'
        ? '<div class="slide-section-tag">Bridge</div>'
        : '';

  const linesHtml = slide.lines
    .map((line) => `<div class="slide-lyric-line">${escapeHtml(line)}</div>`)
    .join('');

  contentEl.innerHTML = `
    <div class="slide-lyric">
      ${tagLabel}
      <div class="slide-lyric-lines">${linesHtml}</div>
    </div>
  `;
  progressEl.textContent = `${slide.songTitle} ${slide.stanzaIndex}/${slide.totalStanzas}`;
  fitSlideText();
}

function goTo(index: number, updateHash = true): void {
  const next = clampIndex(index);
  if (next === currentIndex && updateHash) {
    return;
  }
  currentIndex = next;
  if (updateHash) {
    writeHash(currentIndex);
  }
  render();
}

function toggleFullscreen(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen().catch(() => {});
  } else {
    void document.documentElement.requestFullscreen().catch(() => {});
  }
}

backEl?.addEventListener('click', (e) => {
  e.stopPropagation();
});

viewportEl?.addEventListener('click', () => {
  goTo(currentIndex + 1);
});

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  switch (e.key) {
    case 'ArrowRight':
    case 'ArrowDown':
    case 'PageDown':
    case ' ':
      e.preventDefault();
      goTo(currentIndex + 1);
      break;
    case 'ArrowLeft':
    case 'ArrowUp':
    case 'PageUp':
    case 'Backspace':
      e.preventDefault();
      goTo(currentIndex - 1);
      break;
    case 'Home':
      e.preventDefault();
      goTo(0);
      break;
    case 'End':
      e.preventDefault();
      goTo(slides.length - 1);
      break;
    case 'b':
    case 'B':
      e.preventDefault();
      blackout = !blackout;
      render();
      break;
    case 'f':
    case 'F':
      e.preventDefault();
      toggleFullscreen();
      break;
  }
});

window.addEventListener('hashchange', () => {
  const fromHash = readIndexFromHash();
  if (fromHash !== currentIndex) {
    currentIndex = fromHash;
    render();
  }
});

window.addEventListener('resize', () => {
  fitSlideText();
});

currentIndex = readIndexFromHash();
writeHash(currentIndex, true);
render();
