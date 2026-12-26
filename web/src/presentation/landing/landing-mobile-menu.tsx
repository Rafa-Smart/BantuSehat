"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const menuLinks = [
  { href: "/#fitur", label: "Fitur" },
  { href: "/#hari", label: "Sehari bersama BantuSehat" },
  { href: "/#jelajah", label: "Jelajah" },
  { href: "/#dokter", label: "Dokter" },
  { href: "/unduh", label: "Unduh aplikasi Android" },
];

/** Menu hamburger landing; hanya terlihat ≤900px (lihat landing-mobile-nav.css). */
export function LandingMobileMenu() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="mnav" data-open={open}>
      <button
        type="button"
        className="mnav-btn"
        aria-label={open ? "Tutup menu navigasi" : "Buka menu navigasi"}
        aria-expanded={open}
        aria-controls="landing-mobile-menu"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true" />
        <span aria-hidden="true" />
      </button>
      <nav id="landing-mobile-menu" className="mnav-panel" aria-label="Menu landing" inert={!open}>
        {menuLinks.map(({ href, label }) => (
          <Link key={href} href={href} onClick={close}>
            {label}
          </Link>
        ))}
        <div className="mnav-auth">
          <Link className="mnav-in" href="/masuk" onClick={close}>
            Masuk
          </Link>
          <Link className="mnav-up" href="/daftar" onClick={close}>
            Daftar
          </Link>
        </div>
        <Link className="mnav-app" href="/app" onClick={close}>
          Buka aplikasi
        </Link>
        <Link className="mnav-sos" href="/sos" onClick={close}>
          Bantuan darurat 119
        </Link>
      </nav>
    </div>
  );
}
