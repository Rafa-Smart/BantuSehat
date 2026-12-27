"""Fat use case for Telegram-based Emergency SOS contacts, validation, and alert dispatch."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import html
import secrets
from typing import Any, Optional
import uuid

from app.core.errors import ThirdPartyServiceError, ValidationException
from app.domain.entities.patient_profile import (
    EmergencyContactItem,
    EmergencySosSettings,
    PatientMedicalProfile,
)
from app.application.ports.emergency_sos_profile_repository import EmergencySosProfileRepository
from app.application.ports.telegram_bot_gateway import TelegramBotGateway

DEFAULT_SOS_TEMPLATE = (
    "Saya sedang dalam kondisi darurat dan membutuhkan bantuan segera. "
    "Mohon hubungi saya atau kirim pertolongan ke lokasi saya."
)

LINE_DIVIDER = "━━━━━━━━━━━━━━━━━━━━"


def _clamp_countdown(value: Any) -> int:
    try:
        num = int(value)
    except (TypeError, ValueError):
        return 7
    return max(5, min(10, num))


def _format_invite_link(bot_username: Optional[str], user_id: str, invite_token: str) -> Optional[str]:
    if not bot_username or not user_id or not invite_token:
        return None
    clean_uuid = user_id.replace("-", "").strip().lower()
    if len(clean_uuid) != 32:
        return None
    return f"https://t.me/{bot_username}?start=sos_{clean_uuid}_{invite_token}"


def _parse_sos_start_payload(start_arg: str) -> Optional[tuple[str, str]]:
    raw = (start_arg or "").strip()
    if not raw.startswith("sos_"):
        return None
    parts = raw.split("_", 2)
    if len(parts) != 3:
        return None
    _, uuid_hex, invite_token = parts
    if len(uuid_hex) != 32 or not invite_token:
        return None
    try:
        parsed_uuid = str(uuid.UUID(hex=uuid_hex))
    except ValueError:
        return None
    return parsed_uuid, invite_token


def _settings_from_payload(payload: dict[str, Any]) -> EmergencySosSettings:
    tpl = str(payload.get("message_template") or "").strip()
    return EmergencySosSettings(
        message_template=tpl or DEFAULT_SOS_TEMPLATE,
        include_location=bool(payload.get("include_location", True)),
        auto_alert_on_crisis_chat=bool(payload.get("auto_alert_on_crisis_chat", True)),
    )


@dataclass
class ManageEmergencySosUseCase:
    """Orchestrates emergency contacts, Telegram DB validation, invite binding, and SOS dispatch."""

    _profile_repo: EmergencySosProfileRepository
    _telegram_client: TelegramBotGateway

    async def _get_bot_username(self) -> Optional[str]:
        if not self._telegram_client.is_configured:
            return None
        try:
            identity = await self._telegram_client.get_identity()
            return identity.get("username")
        except Exception:
            return None

    def _serialize_contact(
        self,
        contact: EmergencyContactItem,
        user_id: str,
        bot_username: Optional[str],
    ) -> dict[str, Any]:
        return {
            "id": contact.id,
            "name": contact.name,
            "phone": contact.phone or "",
            "relation": contact.relationship or None,
            "is_active": contact.enabled_for_sos,
            "telegram_linked": bool(contact.telegram_chat_id),
            "telegram_chat_id": contact.telegram_chat_id,
            "telegram_username": contact.telegram_username,
            "invite_token": contact.invite_token,
            "invite_link": _format_invite_link(bot_username, user_id, contact.invite_token or ""),
        }

    async def get_sos_config(self, user_id: str) -> dict[str, Any]:
        profile = await self._profile_repo.get_medical_profile(user_id)
        bot_username = await self._get_bot_username()
        contacts = profile.emergency_contacts if profile else []
        settings = profile.sos_settings if profile else EmergencySosSettings()
        return {
            "bot_configured": self._telegram_client.is_configured,
            "bot_username": bot_username,
            "patient_name": (profile.full_name if profile else None) or "Pengguna BantuSehat",
            "emergency_contacts": [
                self._serialize_contact(c, user_id, bot_username) for c in contacts
            ],
            "sos_settings": {
                "message_template": settings.message_template or DEFAULT_SOS_TEMPLATE,
                "include_location": settings.include_location,
                "auto_alert_on_crisis_chat": settings.auto_alert_on_crisis_chat,
                "countdown_seconds": _clamp_countdown(getattr(settings, "countdown_seconds", 7)),
            },
        }

    async def validate_phone_telegram(self, user_id: str, phone: str) -> dict[str, Any]:
        clean_phone = (phone or "").strip()
        if len(clean_phone) < 8:
            raise ValidationException("Nomor telepon minimal 8 digit.")
        # Hanya status dan undangan: nama & username pemilik nomor tidak pernah dikembalikan.
        lookup = await self._profile_repo.lookup_telegram_by_phone(clean_phone)
        bot_username = await self._get_bot_username()
        invite_token = secrets.token_hex(8)
        return {
            "found": bool(lookup.get("found")),
            "invite_token": invite_token,
            "invite_link": _format_invite_link(bot_username, user_id, invite_token),
            "bot_username": bot_username,
        }

    async def _build_contact(
        self,
        raw: dict[str, Any],
        existing_by_id: dict[str, EmergencyContactItem],
    ) -> EmergencyContactItem:
        name = str(raw.get("name") or "").strip()
        phone = str(raw.get("phone") or "").strip()
        if not name or not phone:
            raise ValidationException("Nama dan nomor telepon kontak darurat wajib diisi.")
        cid = str(raw.get("id") or "").strip() or str(uuid.uuid4())
        existing = existing_by_id.get(cid)
        phone_changed = existing is not None and (existing.phone or "").strip() != phone
        # A new phone number is a new contact: rotate the invite so links handed
        # out for the old number stop working.
        if phone_changed:
            invite_token = secrets.token_hex(8)
        else:
            invite_token = (
                str(raw.get("invite_token") or "").strip()
                or (existing.invite_token if existing and existing.invite_token else None)
                or secrets.token_hex(8)
            )
        # Kontak hanya terhubung ke Telegram setelah penerima sendiri menekan Start di tautan
        # undangan (persetujuan). Nomor yang cocok di database TIDAK otomatis mengikat chat.
        chat_id = None if phone_changed else (existing.telegram_chat_id if existing else None)
        tg_username = None if phone_changed else (existing.telegram_username if existing else None)

        return EmergencyContactItem(
            id=cid,
            name=name,
            relationship=str(raw.get("relation") or raw.get("relationship") or "").strip(),
            phone=phone,
            telegram_chat_id=chat_id,
            telegram_username=tg_username,
            enabled_for_sos=bool(raw.get("is_active", raw.get("enabled_for_sos", True))),
            invite_token=invite_token,
        )

    async def upsert_contacts_and_settings(
        self,
        user_id: str,
        contacts_payload: list[dict[str, Any]],
        sos_settings_payload: Optional[dict[str, Any]] = None,
    ) -> dict[str, Any]:
        profile = await self._profile_repo.get_medical_profile(user_id)
        if profile is None:
            profile = PatientMedicalProfile(user_id=user_id)

        existing_by_id = {c.id: c for c in profile.emergency_contacts}
        new_contacts: list[EmergencyContactItem] = []
        for raw in contacts_payload:
            new_contacts.append(await self._build_contact(raw, existing_by_id))

        profile.emergency_contacts = new_contacts
        if new_contacts:
            first = new_contacts[0]
            profile.emergency_contact = f"{first.name} ({first.phone})"
        else:
            profile.emergency_contact = None

        if sos_settings_payload is not None:
            profile.sos_settings = _settings_from_payload(sos_settings_payload)

        await self._profile_repo.save_medical_profile(profile)
        return await self.get_sos_config(user_id)

    async def bind_invite_start_command(
        self,
        start_arg: str,
        chat_id: int,
        username: Optional[str],
    ) -> dict[str, Any]:
        parsed = _parse_sos_start_payload(start_arg)
        if not parsed:
            return {"ok": False, "reason": "invalid_payload"}
        user_id, invite_token = parsed
        matched = await self._profile_repo.bind_emergency_contact_by_invite_token(
            user_id=user_id,
            invite_token=invite_token,
            chat_id=chat_id,
            username=username,
        )
        if matched is None:
            await self._telegram_client.send_message(
                chat_id=chat_id,
                text=(
                    "⚠️ <b>Tautan Undangan Tidak Ditemukan</b>\n"
                    f"{LINE_DIVIDER}\n"
                    "Pastikan pengirim sudah menyimpan kontak Anda di BantuSehat dan mengirim ulang tautan terbaru."
                ),
            )
            return {"ok": False, "reason": "contact_not_found"}

        profile = await self._profile_repo.get_medical_profile(user_id)
        sender_name = html.escape((profile.full_name if profile else None) or "Pengguna BantuSehat")
        contact_name = html.escape(matched.name)
        await self._telegram_client.send_message(
            chat_id=chat_id,
            text=(
                "✅ <b>Kontak Darurat Terhubung</b>\n"
                f"{LINE_DIVIDER}\n"
                f"Halo <b>{contact_name}</b>, akun Telegram Anda kini aktif sebagai kontak darurat untuk <b>{sender_name}</b>.\n"
                f"{LINE_DIVIDER}\n"
                "Anda akan menerima peringatan darurat & lokasi peta secara otomatis jika terjadi kondisi darurat."
            ),
        )
        return {"ok": True, "user_id": user_id, "contact_id": matched.id}

    def _build_sos_html_message(
        self,
        sender_name: str,
        trigger_source: str,
        body_text: str,
        latitude: Optional[float],
        longitude: Optional[float],
        accuracy_meters: Optional[float],
        include_location: bool,
    ) -> str:
        source_label = (
            "Deteksi Krisis Chat AI"
            if trigger_source == "crisis_chat"
            else "Tombol Darurat SOS"
        )
        now_wib = datetime.now(timezone.utc).astimezone().strftime("%d %b %Y, %H:%M")
        # Placeholder template diisi nilai sebenarnya agar penerima tidak melihat "{nama}" mentah.
        # Bila nama pengirim tidak diketahui (fallback), template dikirim apa adanya.
        if sender_name != "Pengguna BantuSehat":
            body_text = (
                body_text.replace("{nama}", sender_name)
                .replace("{pemicu}", source_label)
                .replace("{waktu}", now_wib)
            )
        lines = [
            "🚨 <b>PERINGATAN DARURAT BANTUSEHAT</b>",
            LINE_DIVIDER,
            f"👤 <b>Dari:</b> {html.escape(sender_name)}",
            f"⚡ <b>Sumber:</b> {html.escape(source_label)}",
            f"🕒 <b>Waktu:</b> {html.escape(now_wib)}",
            LINE_DIVIDER,
            f"💬 <b>Pesan:</b>\n{html.escape(body_text)}",
        ]
        if include_location and latitude is not None and longitude is not None:
            maps_url = f"https://maps.google.com/?q={latitude:.6f},{longitude:.6f}"
            acc_str = f" (±{int(round(accuracy_meters))} m)" if accuracy_meters else ""
            lines.extend(
                [
                    LINE_DIVIDER,
                    f"📍 <b>Lokasi Terkini{html.escape(acc_str)}:</b>",
                    f'<a href="{maps_url}">Buka Peta Lokasi ({latitude:.5f}, {longitude:.5f})</a>',
                ]
            )
        lines.extend(
            [
                LINE_DIVIDER,
                "<i>Segera hubungi pengirim atau layanan darurat 119 jika tidak merespons.</i>",
            ]
        )
        return "\n".join(lines)

    async def _send_alerts(
        self,
        contacts: list[EmergencyContactItem],
        message_html: str,
        send_location: bool,
        latitude: Optional[float],
        longitude: Optional[float],
    ) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
        sent_to: list[dict[str, Any]] = []
        failed_to: list[dict[str, Any]] = []
        for contact in contacts:
            chat_id = int(contact.telegram_chat_id)  # type: ignore[arg-type]
            try:
                await self._telegram_client.send_message(chat_id=chat_id, text=message_html)
                if send_location:
                    await self._telegram_client.send_location(
                        chat_id=chat_id,
                        latitude=latitude,
                        longitude=longitude,
                    )
                sent_to.append({"id": contact.id, "name": contact.name, "phone": contact.phone})
            except Exception as exc:
                failed_to.append({"id": contact.id, "name": contact.name, "error": str(exc)})
        return sent_to, failed_to

    async def trigger_sos_alert(
        self,
        user_id: str,
        trigger_source: str = "manual_sos",
        custom_message: Optional[str] = None,
        latitude: Optional[float] = None,
        longitude: Optional[float] = None,
        accuracy_meters: Optional[float] = None,
    ) -> dict[str, Any]:
        if not self._telegram_client.is_configured:
            raise ThirdPartyServiceError("Telegram bot belum dikonfigurasi di server.")

        profile = await self._profile_repo.get_medical_profile(user_id)
        if profile is None:
            raise ValidationException("Profil medis belum dilengkapi.")

        active_linked = [
            c
            for c in profile.emergency_contacts
            if c.enabled_for_sos and c.telegram_chat_id
        ]
        if not active_linked:
            raise ValidationException(
                "Belum ada kontak darurat aktif yang terhubung ke Telegram. Tambahkan atau bagikan link undangan terlebih dahulu."
            )

        settings = profile.sos_settings or EmergencySosSettings()
        sender_name = (profile.full_name or "").strip() or "Pengguna BantuSehat"
        body_text = (custom_message or "").strip() or settings.message_template or DEFAULT_SOS_TEMPLATE
        include_loc = bool(settings.include_location)
        message_html = self._build_sos_html_message(
            sender_name=sender_name,
            trigger_source=trigger_source,
            body_text=body_text,
            latitude=latitude,
            longitude=longitude,
            accuracy_meters=accuracy_meters,
            include_location=include_loc,
        )
        location_included = bool(include_loc and latitude is not None and longitude is not None)
        sent_to, failed_to = await self._send_alerts(
            active_linked, message_html, location_included, latitude, longitude
        )
        return {
            "ok": len(sent_to) > 0,
            "sent_count": len(sent_to),
            "failed_count": len(failed_to),
            "total_active": len(active_linked),
            "sent_to": sent_to,
            "failed_to": failed_to,
            "location_included": location_included,
            "dispatched_at": datetime.now(timezone.utc).isoformat(),
        }
