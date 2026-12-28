"""Aturan murni untuk draf pengingat obat dari chat (tanpa LLM, tanpa I/O).

AI tidak pernah menetapkan dosis. Modul ini hanya membaca niat, jam, dan nama obat
yang ditulis pengguna; keputusan akhir tetap di tangan pengguna pada popup verifikasi.
"""

import re
from typing import List, Optional, Tuple

MAX_TIMES_PER_DAY = 6
MAX_MEDICINES_PER_REQUEST = 10
MAX_MEDICINE_NAME_CHARS = 60

_REQUEST_RE = re.compile(
    r"\b(pengingat|ingatkan|ingatkanlah|alarm|reminder|jadwalkan|atur jadwal|buatkan jadwal|jadwal minum)\b"
)
_TIME_WITH_PREFIX_RE = re.compile(
    r"\b(?:jam|pukul|pkl)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(pagi|siang|sore|malam|dini hari)?\b"
)
_TIME_HHMM_RE = re.compile(r"\b(\d{1,2})[:.](\d{2})\s*(pagi|siang|sore|malam|dini hari)?\b")
_MEDICINE_SEGMENT_RE = re.compile(r"\b(?:obat(?:nya)?|minum)\s+(.+)")
_SEGMENT_STOP_RE = re.compile(
    r"\b(tiap|setiap|jam|pukul|pkl|setelah|sebelum|selama|tanggal|mulai|sampai|sehari|per|untuk|besok|hari)\b"
)
_NAME_SPLIT_RE = re.compile(r"\s*(?:,|;|&|\+|/|\bdan\b|\bserta\b)\s*")
_FILLER_WORDS = {"saya", "tolong", "aku", "untuk", "ya", "dong", "tiap", "setiap", "obat"}
# Dosis (angka atau satuan) tidak boleh ikut ke nama: dosis bukan wewenang AI maupun draf.
_DOSE_RE = re.compile(r"\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|gr|g|ml|iu|tablet|tab|kapsul|sendok|tetes)?\b|\b\d+\b")
_CATALOG_DETAIL_RE = re.compile(r"^/produk/(EREG[A-Za-z0-9]{1,36})/(\d{1,3})/detail$")

# Ejaan Indonesia -> nama INN yang dipakai katalog BPOM. Hanya untuk pencarian; nama yang
# ditampilkan tetap diverifikasi lewat tautan resmi BPOM.
_INDONESIAN_TO_INN = {
    "amoksisilin": "amoxicillin",
    "parasetamol": "paracetamol",
    "amlodipin": "amlodipine",
    "omeprazol": "omeprazole",
    "cetirizin": "cetirizine",
    "loratadin": "loratadine",
    "ranitidin": "ranitidine",
    "siprofloksasin": "ciprofloxacin",
    "azitromisin": "azithromycin",
    "metronidazol": "metronidazole",
    "kloramfenikol": "chloramphenicol",
    "ceftriakson": "ceftriaxone",
    "deksametason": "dexamethasone",
    "prednisolon": "prednisolone",
    "klorfeniramin": "chlorpheniramine",
}


def catalog_search_term(name: str) -> str:
    """Nama yang dikirim ke pencarian katalog: ejaan Indonesia diganti nama INN bila dikenal."""
    key = name.strip().lower()
    return _INDONESIAN_TO_INN.get(key, key)


def is_reminder_request(text: str) -> bool:
    return _REQUEST_RE.search(text.lower()) is not None


def _to_24h(hour: int, period: Optional[str]) -> Optional[int]:
    """Mengubah jam 12 jam + kata waktu harian ke 24 jam; None bila tidak masuk akal."""
    if period is None:
        return hour if 0 <= hour <= 23 else None
    if period in ("siang", "sore", "malam") and 13 <= hour <= 23:
        return hour  # sudah format 24 jam; kata waktu tidak mengubah jam
    if period == "pagi":
        if not 1 <= hour <= 12:
            return None
        return 0 if hour == 12 else hour
    if period == "dini hari":
        if not 1 <= hour <= 12:
            return None
        return 0 if hour == 12 else hour
    if period == "siang":
        if not 1 <= hour <= 12:
            return None
        return 12 if hour == 12 else hour + 12
    if period in ("sore", "malam"):
        if not 1 <= hour <= 12:
            return None
        if period == "malam" and hour == 12:
            return 0
        return 12 if hour == 12 else hour + 12
    return None


def _format(hour: int, minute: int) -> str:
    return f"{hour:02d}:{minute:02d}"


def parse_times(text: str) -> Tuple[List[str], bool]:
    """Mengembalikan jam (HH:MM, unik, terurut) dan penanda ambigu.

    Ambigu = ada jam tanpa kata waktu (pagi/siang/sore/malam) dan tanpa menit,
    misalnya "jam 3". Jam seperti itu tidak ditebak; pengguna memilih sendiri.
    """
    lowered = text.lower()
    found: List[str] = []
    ambiguous = False
    for regex in (_TIME_WITH_PREFIX_RE, _TIME_HHMM_RE):
        for match in regex.finditer(lowered):
            hour = int(match.group(1))
            minute_text = match.group(2)
            period = match.group(3)
            minute = int(minute_text) if minute_text is not None else 0
            if minute > 59:
                continue
            if period is None and minute_text is None and regex is _TIME_WITH_PREFIX_RE and 1 <= hour <= 12:
                ambiguous = True
                continue
            hour24 = _to_24h(hour, period)
            if hour24 is None:
                continue
            found.append(_format(hour24, minute))
    unique = sorted(set(found))[:MAX_TIMES_PER_DAY]
    return unique, ambiguous and not unique


def clean_medicine_name(raw: str) -> str:
    """Membersihkan satu nama obat: tanpa dosis, kata pengisi, atau panjang berlebih."""
    cleaned = _DOSE_RE.sub(" ", raw.strip().lower())
    words = [w for w in cleaned.split() if w not in _FILLER_WORDS]
    return " ".join(words)[:MAX_MEDICINE_NAME_CHARS].strip(" ,")


def extract_medicine_names(text: str) -> List[str]:
    """Nama obat dari frasa setelah kata 'obat' atau 'minum', dipisah koma atau 'dan'."""
    match = _MEDICINE_SEGMENT_RE.search(text.lower())
    if match is None:
        return []
    segment = _SEGMENT_STOP_RE.split(match.group(1), maxsplit=1)[0]
    segment = re.split(r"[.!?\n]", segment, maxsplit=1)[0]
    names: List[str] = []
    for raw in _NAME_SPLIT_RE.split(segment):
        name = clean_medicine_name(raw)
        if name and name not in names:
            names.append(name)
    return names[:MAX_MEDICINES_PER_REQUEST]


def catalog_ref_from_source_url(source_url: Optional[str]) -> Optional[str]:
    """Ref PRODUCT_ID.APPLICATION_ID dari tautan resmi Cek BPOM; None untuk tautan lain."""
    if not source_url:
        return None
    from urllib.parse import urlparse

    parsed = urlparse(source_url)
    if parsed.scheme != "https" or parsed.hostname != "cekbpom.pom.go.id":
        return None
    match = _CATALOG_DETAIL_RE.match(parsed.path)
    return f"{match.group(1)}.{match.group(2)}" if match else None
