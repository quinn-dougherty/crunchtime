import { describe, expect, it } from 'vitest';
import { parseChordPro } from './chordpro';

describe('parseChordPro', () => {
  it('parses metadata directives and inline chords', () => {
    const src = `
{title: Five Years}
{artist: David Bowie}
{key: G}

{start_of_verse}
[G]Pushing through the [Em]market square
So [Am]many mothers [D]sighing
{end_of_verse}
`;
    const song = parseChordPro(src);
    expect(song.title).toBe('Five Years');
    expect(song.artist).toBe('David Bowie');
    expect(song.key).toBe('G');
    expect(song.todo).toBeUndefined();
    expect(song.sections).toEqual([
      {
        kind: 'verse',
        lines: [
          {
            segments: [
              { chord: 'G', text: 'Pushing through the ' },
              { chord: 'Em', text: 'market square' },
            ],
          },
          {
            segments: [
              { text: 'So ' },
              { chord: 'Am', text: 'many mothers ' },
              { chord: 'D', text: 'sighing' },
            ],
          },
        ],
      },
    ]);
  });

  it('ignores lines starting with # without breaking stanzas', () => {
    const src = `
{title: Commented}
# top-level comment
{start_of_verse}
First line
# mid-verse comment
Second line
{end_of_verse}
`;
    const song = parseChordPro(src);
    expect(song.sections).toHaveLength(1);
    expect(song.sections[0].lines).toEqual([
      { segments: [{ text: 'First line' }] },
      { segments: [{ text: 'Second line' }] },
    ]);
  });

  it('parses the capo, and omits it when there is none', () => {
    expect(parseChordPro('{title: A}\n{key: Am}\n{capo: 4}').capo).toBe(4);
    expect(parseChordPro('{title: A}\n{key: Am}').capo).toBeUndefined();
  });

  it('parses x_todo directive', () => {
    const src = `
{title: Artesian Water}
{artist: }
{key: }
{x_todo: lyrics and chords not yet entered}
# placeholder
`;
    const song = parseChordPro(src);
    expect(song.title).toBe('Artesian Water');
    expect(song.artist).toBe('');
    expect(song.key).toBe('');
    expect(song.todo).toBe('lyrics and chords not yet entered');
    expect(song.sections).toEqual([]);
  });

  it('splits stanzas on blank lines both inside and outside sections', () => {
    const src = `
{title: Split Test}

Plain stanza one line 1
Plain stanza one line 2


Plain stanza two line 1

{start_of_verse}
Verse stanza one

Verse stanza two
{end_of_verse}
`;
    const song = parseChordPro(src);
    expect(song.sections).toHaveLength(4);
    expect(song.sections[0]).toEqual({
      kind: 'plain',
      lines: [
        { segments: [{ text: 'Plain stanza one line 1' }] },
        { segments: [{ text: 'Plain stanza one line 2' }] },
      ],
    });
    expect(song.sections[1]).toEqual({
      kind: 'plain',
      lines: [{ segments: [{ text: 'Plain stanza two line 1' }] }],
    });
    expect(song.sections[2]).toEqual({
      kind: 'verse',
      lines: [{ segments: [{ text: 'Verse stanza one' }] }],
    });
    expect(song.sections[3]).toEqual({
      kind: 'verse',
      lines: [{ segments: [{ text: 'Verse stanza two' }] }],
    });
  });

  it('supports short-form section and comment directives (sov/eov/soc/eoc/sob/eob/c)', () => {
    const src = `
{t: Short Forms}
{c: Sing softly}
{sov}
[C]Verse line
{eov}
{soc}
[F]Chorus line
{eoc}
{sob}
[G]Bridge line
{eob}
`;
    const song = parseChordPro(src);
    expect(song.title).toBe('Short Forms');
    expect(song.sections.map((s) => s.kind)).toEqual([
      'comment',
      'verse',
      'chorus',
      'bridge',
    ]);
    expect(song.sections[0].lines[0].segments[0].text).toBe('Sing softly');
    expect(song.sections[1].lines[0].segments[0]).toEqual({ chord: 'C', text: 'Verse line' });
    expect(song.sections[2].lines[0].segments[0]).toEqual({ chord: 'F', text: 'Chorus line' });
    expect(song.sections[3].lines[0].segments[0]).toEqual({ chord: 'G', text: 'Bridge line' });
  });

  it('handles adjacent chords and trailing chords on a line', () => {
    const src = `[G][C]Start and [D]`;
    const song = parseChordPro(src);
    expect(song.sections[0].lines[0].segments).toEqual([
      { chord: 'G', text: '' },
      { chord: 'C', text: 'Start and ' },
      { chord: 'D', text: '' },
    ]);
  });
});

describe('credits', () => {
  it('collects standard, meta, and x_ credit directives in order', () => {
    const song = parseChordPro(`{title: T}
{artist: A}
{lyricist: Banjo Paterson}
{arranger: Anna}
{meta: adapted_by Quinn}
{x_lyrics_modified_by: Sam}
{x_todo}
line`);
    expect(song.artist).toBe('A');
    expect(song.credits).toEqual([
      { label: 'Lyrics', value: 'Banjo Paterson' },
      { label: 'Arranged by', value: 'Anna' },
      { label: 'Adapted by', value: 'Quinn' },
      { label: 'Lyrics modified by', value: 'Sam' },
    ]);
  });
});
