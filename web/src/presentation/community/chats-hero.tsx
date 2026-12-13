import Image from 'next/image';
import Link from 'next/link';

export function ChatsHero() {
  return (
    <div className="chats-hero">
      <div className="chats-hero__copy">
        <span className="chats-hero__eyebrow">KOMUNITAS BANTUSEHAT</span>
        <h1>Chats</h1>
        <p>Ruang percakapan pribadi dengan anggota komunitas.</p>
        <Link href="/komunitas" className="chats-hero__link">
          Kembali ke komunitas <span aria-hidden="true">↗</span>
        </Link>
      </div>
      <Image
        src="/dashboard-clone/67925a58.webp"
        alt=""
        width={200}
        height={200}
        className="chats-hero__mascot"
        priority
      />
    </div>
  );
}
