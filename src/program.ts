import './styles/base.css';
import './styles/program.css';
import { marked } from 'marked';
import { applyDraftNotice } from './draft';
import { program, songsBySlug, speechesBySlug } from './content';
import { creditSpans, escapeHtml, formatBand, formatDate, songBand } from './utils';

applyDraftNotice();

const headerEl = document.getElementById('program-header');
const listEl = document.getElementById('program-list');

if (headerEl) {
  headerEl.innerHTML = `
    <h1>${escapeHtml(program.title)}</h1>
    <p class="page-subtitle">${escapeHtml(program.subtitle)}</p>
    <p class="page-date">${escapeHtml(formatDate(program.date))}</p>
  `;
}

if (listEl) {
  listEl.innerHTML = program.items
    .map((item, idx) => {
      const num = String(idx + 1).padStart(2, '0');
      const tentativeHtml = item.tentative
        ? '<span class="tentative-badge">(maybe)</span>'
        : '';

      if (item.type === 'song') {
        const song = songsBySlug[item.slug];
        const title = song?.title || item.slug;
        const metaParts: string[] = [];
        if (song?.artist) {
          metaParts.push(`<span>${escapeHtml(song.artist)}</span>`);
        }
        if (song) metaParts.push(...creditSpans(song.credits));
        if (item.leader) {
          metaParts.push(`<span>Led by ${escapeHtml(item.leader)}</span>`);
        }
        const band = songBand(program.band, item.band);
        if (band.length > 0) {
          metaParts.push(`<span class="song-band">${escapeHtml(formatBand(band))}</span>`);
        }

        return `
          <li class="program-item">
            <span class="program-num">${num}</span>
            <div class="program-body">
              <div class="program-heading">
                <h2 class="program-title">
                  <a href="../songbook/#${encodeURIComponent(item.slug)}">${escapeHtml(title)}</a>
                </h2>
                <span class="program-kind">Song</span>
                ${tentativeHtml}
              </div>
              ${metaParts.length > 0 ? `<p class="program-meta">${metaParts.join('')}</p>` : ''}
            </div>
          </li>
        `;
      }

      const speech = speechesBySlug[item.slug];
      const metaParts: string[] = [];
      if (speech?.author) {
        metaParts.push(`<span>By ${escapeHtml(speech.author)}</span>`);
      }
      if (item.reader) {
        metaParts.push(`<span>Read by ${escapeHtml(item.reader)}</span>`);
      }

      const rawMd = speech?.body ?? '';
      const renderedMd = rawMd
        ? marked.parse(rawMd, { async: false })
        : '<p><em>Speech text not yet entered.</em></p>';

      return `
        <li class="program-item">
          <span class="program-num">${num}</span>
          <div class="program-body">
            <div class="program-heading">
              <h2 class="program-title">${escapeHtml(speech?.title ?? item.slug)}</h2>
              <span class="program-kind">Reading</span>
              ${tentativeHtml}
            </div>
            ${metaParts.length > 0 ? `<p class="program-meta">${metaParts.join('')}</p>` : ''}
            ${item.note ? `<p class="program-note">${escapeHtml(item.note)}</p>` : ''}
            ${
              renderedMd
                ? `<details class="speech-details">
              <summary>Read text</summary>
              <div class="speech-text">${renderedMd}</div>
            </details>`
                : ''
            }
          </div>
        </li>
      `;
    })
    .join('');
}
