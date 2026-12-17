import programJson from '../content/program.json';
import { parseChordPro, type Song } from './chordpro';
import type { Band } from './utils';
import { groupScores, type Score } from './scores';
import { parseSpeech, type Speech } from './speech';

export interface SongProgramItem {
  type: 'song';
  slug: string;
  /** Omit for a song everyone leads together. */
  leader?: string;
  tentative?: boolean;
  /** Players for this song, by instrument; merged over the program's `band`. */
  band?: Band;
  /** `false` leaves it out of the printed program (it stays on the website). */
  print?: boolean;
}

export interface SpeechProgramItem {
  type: 'speech';
  slug: string;
  /** Who reads it at this event (title and author live in the speech file). */
  reader: string;
  tentative?: boolean;
  note?: string;
  /** `false` leaves it out of the printed program (it stays on the website). */
  print?: boolean;
}

export type ProgramItem = SongProgramItem | SpeechProgramItem;

export interface Program {
  title: string;
  subtitle: string;
  date: string;
  /** Where it happens (shown in the printed program). */
  location?: string;
  /** While true: DRAFT / organizers-only banner on every page, and noindex. */
  draft?: boolean;
  /** Who plays what on every song, unless a song's own `band` says otherwise. */
  band?: Band;
  items: ProgramItem[];
}

const rawSongModules = import.meta.glob('/content/songs/*.cho', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const rawSpeechModules = import.meta.glob('/content/speeches/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function extractSlug(path: string, ext: string): string {
  const filename = path.split('/').pop() ?? path;
  return filename.endsWith(ext) ? filename.slice(0, -ext.length) : filename;
}

export const program: Program = programJson as Program;

export const songsBySlug: Record<string, Song> = Object.fromEntries(
  Object.entries(rawSongModules).map(([path, raw]) => [
    extractSlug(path, '.cho'),
    parseChordPro(raw),
  ]),
);

export const speechesBySlug: Record<string, Speech> = Object.fromEntries(
  Object.entries(rawSpeechModules).map(([path, raw]) => {
    const slug = extractSlug(path, '.md');
    return [slug, parseSpeech(raw, slug)];
  }),
);

// Sheet music: Vite copies each file into the build and gives us its URL.
const scoreUrls = import.meta.glob('/content/scores/*.{pdf,musicxml}', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export const scoresBySlug: Record<string, Score[]> = groupScores(scoreUrls);
