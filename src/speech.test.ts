import { describe, expect, it } from 'vitest';
import { parseSpeech } from './speech';

describe('parseSpeech', () => {
  it('reads title and author from YAML frontmatter and strips it from the body', () => {
    const s = parseSpeech('---\ntitle: "What if? #impact"\nauthor: Jane Doe\n---\n\nHello *world*.\n', 'x');
    expect(s).toEqual({ title: 'What if? #impact', author: 'Jane Doe', body: 'Hello *world*.' });
  });

  it('treats an empty author as absent', () => {
    const s = parseSpeech('---\ntitle: Welcome\nauthor:\n---\nBody', 'welcome');
    expect(s.author).toBeUndefined();
    expect(s.title).toBe('Welcome');
  });

  it('falls back to the slug when there is no frontmatter', () => {
    expect(parseSpeech('Just text.', 'closing')).toEqual({ title: 'closing', body: 'Just text.' });
  });
});
