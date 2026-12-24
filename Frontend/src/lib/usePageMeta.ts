import { useEffect } from 'react';

/**
 * Sets the tab title and the meta description while a page is shown, and puts
 * the old ones back when it closes. Search engines and link previews read
 * these. (This is a single-page app, so crawlers that don't run JavaScript
 * still see index.html's defaults; server rendering would fix that.)
 */
export function usePageMeta(title: string | null, description = '') {
  useEffect(() => {
    if (!title) return;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.appendChild(meta);
    }
    const old = { title: document.title, description: meta.content };
    document.title = title;
    meta.content = description;
    return () => {
      document.title = old.title;
      meta.content = old.description;
    };
  }, [title, description]);
}
