"""Satu panggilan untuk gerbang aplikasi: peran anggota, status persetujuan, dan kebutuhan onboarding.

Sebelumnya web memanggil /community/me, lalu /privacy/consent, lalu /profile/medical secara
berurutan di setiap pindah halaman. Ketiganya kini dibaca paralel. Bagian yang gagal bernilai
None sehingga klien dapat jatuh ke alur lamanya untuk bagian itu saja; peran wajib ada.
"""
from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass
from typing import Any, Protocol

from app.domain.entities.patient_consent import PatientConsent

logger = logging.getLogger(__name__)


class MemberLookup(Protocol):
    async def member(self, user_id: str, *, create: bool = True) -> dict: ...
    def public_member(self, row: dict, *, include_private: bool = False) -> dict: ...


class ConsentLookup(Protocol):
    async def execute(self, user_id: str) -> PatientConsent | None: ...


class ProfileLookup(Protocol):
    async def get(self, user_id: str) -> Any: ...


@dataclass(frozen=True)
class SessionBootstrap:
    member: dict
    consent: PatientConsent | None
    consent_known: bool
    needs_onboarding: bool | None


class GetSessionBootstrapUseCase:
    def __init__(self, members: MemberLookup, consent: ConsentLookup, profiles: ProfileLookup):
        self._members = members
        self._consent = consent
        self._profiles = profiles

    async def execute(self, user_id: str) -> SessionBootstrap:
        member, consent, profile = await asyncio.gather(
            self._members.member(user_id),
            self._consent.execute(user_id),
            self._profiles.get(user_id),
            return_exceptions=True,
        )
        if isinstance(member, BaseException):
            raise member
        consent_known = not isinstance(consent, BaseException)
        if not consent_known:
            logger.warning("bootstrap: status persetujuan tidak terbaca (%s)", type(consent).__name__)
        needs_onboarding = None
        if isinstance(profile, BaseException):
            logger.warning("bootstrap: profil medis tidak terbaca (%s)", type(profile).__name__)
        else:
            needs_onboarding = bool(profile.needs_onboarding())
        return SessionBootstrap(
            member=self._members.public_member(member, include_private=True),
            consent=consent if consent_known else None,
            consent_known=consent_known,
            needs_onboarding=needs_onboarding,
        )
