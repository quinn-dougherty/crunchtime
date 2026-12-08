import { parse as parseYaml } from 'yaml';

export interface Speech {
  title: string;
  author?: string;
  /** Markdown body, frontmatter removed. */
  body: string;
}

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

/**
 * Parse a speech markdown file with optional YAML frontmatter:
 *
 *   ---
 *   title: Welcome
 *   author: Jane Doe
 *   ---
 *   Body text…
 *
 * Falls back to the slug for a missing title.
 */
export function parseSpeech(source: string, slug: string): Speech {
  const match = source.match(FRONTMATTER_RE);
  const data: unknown = match ? parseYaml(match[1]) : null;
  const meta = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  const str = (v: unknown) => (v === null || v === undefined ? '' : String(v).trim());

  const author = str(meta.author);
  return {
    title: str(meta.title) || slug,
    ...(author ? { author } : {}),
    body: (match ? source.slice(match[0].length) : source).trim(),
  };
}
