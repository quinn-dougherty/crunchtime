export type SectionKind = 'verse' | 'chorus' | 'bridge' | 'comment' | 'plain';

export interface Segment {
  chord?: string;
  text: string;
}

export interface Line {
  segments: Segment[];
}

export interface Section {
  kind: SectionKind;
  lines: Line[];
}

export interface Song {
  title: string;
  artist: string;
  key: string;
  /** Fret of the capo; the chords in the file are the shapes played above it. */
  capo?: number;
  todo?: string;
  /** Credits in file order: composer, lyricist, arranger, copyright, {meta: ...}, {x_...}. */
  credits: Credit[];
  sections: Section[];
}

export interface Credit {
  label: string;
  value: string;
}

const CREDIT_LABELS: Record<string, string> = {
  composer: 'Music',
  lyricist: 'Lyrics',
  arranger: 'Arranged by',
  copyright: '©',
  subtitle: '',
};

/** `lyrics_modified_by` -> `Lyrics modified by` */
function humanize(name: string): string {
  const words = name.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const DIRECTIVE_RE = /^\{([a-zA-Z0-9_]+)(?::(.*))?\}$/;
const CHORD_RE = /\[([^\]]*)\]/g;

function parseLine(raw: string): Line {
  const segments: Segment[] = [];
  let lastIndex = 0;
  let pendingChord: string | undefined;

  CHORD_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CHORD_RE.exec(raw)) !== null) {
    const textBefore = raw.slice(lastIndex, match.index);
    if (pendingChord !== undefined) {
      segments.push(pendingChord ? { chord: pendingChord, text: textBefore } : { text: textBefore });
    } else if (textBefore.length > 0) {
      segments.push({ text: textBefore });
    }
    pendingChord = match[1].trim();
    lastIndex = match.index + match[0].length;
  }

  const tail = raw.slice(lastIndex);
  if (pendingChord !== undefined) {
    segments.push(pendingChord ? { chord: pendingChord, text: tail } : { text: tail });
  } else {
    segments.push({ text: tail });
  }

  return { segments };
}

export function parseChordPro(source: string): Song {
  let title = '';
  let artist = '';
  let key = '';
  let capo = 0;
  let todo: string | undefined;
  const credits: Credit[] = [];
  const addCredit = (name: string, value: string) => {
    if (!value) return;
    const label = name in CREDIT_LABELS ? CREDIT_LABELS[name] : humanize(name);
    credits.push({ label, value });
  };
  const sections: Section[] = [];

  let currentKind: SectionKind = 'plain';
  let currentLines: Line[] = [];

  const flushStanza = () => {
    if (currentLines.length > 0) {
      sections.push({ kind: currentKind, lines: currentLines });
      currentLines = [];
    }
  };

  const rawLines = source.replace(/\r\n?/g, '\n').split('\n');

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('#')) {
      continue;
    }

    if (trimmed === '') {
      flushStanza();
      continue;
    }

    const directiveMatch = trimmed.match(DIRECTIVE_RE);
    if (directiveMatch) {
      const name = directiveMatch[1].toLowerCase();
      const value = (directiveMatch[2] ?? '').trim();

      switch (name) {
        case 'title':
        case 't':
          title = value;
          break;
        case 'artist':
          artist = value;
          break;
        case 'key':
          key = value;
          break;
        case 'capo':
          capo = Number.parseInt(value, 10) || 0;
          break;
        case 'x_todo':
          todo = value || 'lyrics not entered yet';
          break;
        case 'composer':
        case 'lyricist':
        case 'arranger':
        case 'copyright':
        case 'subtitle':
        case 'st':
          addCredit(name === 'st' ? 'subtitle' : name, value);
          break;
        case 'meta': {
          // {meta: name value}
          const m = value.match(/^(\S+)\s+(.*)$/);
          if (!m) break;
          const metaName = m[1].toLowerCase();
          if (metaName === 'artist') artist = m[2].trim();
          else if (metaName === 'key') key = m[2].trim();
          else if (metaName === 'title') title = m[2].trim();
          else addCredit(metaName, m[2].trim());
          break;
        }
        case 'comment':
        case 'c':
          flushStanza();
          if (value.length > 0) {
            sections.push({
              kind: 'comment',
              lines: [{ segments: [{ text: value }] }],
            });
          }
          break;
        case 'start_of_verse':
        case 'sov':
          flushStanza();
          currentKind = 'verse';
          break;
        case 'end_of_verse':
        case 'eov':
          flushStanza();
          currentKind = 'plain';
          break;
        case 'start_of_chorus':
        case 'soc':
          flushStanza();
          currentKind = 'chorus';
          break;
        case 'end_of_chorus':
        case 'eoc':
          flushStanza();
          currentKind = 'plain';
          break;
        case 'start_of_bridge':
        case 'sob':
          flushStanza();
          currentKind = 'bridge';
          break;
        case 'end_of_bridge':
        case 'eob':
          flushStanza();
          currentKind = 'plain';
          break;
        default:
          // Custom x_ directives become credits, e.g. {x_lyrics_modified_by: Anna}.
          if (name.startsWith('x_')) addCredit(name.slice(2), value);
          break;
      }
      continue;
    }

    currentLines.push(parseLine(rawLine));
  }

  flushStanza();

  return {
    title,
    artist,
    key,
    ...(capo > 0 ? { capo } : {}),
    ...(todo !== undefined ? { todo } : {}),
    credits,
    sections,
  };
}
