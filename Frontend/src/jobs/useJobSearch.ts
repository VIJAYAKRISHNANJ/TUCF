import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { messageOf, statusOf } from '../lib/errors';
import type { SearchResponse } from './types';

export type SearchState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'done'; data: SearchResponse };

/** Runs a search whenever the query, place or page changes; ignores answers that arrive too late. */
export function useJobSearch(q: string, location: string, page: number): SearchState {
  const [state, setState] = useState<SearchState>({ kind: 'idle' });

  useEffect(() => {
    if (!q) {
      setState({ kind: 'idle' });
      return;
    }
    const controller = new AbortController();
    setState({ kind: 'loading' });
    api
      .get<SearchResponse>('/jobs/search', {
        params: { q, location: location || undefined, page },
        signal: controller.signal,
      })
      .then(({ data }) => setState({ kind: 'done', data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const status = statusOf(error);
        setState({
          kind: 'error',
          message:
            status === 503
              ? 'Job search is not available right now. Please try again later.'
              : status === 429
                ? 'Too many searches. Wait a moment and try again.'
                : messageOf(error),
        });
      });
    return () => controller.abort();
  }, [q, location, page]);

  return state;
}
