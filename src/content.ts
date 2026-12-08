import programJson from '../content/program.json';
import { parseChordPro, type Song } from './chordpro';
import { parseSpeech, type Speech } from './speech';

export interface SongProgramItem {
  type: 'song';
  slug: string;
  leader: string;
  tentative?: boolean;
}

export interface SpeechProgramItem {
  type: 'speech';
  slug: string;
  /** Who reads it at this event (title and author live in the speech file). */
  reader: string;
  tentative?: boolean;
  note?: string;
}

export type ProgramItem = SongProgramItem | SpeechProgramItem;

export interface Program {
  title: string;
  subtitle: string;
  date: string;
  /** While true: DRAFT / organizers-only banner on every page, and noindex. */
  draft?: boolean;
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
