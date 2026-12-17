import { describe, expect, it } from 'vitest';
import { commentHtml, formatBand, songBand } from './utils';

describe('songBand', () => {
  it('starts from the program band and adds the song’s players', () => {
    expect(songBand({ guitar: 'Quinn' }, { piano: 'Mauricio', violin: 'Viv' })).toEqual([
      ['guitar', 'Quinn'],
      ['piano', 'Mauricio'],
      ['violin', 'Viv'],
    ]);
  });

  it('lets a song replace or drop a default player', () => {
    expect(songBand({ guitar: 'Quinn' }, { guitar: 'Sam' })).toEqual([['guitar', 'Sam']]);
    expect(songBand({ guitar: 'Quinn' }, { guitar: '' })).toEqual([]);
  });

  it('handles missing bands', () => {
    expect(songBand(undefined, undefined)).toEqual([]);
  });
});

describe('formatBand', () => {
  it('lists name and instrument', () => {
    expect(formatBand([['guitar', 'Quinn'], ['violin', 'Viv']])).toBe('Quinn (guitar), Viv (violin)');
  });
});

describe('commentHtml', () => {
  const chords = (text: string) =>
    [...commentHtml(text).matchAll(/<span class="comment-chord">(.*?)<\/span>/g)].map((m) => m[1]);

  it('marks the chords in an intro or interlude', () => {
    expect(chords('Interlude: | C#m | B | F# |')).toEqual(['C#m', 'B', 'F#']);
    expect(chords('Outro: C#m/B | F#9/A# | Cdim/D | E♭')).toEqual(['C#m/B', 'F#9/A#', 'Cdim/D', 'E♭']);
    expect(chords('Shapes: Edim7 xx2323 · (F) C')).toEqual(['Edim7', 'F', 'C']);
  });

  it('leaves ordinary words alone and escapes the text', () => {
    expect(commentHtml('A slow strum & Call "Back"')).toBe('A slow strum &amp; Call &quot;Back&quot;');
  });
});
