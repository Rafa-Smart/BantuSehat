// Logika murni daftar dan ruang percakapan DM (tanpa React, tanpa data layer).
interface ThreadLike {
  status: string;
  requested_by_me: boolean;
  peer: { display_name: string };
}

interface ActiveThreadLike {
  status: string;
  blocked_by_me: boolean;
  blocked_by_peer: boolean;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isMemberUuid = (value: string): boolean => UUID_PATTERN.test(value);

export function filterDmThreads<T extends ThreadLike>(threads: T[], showRequests: boolean, search: string): T[] {
  return threads.filter((thread) =>
    (showRequests ? thread.status === 'pending' && !thread.requested_by_me : true) &&
    thread.peer.display_name.toLocaleLowerCase('id-ID').includes(search.toLocaleLowerCase('id-ID')),
  );
}

export const countDmRequests = (threads: ThreadLike[]): number =>
  threads.filter((item) => item.status === 'pending' && !item.requested_by_me).length;

export const canSendToThread = (hasDraftPeer: boolean, active: ActiveThreadLike | null): boolean =>
  Boolean(hasDraftPeer || (active?.status === 'active' && !active.blocked_by_me && !active.blocked_by_peer));
