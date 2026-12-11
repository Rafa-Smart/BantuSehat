import Image from 'next/image';

export function ChatHero() {
  return (
    <header className="chat-hero">
      <div className="chat-hero-copy">
        <span className="chat-hero-eyebrow">RUANG TANYA KESEHATAN</span>
        <h1>Chat AI bersama Bino</h1>
        <p>Ceritakan keluhanmu. Bino memberi panduan awal yang aman.</p>
      </div>
      <Image
        src="/dashboard-clone/67925a58.webp"
        alt="Bino 3D menyapa"
        width={341}
        height={457}
        unoptimized
        className="chat-hero-mascot"
      />
    </header>
  );
}
