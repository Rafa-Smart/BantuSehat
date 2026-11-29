import re
import logging
from app.application.dtos.triage_dtos import TriageEvaluationInput, TriageEvaluationOutput
from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.domain.repositories.base_triage_repository import BaseTriageRepository

logger = logging.getLogger(__name__)

EMERGENCY_RED_FLAG_PATTERNS = tuple(re.compile(pattern) for pattern in (
    r"\bnyeri\s+dada(?:\s+(?:tembus|menjalar|kiri|berat))?\b|"
    r"\bdada\s+(?:kiri\s+)?nyeri(?:\s+menjalar)?\b|"
    r"\b(?:sakit\s+dada|dada\s+(?:(?:saya|ku)\s+)?(?:terasa\s+)?sakit(?:\s+berat)?)\b",
    r"\b(?:sesak(?:\s+napas)?|napas\s+sesak|sulit\s+(?:ber)?napas|"
    r"susah\s+(?:ber)?napas|sulit\s+bernafas|susah\s+bernafas|"
    r"sulit\s+bernapas|tidak\s+bisa\s+bernapas|tidak\s+bisa\s+bernafas|"
    r"megap\s+megap|ngos\s+ngosan|"
    r"shortness\s+of\s+breath|difficulty\s+breathing)\b",
    r"\b(?:penurunan\s+kesadaran|tidak\s+sadar|tidak\s+sadarkan\s+diri|"
    r"kehilangan\s+kesadaran|unconscious|loss\s+of\s+consciousness)\b",
    r"\b(?:pingsan|pingsan\s+mendadak|faint(?:ed|ing)?)\b",
    r"\b(?:bibir\s+membiru|bibir\s+biru|ujung\s+jari\s+membiru)\b",
    r"\b(?:muntah\s+darah|hematemesis|batuk\s+darah(?:\s+segar)?|"
    r"batuk\s+berdarah|hemoptysis)\b",
    r"\b(?:lumpuh\s+sebelah|lemah\s+sebelah|wajah\s+mencong|mulut\s+mencong|bicara\s+pelo|"
    r"sulit\s+bicara\s+mendadak|mendadak\s+sulit\s+bicara)\b",
    # Kemenkes stroke warning signs: sudden one-sided weakness/numbness,
    # sudden visual disturbance, and sudden loss of balance/walking ability.
    r"\b(?:(?:(?:lengan|tangan|kaki|tungkai)\s+(?:(?:kiri|kanan|sebelah)\s+)?(?:saya\s+)?"
    r"(?:tiba\s+tiba|mendadak)\s+(?:lemah|mati\s+rasa|kebas|baal))|"
    r"(?:(?:tiba\s+tiba|mendadak)\s+(?:(?:lengan|tangan|kaki|tungkai)\s+)?"
    r"(?:kiri|kanan|sebelah)\s+(?:lemah|mati\s+rasa|kebas|baal))|"
    r"(?:salah\s+satu\s+sisi\s+tubuh\s+(?:tiba\s+tiba|mendadak)\s+"
    r"(?:lemah|mati\s+rasa|kebas|baal))|"
    r"(?:(?:penglihatan|pandangan)\s+(?:saya\s+)?(?:tiba\s+tiba|mendadak)\s+"
    r"(?:hilang|kabur|terganggu|gelap)|(?:tiba\s+tiba|mendadak)\s+"
    r"(?:penglihatan|pandangan)\s+(?:saya\s+)?(?:hilang|kabur|terganggu|gelap))|"
    r"(?:kehilangan\s+keseimbangan\s+(?:secara\s+)?(?:tiba\s+tiba|mendadak)|"
    r"(?:tiba\s+tiba|mendadak)\s+(?:kehilangan\s+keseimbangan|"
    r"sulit\s+berjalan|sulit\s+menjaga\s+keseimbangan)))\b",
    # Kemenkes stroke warning signs also include a sudden, unusually severe
    # headache that the person has not experienced before.
    r"\b(?:(?:(?:tiba\s+tiba|mendadak)\s+)?(?:sakit|nyeri)\s+kepala\s+"
    r"(?:(?:saya|yang)\s+)?(?:(?:tiba\s+tiba|mendadak)\s+)?"
    r"(?:sangat\s+)?(?:hebat|berat)|"
    r"(?:(?:tiba\s+tiba|mendadak)\s+)?(?:sakit|nyeri)\s+kepala\s+"
    r"(?:sangat\s+)?(?:hebat|berat)\s+(?:yang\s+)?(?:muncul\s+)?(?:tiba\s+tiba|mendadak)|"
    r"sakit\s+kepala\s+(?:paling\s+)?hebat\s+yang\s+pernah\s+dirasakan)\b",
    r"\b(?:kejang|konvulsi|seizure)\b",
    # Kemenkes identifies anaphylaxis as a rapidly progressing emergency;
    # airway swelling/obstruction terms are included, not ordinary allergy.
    r"\b(?:anafilaksis|syok\s+anafilaktik|reaksi\s+alergi\s+berat)\b|"
    r"\b(?:lidah|tenggorokan|kerongkongan)\s+(?:(?:saya|terasa|mulai|makin|semakin)\s+){0,2}"
    r"(?:membengkak|bengkak|tertutup)\b|"
    r"\b(?:pembengkakan|bengkak)\s+(?:pada\s+)?(?:lidah|tenggorokan|kerongkongan)\b",
    r"\b(?:(?:perdarahan|pendarahan)\s+(?:hebat|banyak|(?:tidak|tak|belum)\s+berhenti)|"
    r"darah\s+(?:keluar\s+terus|mengalir\s+terus|tidak\s+berhenti)|"
    r"luka\s+berdarah\s+(?:banyak|terus)|"
    r"darah\s+(?:tidak|tak|belum)\s+berhenti|"
    r"bleeding\s+(?:heavily|won't\s+stop))\b",
))

NEGATION_BEFORE_SYMPTOM = re.compile(
    r"\b(?:tidak|tak|bukan|tanpa|belum|gak|nggak|enggak|menyangkal|menyangkali)"
    r"(?:\s+[\w]+){0,3}\s*$"
)
NEGATION_AFTER_SYMPTOM = re.compile(
    r"^\s*(?:tidak|tak|bukan|tanpa|disangkal|disangkal\s+oleh|tidak\s+ada|tidak\s+terasa)\b"
)
TRIAGE_CLAUSE_BOUNDARY = re.compile(
    r"[,;.!?\n]+|\b(?:dan|serta|tapi|tetapi|namun|melainkan|sedangkan|akan\s+tetapi)\b"
)


def has_emergency_red_flag(text: str) -> bool:
    """Match urgent phrases while ignoring a nearby, explicit symptom negation."""
    normalized = text.casefold()
    clauses = TRIAGE_CLAUSE_BOUNDARY.split(normalized)
    for clause in clauses:
        clause = re.sub(r"[^\w\s]", " ", clause)
        clause = re.sub(r"\s+", " ", clause).strip()
        for pattern in EMERGENCY_RED_FLAG_PATTERNS:
            for match in pattern.finditer(clause):
                before = clause[max(0, match.start() - 60):match.start()]
                after = clause[match.end():match.end() + 30]
                if (not NEGATION_BEFORE_SYMPTOM.search(before)
                        and not NEGATION_AFTER_SYMPTOM.search(after)):
                    return True
    return False

class EvaluateTriageUseCase:
    """
    Use Case Fat: Mengorkestrasi aturan triase klinis deterministik,
    memisahkan kondisi kegawatdaruratan (Ambulans 119) sebelum LLM,
    serta menyimpan jejak audit sesi ke repository.
    """
    def __init__(self, triage_repo: BaseTriageRepository):
        self._triage_repo = triage_repo

    async def execute(self, inp: TriageEvaluationInput) -> TriageEvaluationOutput:
        complaint_lower = inp.chief_complaint
        if inp.additional_symptoms:
            complaint_lower += " " + inp.additional_symptoms

        # 1. ATURAN PRE-LLM: Cek Kedaruratan Deterministik (Red Flag 119)
        if has_emergency_red_flag(complaint_lower):
            finding = TriageFinding(
                    chief_complaint=inp.chief_complaint,
                    urgency=TriageUrgency.RED,
                    is_emergency=True,
                    emergency_instruction="SEGERA HUBUNGI AMBULANS 119 ATAU MENUJU KE IGD TERDEKAT! Jangan menunggu atau mengemudi sendiri.",
                    cited_guidelines=[
                        "Pedoman Triase Gawat Darurat Kemenkes RI (2022) — Kriteria Merah: Kedaruratan Kardiorespirasi & Neurologis",
                        "KMK No. HK.01.07/MENKES/1186/2022 (Protokol Kegawatdaruratan Faskes Primer)"
                    ],
                    recommended_action="Hubungi 119 sekarang dan ikuti instruksi operator. Jangan menunda untuk menunggu balasan chatbot.",
                    duration_days=inp.duration_days,
                    pain_scale=inp.pain_scale,
            )
            try:
                session_id = await self._triage_repo.save_triage_session(
                    inp.user_id, finding, inp.consultation_id
                )
            except Exception as exc:
                # Returning a deterministic emergency instruction must not
                # depend on database availability. Never fabricate a session ID.
                logger.error(
                    "Sesi triase darurat gagal disimpan (%s). Instruksi darurat tetap dikirim.",
                    type(exc).__name__,
                )
                session_id = None
            return TriageEvaluationOutput(
                    chief_complaint=finding.chief_complaint,
                    urgency=finding.urgency,
                    is_emergency=finding.is_emergency,
                    emergency_instruction=finding.emergency_instruction,
                    cited_guidelines=finding.cited_guidelines,
                    recommended_action=finding.recommended_action,
                    session_id=session_id
            )

        # Pain and duration alone are not a validated acuity algorithm. Avoid
        # assigning GREEN/YELLOW without vital signs, general state and clinical review.
        urgency = TriageUrgency.UNKNOWN
        missing = []
        if inp.pain_scale is None:
            missing.append("skala nyeri 0–10, atau nyatakan bila tidak ada nyeri")
        if inp.duration_days is None:
            missing.append("berapa hari keluhan dirasakan")
        if missing:
            detail = "Informasi yang belum disampaikan: " + "; ".join(missing) + ". "
        else:
            detail = "Data nyeri dan durasi saja belum cukup untuk menentukan tingkat urgensi. "
        rec_action = (
            "Pemeriksaan teks ini tidak mendeteksi pola darurat yang dikenali, tetapi itu bukan bukti "
            "bahwa kondisi aman. " + detail
            + "Tingkat triase belum dinilai; hubungi tenaga kesehatan untuk penilaian, terutama bila "
            "keluhan memburuk. Jika muncul sesak berat, nyeri dada, pingsan, kejang, perdarahan hebat, "
            "atau penurunan kesadaran, segera hubungi 119 atau menuju IGD."
        )
        guidelines = []

        finding = TriageFinding(
            chief_complaint=inp.chief_complaint,
            urgency=urgency,
            is_emergency=False,
            emergency_instruction=None,
            cited_guidelines=guidelines,
            recommended_action=rec_action,
            duration_days=inp.duration_days,
            pain_scale=inp.pain_scale,
        )

        session_id = await self._triage_repo.save_triage_session(
            inp.user_id, finding, inp.consultation_id
        )
        return TriageEvaluationOutput(
            chief_complaint=finding.chief_complaint,
            urgency=finding.urgency,
            is_emergency=finding.is_emergency,
            emergency_instruction=finding.emergency_instruction,
            cited_guidelines=finding.cited_guidelines,
            recommended_action=finding.recommended_action,
            session_id=session_id
        )
