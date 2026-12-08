import { program } from './content';

/**
 * While `draft: true` in content/program.json, mark every page as a draft
 * that shouldn't circulate beyond organizers, and ask search engines not to
 * index it. Set `draft` to false (or delete it) to remove all of this.
 */
export function applyDraftNotice(variant: 'banner' | 'corner' = 'banner'): void {
  if (!program.draft) return;

  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex, nofollow';
  document.head.append(robots);
  document.title = `[DRAFT] ${document.title}`;

  const el = document.createElement('div');
  el.setAttribute('role', 'note');
  if (variant === 'corner') {
    el.className = 'draft-corner';
    el.textContent = 'Draft';
  } else {
    el.className = 'draft-banner';
    el.innerHTML =
      '<strong>Draft</strong><span>Please don\u2019t share beyond organizers for now.</span>';
  }
  document.body.prepend(el);
  document.body.classList.add('is-draft');
}
