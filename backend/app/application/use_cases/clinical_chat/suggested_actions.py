"""Tombol aksi cabang niat (kontekstual terhadap skrining aktif, maks 4 tombol)."""

from typing import List

from app.application.dtos.chat_dtos import ChatSuggestedAction, ClinicalChatInput

_SCAN_LABELS = {
    "lab": "Lanjut ke LabScan",
    "derma": "Lanjut ke DermaScan",
    "wound": "Lanjut ke WoundScan",
}

_KEYWORD_ROUTES = [
    (("mual", "muntah", "pahit", "maag", "lambung", "ulu hati", "kembung"), "dyspepsia", "Skrining Pencernaan"),
    (("dbd", "dengue", "bintik merah", "demam tinggi", "mimisan"), "dengue", "Skrining DBD"),
    (("diare", "mencret", "bab cair"), "diarrhea", "Skrining Diare"),
    (("batuk darah", "keringat malam", "tbc", "tb"), "tbc", "Skrining TBC"),
    (("pilek", "batuk", "flu", "hidung tersumbat", "tenggorokan"), "common_cold", "Skrining Batuk Pilek"),
    (("pusing", "sakit kepala", "migren", "migrain"), "tension_headache", "Skrining Sakit Kepala"),
    (("gatal", "ruam", "bentol", "alergi"), "skin_allergy", "Skrining Alergi Kulit"),
    (("malaria", "menggigil"), "malaria", "Skrining Malaria"),
    (("sering haus", "sering kencing", "diabetes", "gula darah"), "diabetes", "Skrining Diabetes"),
    (("tensi", "darah tinggi", "hipertensi", "tengkuk"), "hypertension", "Skrining Hipertensi"),
    (("anyang-anyangan", "nyeri kencing", "kencing perih", "isk"), "uti", "Skrining ISK"),
    (("mengi", "asma", "napas berbunyi"), "asthma", "Skrining Asma"),
    (("tifus", "tipes", "tifoid", "demam sore", "lidah kotor"), "typhoid", "Skrining Tifoid"),
    (("anemia", "kurang darah", "pucat", "kunang-kunang"), "anemia", "Skrining Anemia"),
]


def match_screening_action(msg_lower: str) -> ChatSuggestedAction | None:
    for keywords, module_id, label in _KEYWORD_ROUTES:
        if any(kw in msg_lower for kw in keywords):
            return ChatSuggestedAction(
                id=f"screening_{module_id}",
                label=label,
                kind="navigate",
                tone="primary",
                href=f"/app/skrining?module={module_id}",
            )
    return None


def _contextual_actions(inp: ClinicalChatInput) -> List[ChatSuggestedAction]:
    """Aksi lanjutan pemindaian yang direkomendasikan, atau skrining yang cocok dengan keluhan."""
    ctx = inp.screening_context
    if ctx is not None and ctx.recommended_scan_tab in ("lab", "derma", "wound"):
        return [
            ChatSuggestedAction(
                id=f"scan_{ctx.recommended_scan_tab}",
                label=_SCAN_LABELS[ctx.recommended_scan_tab],
                kind="navigate",
                tone="primary",
                href=f"/app/scan?tab={ctx.recommended_scan_tab}",
            )
        ]
    screening_action = match_screening_action(inp.message.lower())
    if screening_action is not None:
        active_module = ctx.module_id if ctx is not None else None
        if not active_module or screening_action.id != f"screening_{active_module}":
            return [screening_action]
    return []


def build_suggested_actions(
    inp: ClinicalChatInput,
    current_deepen_round: int = 0,
) -> List[ChatSuggestedAction]:
    """Menghasilkan tombol aksi cabang niat (kontekstual terhadap skrining aktif, maks 4 tombol)."""
    actions: List[ChatSuggestedAction] = _contextual_actions(inp)

    next_round = current_deepen_round + 1
    actions.append(
        ChatSuggestedAction(
            id="deepen_symptoms",
            label="Dalami Gejala Lagi",
            kind="quick_reply",
            tone="primary" if not actions else "secondary",
            reply_text=(
                "Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, "
                "dan tanda bahaya yang perlu saya waspadai."
            ),
            deepen_round=next_round,
        )
    )
    actions.append(
        ChatSuggestedAction(
            id="open_radar",
            label="Cari Apotek / RS Terdekat",
            kind="navigate",
            tone="secondary",
            href="/app/radar",
        )
    )
    actions.append(
        ChatSuggestedAction(
            id="open_soap",
            label="Buat Ringkasan Dokter (SOAP)",
            kind="navigate",
            tone="secondary",
            href="/app/catatan",
        )
    )
    return actions[:4]
