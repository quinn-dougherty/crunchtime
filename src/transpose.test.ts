import { describe, expect, it } from 'vitest';
import { transposeChord } from './transpose';

describe('transposeChord', () => {
  const up = (chords: string, semitones: number, key: string) =>
    chords.split(' ').map((c) => transposeChord(c, semitones, key)).join(' ');

  it('gives the sounding chords for a capo, bass notes included', () => {
    expect(up('Am Am/G D9/F# F G D', 4, 'Am')).toBe('C#m C#m/B F#9/A# A B F#');
  });

  it('spells flat keys with flats', () => {
    expect(up('G C D7 Em Cmaj7', 3, 'G')).toBe('Bb Eb F7 Gm Ebmaj7');
    expect(up('Am F E7', 3, 'Am')).toBe('Cm Ab G7');
  });

  it('leaves chords alone without a capo, and text that is not a chord', () => {
    expect(up('Bb F#m', 0, 'Bb')).toBe('Bb F#m');
    expect(up('N.C.', 4, 'Am')).toBe('N.C.');
  });
});
