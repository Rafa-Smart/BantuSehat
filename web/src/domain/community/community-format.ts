// Format tanggal/waktu komunitas (id-ID) yang dipakai layar komunitas, dokter, admin, chats, dan video call.
export const formatCommunityDateTime = (value: string): string =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export const formatCommunityDate = (value: string): string =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value));

export const formatCommunityClock = (value: string): string =>
  new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(new Date(value));
