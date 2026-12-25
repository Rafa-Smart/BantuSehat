'use client';

import { useEffect, useMemo, useState } from 'react';
import { communityRequest, type CommunityMember } from '@/composition/community';
import { searchDoctors } from '@/domain/community/doctor-search';

export function useDoctorFinder() {
  const [doctors, setDoctors] = useState<CommunityMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    communityRequest<CommunityMember[]>('/doctors')
      .then((rows) => { if (!cancelled) setDoctors(rows); })
      .catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const results = useMemo(() => searchDoctors(doctors, query), [doctors, query]);
  return { results, total: doctors.length, loading, failed, query, setQuery };
}
