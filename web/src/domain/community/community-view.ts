// Turunan tampilan murni layar komunitas (tautan, judul, pesan kosong).
export type CommunityView = 'for-you' | 'following' | 'saved' | 'liked';

interface RoleLike {
  role: string;
}

interface SelfProfileLike {
  user_id: string;
}

export const communityProfileHref = (me: SelfProfileLike | null): string =>
  !me ? '/masuk' : `/komunitas/anggota/${me.user_id}`;

export const communityDashboardHref = (me: RoleLike | null): string =>
  !me ? '/app' : me.role === 'admin' ? '/app/admin' : me.role === 'doctor' || me.role === 'doctor_applicant' ? '/app/dokter' : '/app';

export const communityFeedTitle = (view: CommunityView): string =>
  view === 'following' ? 'Yang kamu ikuti' : view === 'saved' ? 'Cerita tersimpan' : view === 'liked' ? 'Cerita disukai' : 'Untuk kamu';

export const communityEmptyFeedMessage = (search: string, view: CommunityView): string =>
  search.trim() ? 'Tidak ada posting yang cocok dengan pencarian.' : view === 'saved' ? 'Belum ada cerita yang disimpan.' : view === 'liked' ? 'Belum ada posting yang disukai di feed ini.' : view === 'following' ? 'Belum ada posting dari dokter yang kamu ikuti di feed ini.' : 'Belum ada cerita. Jadilah yang pertama berbagi.';
