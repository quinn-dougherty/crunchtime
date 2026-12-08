import { describe, expect, it } from 'vitest';
import { program, songsBySlug } from './content';
import { buildSlides } from './slides';

describe('buildSlides against real content', () => {
  it('starts with the event title slide and ends with a black slide', () => {
    const slides = buildSlides(program, songsBySlug);
    expect(slides[0]).toEqual({
      kind: 'event-title',
      title: program.title,
      subtitle: program.subtitle,
      date: program.date,
    });
    expect(slides[slides.length - 1]).toEqual({ kind: 'black' });
  });

  it('produces only a title slide for x_todo songs and full stanza slides for completed songs', () => {
    const slides = buildSlides(program, songsBySlug);

    const songItems = program.items.filter((item) => item.type === 'song');
    const speechItems = program.items.filter((item) => item.type === 'speech');

    let expectedLyricTotal = 0;
    for (const item of songItems) {
      const song = songsBySlug[item.slug];
      expect(song).toBeDefined();
      const titleSlides = slides.filter(
        (s) => s.kind === 'song-title' && s.slug === item.slug,
      );
      const lyricSlides = slides.filter(
        (s) => s.kind === 'lyric' && s.slug === item.slug,
      );

      expect(titleSlides).toHaveLength(1);
      // Songs with x_todo get only a title slide; others get one slide per
      // non-comment stanza.
      const expectedLyrics = song.todo
        ? 0
        : song.sections.filter((sec) => sec.kind !== 'comment').length;
      expect(lyricSlides).toHaveLength(expectedLyrics);
      expectedLyricTotal += expectedLyrics;
    }

    const blackSlides = slides.filter((s) => s.kind === 'black');
    // One black slide per speech + 1 closing black slide
    expect(blackSlides).toHaveLength(speechItems.length + 1);

    // event title + song titles + lyric slides + speech blacks + closing black
    expect(slides).toHaveLength(
      1 + songItems.length + expectedLyricTotal + speechItems.length + 1,
    );
  });
});
