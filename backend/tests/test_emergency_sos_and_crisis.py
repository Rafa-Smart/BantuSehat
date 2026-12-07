import uuid
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.application.use_cases.manage_emergency_sos import (
    LINE_DIVIDER,
    ManageEmergencySosUseCase,
)
from app.domain.entities.patient_profile import (
    EmergencyContactItem,
    EmergencySosSettings,
    PatientMedicalProfile,
)
from app.domain.services.crisis_detector import detect_self_harm_crisis


def test_crisis_detector_flags_indonesian_and_english_self_harm():
    assert detect_self_harm_crisis("aku mau bundir malam ini").detected is True
    assert detect_self_harm_crisis("rasanya ingin mengakhiri hidup").detected is True
    assert detect_self_harm_crisis("I want to kill myself").detected is True


def test_crisis_detector_ignores_normal_medical_symptoms():
    assert detect_self_harm_crisis("saya demam dan batuk sejak kemarin").detected is False
    assert detect_self_harm_crisis("kepala pusing dan mual").detected is False
    assert detect_self_harm_crisis("").detected is False


@pytest.mark.asyncio
async def test_validate_phone_telegram_three_states():
    user_id = str(uuid.uuid4())
    repo = MagicMock()
    repo.lookup_telegram_by_phone = AsyncMock(
        side_effect=[
            {
                "found": True,
                "has_account": True,
                "telegram_logged_in": True,
                "telegram_chat_id": 123456789,
                "telegram_username": "budi_tg",
                "full_name": "Budi Santoso",
            },
            {
                "found": False,
                "has_account": True,
                "telegram_logged_in": False,
                "telegram_chat_id": None,
                "telegram_username": None,
                "full_name": "Ani",
            },
            {
                "found": False,
                "has_account": False,
                "telegram_logged_in": False,
                "telegram_chat_id": None,
                "telegram_username": None,
                "full_name": None,
            },
        ]
    )
    tg = MagicMock()
    tg.is_configured.return_value = True
    tg.get_identity = AsyncMock(return_value={"username": "BantuSehatBot"})

    uc = ManageEmergencySosUseCase(_profile_repo=repo, _telegram_client=tg)

    res_found = await uc.validate_phone_telegram(user_id, "08123456789")
    assert res_found["found"] is True
    assert res_found["has_account"] is True
    assert res_found["telegram_logged_in"] is True
    assert res_found["telegram_username"] == "budi_tg"

    res_no_tg = await uc.validate_phone_telegram(user_id, "08111111111")
    assert res_no_tg["found"] is False
    assert res_no_tg["has_account"] is True
    assert res_no_tg["telegram_logged_in"] is False

    res_missing = await uc.validate_phone_telegram(user_id, "08999999999")
    assert res_missing["found"] is False
    assert res_missing["has_account"] is False
    assert res_missing["telegram_logged_in"] is False
    assert res_missing["invite_link"].startswith(
        f"https://t.me/BantuSehatBot?start=sos_{user_id.replace('-', '')}_"
    )


@pytest.mark.asyncio
async def test_repository_lookup_telegram_by_phone_distinguishes_login_status():
    from app.infrastructure.database.supabase_patient_profile_repository import (
        SupabasePatientProfileRepository,
    )

    mock_client = MagicMock()
    mock_client.is_configured.return_value = True
    mock_client.get = AsyncMock(
        side_effect=[
            [{"id": "u1", "full_name": "Budi", "phone_number": "08123456789", "telegram_chat_id": None, "telegram_username": None, "telegram_linked_at": None}],
            [{"id": "u2", "full_name": "Siti", "phone_number": "628123456789", "telegram_chat_id": 555666, "telegram_username": "siti_tg", "telegram_linked_at": "2026-12-07T00:00:00Z"}],
            [],
        ]
    )
    repo = SupabasePatientProfileRepository(client=mock_client, encryptor=MagicMock())

    no_tg = await repo.lookup_telegram_by_phone("08123456789")
    assert no_tg["found"] is False
    assert no_tg["has_account"] is True
    assert no_tg["telegram_logged_in"] is False

    with_tg = await repo.lookup_telegram_by_phone("08123456789")
    assert with_tg["found"] is True
    assert with_tg["has_account"] is True
    assert with_tg["telegram_logged_in"] is True
    assert with_tg["telegram_chat_id"] == 555666

    missing = await repo.lookup_telegram_by_phone("08999999999")
    assert missing["found"] is False
    assert missing["has_account"] is False
    assert missing["telegram_logged_in"] is False


@pytest.mark.asyncio
async def test_upsert_contacts_add_edit_delete_and_auto_link():
    user_id = str(uuid.uuid4())
    profile = PatientMedicalProfile(user_id=user_id, full_name="Siti Aminah")
    repo = MagicMock()
    repo.get_medical_profile = AsyncMock(return_value=profile)
    repo.save_medical_profile = AsyncMock()
    repo.lookup_telegram_by_phone = AsyncMock(
        return_value={
            "found": True,
            "telegram_chat_id": 99887766,
            "telegram_username": "ibu_siti",
            "full_name": "Ibu Siti",
        }
    )
    tg = MagicMock()
    tg.is_configured.return_value = True
    tg.get_identity = AsyncMock(return_value={"username": "BantuSehatBot"})

    uc = ManageEmergencySosUseCase(_profile_repo=repo, _telegram_client=tg)
    result = await uc.upsert_contacts_and_settings(
        user_id=user_id,
        contacts_payload=[
            {"name": "Ibu", "phone": "081234567890", "relation": "Orang Tua", "is_active": True}
        ],
        sos_settings_payload={
            "message_template": "Tolong saya butuh bantuan segera!",
            "include_location": True,
            "auto_alert_on_crisis_chat": True,
        },
    )

    assert len(result["emergency_contacts"]) == 1
    assert result["emergency_contacts"][0]["telegram_linked"] is True
    assert result["emergency_contacts"][0]["telegram_chat_id"] == 99887766
    assert result["sos_settings"]["message_template"] == "Tolong saya butuh bantuan segera!"
    repo.save_medical_profile.assert_awaited_once()

    # Delete all contacts
    result_empty = await uc.upsert_contacts_and_settings(user_id=user_id, contacts_payload=[])
    assert result_empty["emergency_contacts"] == []


@pytest.mark.asyncio
async def test_trigger_sos_alert_sends_formatted_message_and_location():
    user_id = str(uuid.uuid4())
    profile = PatientMedicalProfile(
        user_id=user_id,
        full_name="Andi Wijaya",
        emergency_contacts=[
            EmergencyContactItem(
                id="c1",
                name="Keluarga 1",
                phone="0811111111",
                enabled_for_sos=True,
                telegram_chat_id=111222333,
            ),
            EmergencyContactItem(
                id="c2",
                name="Nonaktif",
                phone="0822222222",
                enabled_for_sos=False,
                telegram_chat_id=444555666,
            ),
        ],
        sos_settings=EmergencySosSettings(
            message_template="Kecelakaan di jalan, butuh pertolongan.",
            include_location=True,
        ),
    )
    repo = MagicMock()
    repo.get_medical_profile = AsyncMock(return_value=profile)

    tg = MagicMock()
    tg.is_configured.return_value = True
    tg.send_message = AsyncMock(return_value={"ok": True})
    tg.send_location = AsyncMock(return_value={"ok": True})

    uc = ManageEmergencySosUseCase(_profile_repo=repo, _telegram_client=tg)
    res = await uc.trigger_sos_alert(
        user_id=user_id,
        trigger_source="manual_sos",
        latitude=-6.200000,
        longitude=106.816666,
        accuracy_meters=12.4,
    )

    assert res["ok"] is True
    assert res["sent_count"] == 1
    assert res["total_active"] == 1
    assert res["location_included"] is True

    tg.send_message.assert_awaited_once()
    sent_html = tg.send_message.await_args.kwargs["text"]
    assert LINE_DIVIDER in sent_html
    assert "Andi Wijaya" in sent_html
    assert "Kecelakaan di jalan, butuh pertolongan." in sent_html
    assert "https://maps.google.com/?q=-6.200000,106.816666" in sent_html

    tg.send_location.assert_awaited_once_with(
        chat_id=111222333,
        latitude=-6.200000,
        longitude=106.816666,
    )


@pytest.mark.asyncio
async def test_bind_invite_start_command_binds_contact_and_sends_confirmation():
    user_id = str(uuid.uuid4())
    invite_token = "abcd1234ef567890"
    start_arg = f"sos_{user_id.replace('-', '')}_{invite_token}"

    contact = EmergencyContactItem(
        id="c1",
        name="Kakak",
        phone="0812345678",
        invite_token=invite_token,
        telegram_chat_id=777888999,
    )
    repo = MagicMock()
    repo.bind_emergency_contact_by_invite_token = AsyncMock(return_value=contact)
    repo.get_medical_profile = AsyncMock(
        return_value=PatientMedicalProfile(user_id=user_id, full_name="Rina")
    )

    tg = MagicMock()
    tg.send_message = AsyncMock(return_value={"ok": True})

    uc = ManageEmergencySosUseCase(_profile_repo=repo, _telegram_client=tg)
    res = await uc.bind_invite_start_command(
        start_arg=start_arg,
        chat_id=777888999,
        username="kakak_rina",
    )

    assert res["ok"] is True
    assert res["user_id"] == user_id
    repo.bind_emergency_contact_by_invite_token.assert_awaited_once_with(
        user_id=user_id,
        invite_token=invite_token,
        chat_id=777888999,
        username="kakak_rina",
    )
    tg.send_message.assert_awaited_once()
    assert "Kontak Darurat Terhubung" in tg.send_message.await_args.kwargs["text"]
