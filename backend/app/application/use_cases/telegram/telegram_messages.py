"""Pure HTML message builders for Telegram notifications (no I/O)."""

from datetime import date
from html import escape as html_escape
from typing import Any, Dict

DIVIDER = "━━━━━━━━━━━━━━━━━━━━\n"


def _web_link(public_web_url: str, path: str, label: str) -> str:
    return f'<a href="{html_escape(public_web_url.rstrip("/"))}{path}">{label}</a>'


def build_welcome_text(first_name: Any, username: Any, bot_username: str) -> str:
    safe_name = html_escape(str(first_name or username or "Sahabat BantuSehat"))
    return (
        f"<b>BantuSehat Terhubung!</b>\n\n"
        f"Halo {safe_name}, pengingat obat dan perawatan luka Anda kini aktif di Telegram.\n"
        f"Bot <b>@{html_escape(bot_username)}</b> akan mengirimkan notifikasi otomatis sesuai jadwal terapi Anda."
    )


def build_test_text(now_local: str, tz_name: str) -> str:
    return (
        "<b>Tes Koneksi Telegram BantuSehat</b>\n"
        + DIVIDER
        + f"Waktu : {now_local} {html_escape(tz_name)}\n"
        "Status : Koneksi berhasil\n"
        + DIVIDER
        + "Ini hanya tes koneksi, bukan pengingat obat."
    )


def build_community_text(author_name: str, post_title: str, public_web_url: str) -> str:
    return (
        "<b>Diskusi Komunitas Baru</b>\n"
        + DIVIDER
        + f"Dari : {html_escape(author_name)}\n"
        f"Topik : {html_escape(post_title)}\n"
        + DIVIDER
        + _web_link(public_web_url, "/komunitas", "Buka komunitas")
    )


def build_engagement_text(headline: str, message: str, public_web_url: str) -> str:
    return (
        f"<b>{html_escape(headline)}</b>\n"
        + DIVIDER
        + f"{html_escape(message)}\n"
        + DIVIDER
        + _web_link(public_web_url, "/app", "Buka BantuSehat")
    )


def build_reminder_text(
    rem: Dict[str, Any], scheduled_date: date, slot: str, phase: str, tz_name: str, public_web_url: str
) -> str:
    r_type = "Perawatan Luka" if rem.get("reminder_type") == "wound_care" else "Minum Obat"
    title = html_escape(str(rem.get("title") or "Jadwal Terapi"))
    dosage = html_escape(str(rem.get("dosage_instructions") or ""))
    label = "Obat" if rem.get("reminder_type") == "medication" else "Perawatan"
    phase_title = {
        "pre": "Pengingat Obat — 1 Jam Lagi",
        "due": f"Waktunya {r_type}",
        "plus30": "Obat Belum Dikonfirmasi",
        "plus60": "Obat Belum Dikonfirmasi",
        "plus90": "Obat Belum Dikonfirmasi",
    }.get(phase, f"Waktunya {r_type}")
    return (
        f"<b>{phase_title}</b>\n"
        + DIVIDER
        + f"{label} : <b>{title}</b>\n"
        f"Waktu : {scheduled_date.strftime('%d-%m-%Y')} - {slot} {tz_name}\n"
        + (f"Catatan : {dosage}\n" if dosage else "")
        + ("Status : Belum dikonfirmasi\n" if phase.startswith("plus") else "")
        + DIVIDER
        + _web_link(public_web_url, "/app/pengingat", "Buka jadwal hari ini")
    )


def build_dose_markup(rem: Dict[str, Any], scheduled_date: date, slot: str) -> Dict[str, Any]:
    callback_data = f"dose:{rem['id']}:{scheduled_date:%Y%m%d}:{slot.replace(':', '')}"
    return {"inline_keyboard": [[{"text": "Sudah diminum", "callback_data": callback_data}]]}
