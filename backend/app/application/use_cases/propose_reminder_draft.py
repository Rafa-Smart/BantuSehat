"""Membuat draf pengingat obat dari pesan chat. Hanya membaca; tidak menulis ke database."""

import logging
from typing import List, Optional, Tuple

from app.application.use_cases.catalog_matching import CatalogUnavailableError, pick_single_product, search_catalog
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.domain.entities.reminder_draft import ReminderDraft
from app.domain.services.reminder_schedule_rules import parse_duration_days, parse_start_offset_days
from app.domain.services.reminder_draft_rules import (
    catalog_ref_from_source_url,
    catalog_search_term,
    extract_medicine_names,
    is_reminder_request,
    parse_times,
)

logger = logging.getLogger(__name__)


class ProposeReminderDraftUseCase:
    def __init__(self, medicine_search: SearchMedicinesUseCase) -> None:
        self._medicine_search = medicine_search

    async def execute(self, message: str) -> List[ReminderDraft]:
        if not is_reminder_request(message):
            return []
        names = extract_medicine_names(message)
        if not names:
            return []
        times, ambiguous_time = parse_times(message)
        start_offset_days = parse_start_offset_days(message)
        duration_days = parse_duration_days(message)
        drafts: List[ReminderDraft] = []
        for name in names:
            matched_name, ref, catalog_missing = await self._match_catalog(name)
            missing = list(catalog_missing)
            if ambiguous_time:
                missing.append("time_period")
            elif not times:
                missing.append("times")
            drafts.append(
                ReminderDraft(
                    name=name,
                    matched_name=matched_name,
                    bpom_ref=ref,
                    times=times,
                    missing=missing,
                    start_offset_days=start_offset_days,
                    duration_days=duration_days,
                )
            )
        return drafts

    async def _match_catalog(self, name: str) -> Tuple[Optional[str], Optional[str], List[str]]:
        """Mencocokkan nama ke katalog BPOM; hanya hasil ber-tautan resmi dianggap terverifikasi."""
        term = catalog_search_term(name)
        try:
            items = await search_catalog(self._medicine_search, term)
        except CatalogUnavailableError:
            logger.warning("Katalog obat tidak tersedia saat membuat draf pengingat")
            return None, None, ["catalog_unavailable"]
        best = pick_single_product(term, items)
        if best is None:
            return None, None, ["medicine_not_in_catalog"]
        return best.generic_name, catalog_ref_from_source_url(best.source_url), []
