const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const NATURALS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const ROOT_RE = /^([A-G])([#b♯♭]?)/;

function pitchClass(name: string): number | undefined {
  const match = name.match(ROOT_RE);
  if (!match) return undefined;
  const shift = match[2] === '' ? 0 : match[2] === '#' || match[2] === '♯' ? 1 : -1;
  return (NATURALS[match[1]] + shift + 12) % 12;
}

/** The twelve note names as spelled in the key `semitones` above `key`: C#m takes sharps, Ebm flats. */
function noteNames(key: string, semitones: number): string[] {
  const tonic = pitchClass(key);
  if (tonic === undefined) return SHARPS;
  const minor = /^[A-G][#b♯♭]?m(?!aj)/.test(key);
  const relativeMajor = (tonic + semitones + (minor ? 3 : 0)) % 12;
  return [1, 3, 5, 8, 10].includes(relativeMajor) ? FLATS : SHARPS;
}

/** Move a chord (or key) up by `semitones`, bass note included, spelled for the song's `key`. */
export function transposeChord(chord: string, semitones: number, key: string): string {
  if (semitones === 0) return chord;
  const names = noteNames(key, semitones);
  return chord
    .split('/')
    .map((part) => {
      const pitch = pitchClass(part);
      return pitch === undefined
        ? part
        : names[(pitch + semitones) % 12] + part.replace(ROOT_RE, '');
    })
    .join('/');
}
