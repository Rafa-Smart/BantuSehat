/** Foto profil bulat, atau inisial nama bila anggota belum punya foto. `className` mengatur ukuran, warna, dan posisi. */
export function CommunityAvatar({ name, avatarUrl, className = '' }: { name: string; avatarUrl?: string | null; className?: string }) {
  if (avatarUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- URL dinamis dari Storage, domain tidak dikenal next/image.
      <img src={avatarUrl} alt="" className={`${className} rounded-full object-cover`} />
    );
  }
  return (
    <span aria-hidden="true" className={`${className} grid place-items-center rounded-full font-bold`}>
      {name[0]?.toUpperCase() ?? 'A'}
    </span>
  );
}
