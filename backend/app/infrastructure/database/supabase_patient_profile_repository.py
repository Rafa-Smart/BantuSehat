"""Supabase adapter for patient medical profiles with AEAD encryption."""

from __future__ import annotations

from datetime import date, datetime, timezone
import re
from typing import Any, Optional

from app.core.encryption import DataEncryptor, EncryptionError
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.patient_profile import (
    EmergencyContactItem,
    EmergencySosSettings,
    PatientMedicalProfile,
)
from app.domain.repositories.base_patient_profile_repository import BasePatientProfileRepository


def _normalize_id_phone_candidates(phone: str) -> list[str]:
    digits = re.sub(r"\D+", "", phone or "")
    if not digits:
        return []
    candidates = {digits}
    if digits.startswith("0") and len(digits) >= 9:
        candidates.add(f"62{digits[1:]}")
        candidates.add(f"+62{digits[1:]}")
    elif digits.startswith("62") and len(digits) >= 10:
        candidates.add(f"0{digits[2:]}")
        candidates.add(f"+{digits}")
    return list(candidates)


def _deserialize_contacts(raw_list: Any, legacy_contact: Optional[str]) -> list[EmergencyContactItem]:
    items: list[EmergencyContactItem] = []
    if isinstance(raw_list, list):
        for raw in raw_list:
            if not isinstance(raw, dict):
                continue
            cid = str(raw.get("id") or "").strip()
            name = str(raw.get("name") or "").strip()
            if not cid or not name:
                continue
            chat_id_raw = raw.get("telegram_chat_id")
            chat_id = int(chat_id_raw) if isinstance(chat_id_raw, int) and not isinstance(chat_id_raw, bool) else None
            items.append(
                EmergencyContactItem(
                    id=cid,
                    name=name,
                    relationship=str(raw.get("relationship") or ""),
                    phone=raw.get("phone"),
                    telegram_chat_id=chat_id,
                    telegram_username=raw.get("telegram_username"),
                    enabled_for_sos=bool(raw.get("enabled_for_sos", True)),
                    invite_token=raw.get("invite_token"),
                )
            )
    if not items and legacy_contact and legacy_contact.strip():
        items.append(
            EmergencyContactItem(
                id="legacy-1",
                name="Kontak Darurat Utama",
                relationship="Keluarga",
                phone=legacy_contact.strip(),
                enabled_for_sos=True,
            )
        )
    return items


def _deserialize_sos_settings(raw: Any) -> EmergencySosSettings:
    if not isinstance(raw, dict):
        return EmergencySosSettings()
    default = EmergencySosSettings()
    tpl = str(raw.get("message_template") or "").strip() or default.message_template
    return EmergencySosSettings(
        message_template=tpl[:500],
        include_location=bool(raw.get("include_location", True)),
        auto_alert_on_crisis_chat=bool(raw.get("auto_alert_on_crisis_chat", True)),
    )


def _clean_strings(values: Any) -> list[str]:
    return [str(x) for x in (values or []) if str(x).strip()]


def _profile_from_payload(user_id: str, row: dict, payload: dict) -> PatientMedicalProfile:
    legacy_contact = payload.get("emergency_contact")
    return PatientMedicalProfile(
        user_id=user_id,
        full_name=str(payload.get("full_name") or ""),
        birth_date=payload.get("birth_date"),
        gender=payload.get("gender"),
        address=payload.get("address"),
        phone=payload.get("phone"),
        emergency_contact=legacy_contact,
        emergency_contacts=_deserialize_contacts(payload.get("emergency_contacts"), legacy_contact),
        sos_settings=_deserialize_sos_settings(payload.get("sos_settings")),
        allergies=_clean_strings(payload.get("allergies")),
        chronic_conditions=_clean_strings(payload.get("chronic_conditions")),
        regular_medications=_clean_strings(payload.get("regular_medications")),
        nik=payload.get("nik"),
        medical_profile_updated_at=row.get("medical_profile_updated_at"),
        medical_profile_prompted_at=row.get("medical_profile_prompted_at"),
    )


def _is_valid_legacy_row(full_name: Any, birth_date: Any, gender: Any, allergies: Any, chronic: Any) -> bool:
    return not (
        (full_name is not None and not isinstance(full_name, str))
        or (birth_date is not None and not isinstance(birth_date, str))
        or (gender is not None and (not isinstance(gender, str) or gender not in {"male", "female"}))
        or not isinstance(allergies, list)
        or any(not isinstance(value, str) or not value.strip() for value in allergies)
        or not isinstance(chronic, list)
        or any(not isinstance(value, str) or not value.strip() for value in chronic)
    )


def _profile_from_legacy_row(user_id: str, row: dict) -> PatientMedicalProfile:
    allergies = row.get("allergies", [])
    chronic = row.get("chronic_conditions", [])
    gender = row.get("gender")
    birth_date = row.get("birth_date")
    full_name = row.get("full_name")
    if not _is_valid_legacy_row(full_name, birth_date, gender, allergies, chronic):
        raise ThirdPartyServiceError("Profil pasien tersimpan tidak valid.")
    legacy_contact = row.get("emergency_contact")
    return PatientMedicalProfile(
        user_id=user_id,
        full_name=str(full_name or ""),
        birth_date=birth_date,
        gender=gender,
        emergency_contact=legacy_contact,
        emergency_contacts=_deserialize_contacts(None, legacy_contact),
        allergies=[str(x) for x in allergies],
        chronic_conditions=[str(x) for x in chronic],
        medical_profile_updated_at=row.get("medical_profile_updated_at"),
        medical_profile_prompted_at=row.get("medical_profile_prompted_at"),
    )


def _encrypted_profile_payload(profile: PatientMedicalProfile) -> dict[str, Any]:
    contacts_payload = [
        {
            "id": c.id,
            "name": c.name,
            "relationship": c.relationship,
            "phone": c.phone,
            "telegram_chat_id": c.telegram_chat_id,
            "telegram_username": c.telegram_username,
            "enabled_for_sos": c.enabled_for_sos,
            "invite_token": c.invite_token,
        }
        for c in (profile.emergency_contacts or [])
    ]
    sos_payload = {
        "message_template": profile.sos_settings.message_template,
        "include_location": profile.sos_settings.include_location,
        "auto_alert_on_crisis_chat": profile.sos_settings.auto_alert_on_crisis_chat,
    }
    return {
        "full_name": profile.full_name,
        "birth_date": profile.birth_date,
        "gender": profile.gender,
        "address": profile.address,
        "phone": profile.phone,
        "emergency_contact": profile.emergency_contact,
        "emergency_contacts": contacts_payload,
        "sos_settings": sos_payload,
        "allergies": profile.allergies,
        "chronic_conditions": profile.chronic_conditions,
        "regular_medications": profile.regular_medications,
        "nik": profile.nik,
    }


class SupabasePatientProfileRepository(BasePatientProfileRepository):
    def __init__(self, client: Any, encryptor: Optional[DataEncryptor] = None):
        self._client = client
        self._encryptor = encryptor

    def _ready(self) -> None:
        if self._client is None or not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Penyimpanan profil pasien belum dikonfigurasi.")

    def _require_encryptor(self) -> DataEncryptor:
        if self._encryptor is None or not self._encryptor.is_configured:
            raise ThirdPartyServiceError("Kunci enkripsi profil pasien belum dikonfigurasi.")
        return self._encryptor

    async def get_medical_profile(self, user_id: str) -> PatientMedicalProfile:
        self._ready()
        try:
            rows = await self._client.get(
                "profiles",
                {
                    "id": f"eq.{user_id}",
                    "select": (
                        "id,full_name,birth_date,gender,allergies,chronic_conditions,"
                        "emergency_contact,encrypted_medical_profile,"
                        "medical_profile_updated_at,medical_profile_prompted_at"
                    ),
                    "limit": "1",
                },
            )
        except Exception as exc:
            raise ThirdPartyServiceError("Profil pasien belum dapat dimuat.") from exc

        if not rows:
            return PatientMedicalProfile(user_id=user_id)

        row = rows[0]
        token = row.get("encrypted_medical_profile")
        if token:
            try:
                enc = self._require_encryptor()
                payload = enc.decrypt_json(token, aad=f"profile:{user_id}")
            except EncryptionError as exc:
                raise ThirdPartyServiceError("Profil medis terenkripsi tidak dapat didekripsi.") from exc
            return _profile_from_payload(user_id, row, payload)

        # Fallback to legacy unencrypted columns prior to migration
        return _profile_from_legacy_row(user_id, row)

    async def save_medical_profile(self, profile: PatientMedicalProfile) -> PatientMedicalProfile:
        self._ready()
        enc = self._require_encryptor()
        now_iso = datetime.now(timezone.utc).isoformat()
        payload = _encrypted_profile_payload(profile)
        try:
            encrypted = enc.encrypt_json(payload, aad=f"profile:{profile.user_id}")
            await self._client.upsert(
                "profiles",
                {
                    "id": profile.user_id,
                    "full_name": "",
                    "birth_date": None,
                    "gender": None,
                    "allergies": [],
                    "chronic_conditions": [],
                    "emergency_contact": None,
                    "encrypted_medical_profile": encrypted,
                    "medical_profile_updated_at": now_iso,
                    "medical_profile_prompted_at": profile.medical_profile_prompted_at or now_iso,
                },
            )
            await self._sync_phone_number(profile)
        except EncryptionError as exc:
            raise ThirdPartyServiceError("Gagal mengenkripsi profil pasien.") from exc
        except Exception as exc:
            raise ThirdPartyServiceError("Profil pasien gagal disimpan.") from exc

        profile.medical_profile_updated_at = now_iso
        if not profile.medical_profile_prompted_at:
            profile.medical_profile_prompted_at = now_iso
        return profile

    async def _sync_phone_number(self, profile: PatientMedicalProfile) -> None:
        if (profile.phone or "").strip():
            try:
                await self._client.patch(
                    "profiles",
                    {"id": f"eq.{profile.user_id}"},
                    {"phone_number": profile.phone.strip()},
                )
            except Exception:
                # Best-effort phone_number sync; never block encrypted profile save.
                pass

    async def mark_onboarding_prompted(self, user_id: str) -> None:
        self._ready()
        now_iso = datetime.now(timezone.utc).isoformat()
        try:
            rows = await self._client.get("profiles", {"id": f"eq.{user_id}", "select": "id", "limit": "1"})
            if rows:
                await self._client.patch(
                    "profiles",
                    {"id": f"eq.{user_id}"},
                    {"medical_profile_prompted_at": now_iso},
                )
            else:
                await self._client.upsert(
                    "profiles",
                    {"id": user_id, "full_name": "", "medical_profile_prompted_at": now_iso},
                )
        except Exception as exc:
            raise ThirdPartyServiceError("Status onboarding profil gagal diperbarui.") from exc

    async def lookup_telegram_by_phone(self, phone: str) -> dict[str, Any]:
        """Check whether a phone number exists in BantuSehat AND has logged in/linked Telegram."""
        self._ready()
        candidates = _normalize_id_phone_candidates(phone)
        empty_res = {
            "found": False,
            "has_account": False,
            "telegram_logged_in": False,
            "telegram_chat_id": None,
            "telegram_username": None,
            "full_name": None,
        }
        if not candidates:
            return empty_res
        try:
            in_list = ",".join(f'"{c}"' for c in candidates)
            rows = await self._client.get(
                "profiles",
                {
                    "phone_number": f"in.({in_list})",
                    "select": "id,full_name,phone_number,telegram_chat_id,telegram_username,telegram_linked_at",
                    "limit": "5",
                },
            )
        except Exception as exc:
            raise ThirdPartyServiceError("Gagal memeriksa nomor di database Telegram.") from exc

        if not rows:
            return empty_res

        for row in rows:
            raw_chat_id = row.get("telegram_chat_id")
            chat_id = (
                int(raw_chat_id)
                if isinstance(raw_chat_id, int) and not isinstance(raw_chat_id, bool) and raw_chat_id > 0
                else None
            )
            has_tg_login = bool(chat_id and (row.get("telegram_linked_at") or row.get("telegram_username") or chat_id))
            if chat_id and has_tg_login:
                return {
                    "found": True,
                    "has_account": True,
                    "telegram_logged_in": True,
                    "telegram_chat_id": chat_id,
                    "telegram_username": row.get("telegram_username"),
                    "full_name": row.get("full_name"),
                }

        return {
            "found": False,
            "has_account": True,
            "telegram_logged_in": False,
            "telegram_chat_id": None,
            "telegram_username": None,
            "full_name": rows[0].get("full_name"),
        }

    async def bind_emergency_contact_by_invite_token(
        self,
        user_id: str,
        invite_token: str,
        chat_id: int,
        username: Optional[str],
    ) -> Optional[EmergencyContactItem]:
        """Bind a Telegram chat_id to an emergency contact matching invite_token."""
        self._ready()
        if not user_id or not invite_token or not chat_id:
            return None
        profile = await self.get_medical_profile(user_id)
        if not profile:
            return None
        matched: Optional[EmergencyContactItem] = None
        for contact in profile.emergency_contacts:
            if contact.invite_token == invite_token:
                matched = contact
                break
        if matched is None:
            return None
        # An invite link binds one Telegram account. A contact that is already
        # linked to another chat cannot be re-pointed by whoever holds the link.
        if matched.telegram_chat_id and int(matched.telegram_chat_id) != int(chat_id):
            return None
        matched.telegram_chat_id = chat_id
        matched.telegram_username = username
        await self.save_medical_profile(profile)
        return matched

