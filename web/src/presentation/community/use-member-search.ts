'use client';

import { useEffect, useState } from 'react';
import { communityRequest, type CommunityMember } from '@/composition/community';

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 300;

/** Pencarian anggota (dokter maupun pasien, lewat nama atau username) dengan jeda ketik. */
export function useMemberSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CommunityMember[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    const term = query.trim();
    if (term.replace(/^@/, '').length < MIN_QUERY_LENGTH) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setStatus('loading');
      try {
        const found = await communityRequest<CommunityMember[]>(
          `/members/search?q=${encodeURIComponent(term)}`,
        );
        if (!cancelled) {
          setResults(found);
          setStatus('done');
        }
      } catch (cause) {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : 'Pencarian gagal.');
        setStatus('error');
      }
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const active = query.trim().replace(/^@/, '').length >= MIN_QUERY_LENGTH;
  return { query, setQuery, results: active ? results : [], status: active ? status : 'idle', error };
}
