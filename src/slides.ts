import type { SectionKind, Song } from './chordpro';
import type { Program } from './content';

export interface EventTitleSlide {
  kind: 'event-title';
  title: string;
  subtitle: string;
  date: string;
}

export interface SongTitleSlide {
  kind: 'song-title';
  slug: string;
  title: string;
  artist: string;
  tentative: boolean;
}

export interface LyricSlide {
  kind: 'lyric';
  slug: string;
  songTitle: string;
  sectionKind: Exclude<SectionKind, 'comment'>;
  lines: string[];
  stanzaIndex: number;
  totalStanzas: number;
}

export interface BlackSlide {
  kind: 'black';
}

export type Slide = EventTitleSlide | SongTitleSlide | LyricSlide | BlackSlide;

/**
 * Builds the linear projector slide deck from program order.
 * Comment sections are excluded from projector slides (shown in the songbook instead),
 * and songs marked with x_todo produce only a title slide.
 */
export function buildSlides(
  program: Program,
  songsBySlug: Record<string, Song>,
): Slide[] {
  const slides: Slide[] = [
    {
      kind: 'event-title',
      title: program.title,
      subtitle: program.subtitle,
      date: program.date,
    },
  ];

  for (const item of program.items) {
    if (item.type === 'speech') {
      slides.push({ kind: 'black' });
      continue;
    }

    const song = songsBySlug[item.slug];
    const songTitle = song?.title || item.slug;
    const artist = song?.artist || '';

    slides.push({
      kind: 'song-title',
      slug: item.slug,
      title: songTitle,
      artist,
      tentative: Boolean(item.tentative),
    });

    if (!song || song.todo) {
      continue;
    }

    const lyricSections = song.sections.filter(
      (section): section is typeof section & { kind: Exclude<SectionKind, 'comment'> } =>
        section.kind !== 'comment' && section.lines.length > 0,
    );

    const totalStanzas = lyricSections.length;
    lyricSections.forEach((section, index) => {
      slides.push({
        kind: 'lyric',
        slug: item.slug,
        songTitle,
        sectionKind: section.kind,
        lines: section.lines.map((line) =>
          line.segments.map((seg) => seg.text).join(''),
        ),
        stanzaIndex: index + 1,
        totalStanzas,
      });
    });
  }

  slides.push({ kind: 'black' });
  return slides;
}
