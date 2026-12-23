"""Pencarian obat live ke Cek BPOM (registrasi produk saja, tanpa klaim klinis).

Menutup celah katalog terkurasi: obat apa pun yang terdaftar di BPOM bisa ditemukan di
wilayah mana pun, bukan hanya yang ada di seed. Hasil memuat NIE, URL detail produk di
cekbpom.pom.go.id, golongan dari huruf kedua NIE, masa berlaku izin edar, dan waktu
pengambilan. Indikasi dan dosis sengaja kosong: registrasi produk bukan bukti klinis.

Endpoint web Cek BPOM tidak didokumentasikan dan dapat berubah. Karena itu klien ini:
bergantung pada cache bersama (hemat permintaan ke server pemerintah), berhenti
sementara setelah gagal, membatasi konkurensi, dan selalu mengembalikan daftar kosong
(bukan error) bila sumber tidak bisa dijangkau.
"""

import asyncio
import html
import logging
import re
import time
from datetime import date, datetime, timezone
from html.parser import HTMLParser
from typing import Callable, List, Optional

import httpx

from app.domain.entities.medicine import DrugClass, Medicine

logger = logging.getLogger("healty.cekbpom_medicine_client")

BPOM_URL = "https://cekbpom.pom.go.id"
_NIE = re.compile(r"^[DG][BTK]L\d{10}[A-Z]\d$")
_PRODUCT_ID = re.compile(r"^[A-Za-z0-9]{6,40}$")
_APPLICATION_ID = re.compile(r"^\d{1,3}$")
_CSRF = re.compile(r'name="csrf-token"\s+content="([^"]+)"')
_EXPIRES = re.compile(r"Masa Berlaku s/d\s+(\d{4}-\d{2}-\d{2})\s+Komposisi")
_COMPOSITION = re.compile(r"Komposisi\s+(.*?)\s+Pendaftar")
_REF = re.compile(r"^(EREG[A-Za-z0-9]{1,36})\.(\d{1,3})$")
_CLASS_BY_LETTER = {"B": DrugClass.BEBAS, "T": DrugClass.BEBAS_TERBATAS, "K": DrugClass.KERAS}

MIN_QUERY_CHARS = 3
MAX_QUERY_CHARS = 80
MAX_RESULTS = 15
MAX_DETAIL_FETCHES = 20
CONCURRENT_REQUESTS = 4
REQUEST_TIMEOUT_SECONDS = 6.0
TOTAL_BUDGET_SECONDS = 12.0
SEARCH_TTL_SECONDS = 6 * 3600
DETAIL_TTL_SECONDS = 24 * 3600
SESSION_TTL_SECONDS = 15 * 60
FAILURE_BACKOFF_SECONDS = 60
CACHE_MAX_ENTRIES = 512
WARNING_TEXT = (
    "Sumber: Cek BPOM (hanya registrasi produk). "
    "Tanyakan indikasi, dosis, dan keamanan kepada apoteker atau dokter."
)


class BpomSharedState:
    """Cache dan sesi yang dipakai bersama semua permintaan (klien dibuat per permintaan)."""

    def __init__(self, clock: Callable[[], float] = time.monotonic):
        self._clock = clock
        self._entries: dict = {}
        self.cookies: Optional[httpx.Cookies] = None
        self.token: Optional[str] = None
        self.session_at = 0.0
        self.blocked_until = 0.0
        self.inflight: dict = {}

    def get(self, key):
        item = self._entries.get(key)
        if item is None or item[0] < self._clock():
            self._entries.pop(key, None)
            return None
        return item[1]

    def put(self, key, value, ttl: float) -> None:
        if len(self._entries) >= CACHE_MAX_ENTRIES:
            self._entries.pop(next(iter(self._entries)))
        self._entries[key] = (self._clock() + ttl, value)

    def remember_session(self, token: str) -> None:
        self.token, self.session_at = token, self._clock()

    def session_fresh(self) -> bool:
        return bool(self.token) and self._clock() - self.session_at < SESSION_TTL_SECONDS

    def block(self) -> None:
        self.blocked_until = self._clock() + FAILURE_BACKOFF_SECONDS

    def is_blocked(self) -> bool:
        return self._clock() < self.blocked_until


_SHARED = BpomSharedState()


class _Text(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: List[str] = []
        self._skip = 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self._skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self._skip = max(0, self._skip - 1)
        self.parts.append(" ")

    def handle_data(self, data):
        if not self._skip:
            self.parts.append(data)


def _page_text(raw: str) -> str:
    parser = _Text()
    parser.feed(raw)
    return re.sub(r"\s+", " ", " ".join(parser.parts)).strip()


def _clean(value: object, max_len: int) -> str:
    text = re.sub(r"[\x00-\x1f\x7f]+", " ", html.unescape(str(value or "")))
    return re.sub(r"\s+", " ", text).strip()[:max_len]


_HEADER = re.compile(r"Obat\s+(.+?)\s+-\s+([DG][BTK]L\d{10}[A-Z]\d)\s")
_FORM = re.compile(r"Bentuk Sediaan\s+(.+?)\s+Kemasan")


def parse_detail(raw: str) -> Optional[dict]:
    """Ambil masa berlaku, komposisi, nama, NIE, dan bentuk sediaan; None bila tidak lengkap."""
    text = _page_text(raw)
    expires, composition = _EXPIRES.search(text), _COMPOSITION.search(text)
    if not expires or not composition:
        return None
    try:
        expiry = date.fromisoformat(expires.group(1))
    except ValueError:
        return None
    name = _clean(composition.group(1), 160)
    if not name:
        return None
    header, form = _HEADER.search(text), _FORM.search(text)
    return {
        "expires": expiry,
        "composition": name,
        "name": _clean(header.group(1), 80) if header else "",
        "nie": header.group(2) if header else "",
        "form": _clean(form.group(1), 60) if form else "",
    }


class CekBpomMedicineClient:
    """Implementasi ExternalMedicineProvider berbasis Cek BPOM."""

    def __init__(
        self,
        *,
        transport: Optional[httpx.AsyncBaseTransport] = None,
        shared: Optional[BpomSharedState] = None,
        today: Callable[[], date] = lambda: datetime.now(timezone.utc).date(),
    ) -> None:
        self._transport = transport
        self._shared = shared or _SHARED
        self._today = today
        self._gate = asyncio.Semaphore(CONCURRENT_REQUESTS)

    async def search_medicines(self, query: str, limit: int = 10) -> List[Medicine]:
        clean_query = _clean(query, MAX_QUERY_CHARS)
        if len(clean_query) < MIN_QUERY_CHARS:
            return []
        safe_limit = min(max(limit, 1), MAX_RESULTS)
        key = ("search", clean_query.lower(), safe_limit, self._today().isoformat())
        cached = self._shared.get(key)
        if cached is not None:
            return list(cached)
        if self._shared.is_blocked():
            return []
        # Permintaan identik yang bersamaan berbagi satu pengambilan (tidak menggandakan beban ke BPOM).
        pending = self._shared.inflight.get(key)
        if pending is not None:
            return list(await asyncio.shield(pending))
        task = asyncio.ensure_future(self._search_once(clean_query, safe_limit))
        self._shared.inflight[key] = task
        try:
            found = await asyncio.shield(task)
        finally:
            self._shared.inflight.pop(key, None)
        if found is None:
            return []
        self._shared.put(key, tuple(found), SEARCH_TTL_SECONDS)
        return found

    async def _search_once(self, query: str, limit: int) -> Optional[List[Medicine]]:
        try:
            return await asyncio.wait_for(self._lookup(query, limit), TOTAL_BUDGET_SECONDS)
        except (httpx.HTTPError, asyncio.TimeoutError, ValueError, LookupError) as exc:
            logger.warning("Cek BPOM lookup failed (%s)", type(exc).__name__)
            self._shared.block()
            return None

    async def get_medicine(self, ref: str) -> Optional[Medicine]:
        """Detail satu produk dari ref 'PRODUCT_ID.APPLICATION_ID' (dicache, tanpa pencarian ulang)."""
        match = _REF.fullmatch(ref or "")
        if match is None:
            return None
        product_id, app_id = match.group(1), match.group(2)
        key = ("ref", product_id, app_id, self._today().isoformat())
        cached = self._shared.get(key)
        if cached is not None:
            return cached or None
        if self._shared.is_blocked():
            return None
        url = f"{BPOM_URL}/produk/{product_id}/{app_id}/detail"
        try:
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SECONDS, transport=self._transport,
                                         headers={"User-Agent": "BantuSehat/1.0"}) as client:
                async with self._gate:
                    response = await client.get(url)
            response.raise_for_status()
        except httpx.HTTPError as exc:
            logger.warning("Cek BPOM ref failed (%s)", type(exc).__name__)
            self._shared.block()
            return None
        info = parse_detail(response.text)
        if info is None or info["expires"] <= self._today() or not _NIE.fullmatch(info["nie"]):
            self._shared.put(key, False, DETAIL_TTL_SECONDS)
            return None
        row = {"PRODUCT_ID": product_id, "APPLICATION_ID": app_id, "PRODUCT_REGISTER": info["nie"],
               "PRODUCT_NAME": info["name"]}
        medicine = self._to_medicine(row, info, datetime.now(timezone.utc).replace(microsecond=0).isoformat())
        self._shared.put(key, medicine, DETAIL_TTL_SECONDS)
        return medicine

    async def _lookup(self, query: str, limit: int) -> List[Medicine]:
        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT_SECONDS,
            transport=self._transport,
            cookies=self._shared.cookies,
            headers={"User-Agent": "BantuSehat/1.0"},
        ) as client:
            await self._token(client)
            by_name, by_ingredient = await asyncio.gather(
                self._list(client, product_name=query), self._list(client, ingredients=query)
            )
            rows = self._candidates(by_name + by_ingredient)[:MAX_DETAIL_FETCHES]
            details = await asyncio.gather(*(self._detail(client, row) for row in rows))
            self._shared.cookies = client.cookies
        fetched_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
        medicines = [
            self._to_medicine(row, info, fetched_at)
            for row, info in zip(rows, details)
            if info is not None and info["expires"] > self._today()
        ]
        return medicines[:limit]

    async def _token(self, client: httpx.AsyncClient, *, refresh: bool = False) -> str:
        if not refresh and self._shared.session_fresh():
            return self._shared.token or ""
        async with self._gate:
            page = await client.get(f"{BPOM_URL}/all-produk")
        page.raise_for_status()
        match = _CSRF.search(page.text)
        if not match:
            raise LookupError("csrf token tidak ditemukan")
        self._shared.remember_session(match.group(1))
        return match.group(1)

    async def _list(self, client: httpx.AsyncClient, *, product_name: str = "", ingredients: str = "") -> List[dict]:
        body = {"draw": "1", "start": "0", "length": "100", "product_name": product_name, "ingredients": ingredients}
        for i, column in enumerate(("PRODUCT_ID", "PRODUCT_REGISTER", "PRODUCT_NAME", "MANUFACTURER_NAME")):
            body[f"columns[{i}][data]"] = column
        for attempt in (0, 1):
            headers = {"X-CSRF-TOKEN": await self._token(client, refresh=bool(attempt)), "X-Requested-With": "XMLHttpRequest"}
            async with self._gate:
                response = await client.post(f"{BPOM_URL}/produk-dt/all", data=body, headers=headers)
            if response.status_code in (401, 403, 419) and not attempt:
                continue
            response.raise_for_status()
            data = response.json().get("data", [])
            return [row for row in data if isinstance(row, dict)]
        return []

    @staticmethod
    def _candidates(rows: List[dict]) -> List[dict]:
        """Satu baris terbaru per NIE; hanya registrasi obat (D/G + B/T/K) dengan ID aman."""
        latest: dict = {}
        for row in rows:
            nie = str(row.get("PRODUCT_REGISTER") or "").strip()
            if not (_NIE.fullmatch(nie) and _PRODUCT_ID.fullmatch(str(row.get("PRODUCT_ID") or ""))
                    and _APPLICATION_ID.fullmatch(str(row.get("APPLICATION_ID") or ""))):
                continue
            if nie not in latest or str(row.get("PRODUCT_DATE")) > str(latest[nie].get("PRODUCT_DATE")):
                latest[nie] = row
        return sorted(latest.values(), key=lambda r: str(r.get("PRODUCT_DATE")), reverse=True)

    async def _detail(self, client: httpx.AsyncClient, row: dict) -> Optional[dict]:
        url = f"{BPOM_URL}/produk/{row['PRODUCT_ID']}/{row['APPLICATION_ID']}/detail"
        key = ("detail", url)
        cached = self._shared.get(key)
        if cached is not None:
            return cached or None
        try:
            async with self._gate:
                response = await client.get(url)
            response.raise_for_status()
        except httpx.HTTPError as exc:
            # Satu halaman detail yang gagal tidak boleh menggagalkan hasil lain; tidak di-cache.
            logger.warning("Cek BPOM detail failed (%s)", type(exc).__name__)
            return None
        info = parse_detail(response.text)
        self._shared.put(key, info or False, DETAIL_TTL_SECONDS)
        return info

    @staticmethod
    def _to_medicine(row: dict, info: dict, fetched_at: str) -> Medicine:
        nie = str(row["PRODUCT_REGISTER"]).strip()
        drug_class = _CLASS_BY_LETTER[nie[1]]
        brand = _clean(row.get("PRODUCT_NAME"), 80)
        generic = info["composition"].title()
        return Medicine(
            id=None,
            generic_name=generic,
            brand_names=[brand.title()] if brand and brand.lower() != generic.lower() else [],
            drug_class=drug_class,
            indication="",
            standard_dosage="",
            contraindications=None,
            warnings=WARNING_TEXT,
            online_search_query=None,
            is_prescription_required=drug_class is DrugClass.KERAS,
            bpom_registration_number=nie,
            source_url=f"{BPOM_URL}/produk/{row['PRODUCT_ID']}/{row['APPLICATION_ID']}/detail",
            verified_at=fetched_at,
            registration_expires_at=info["expires"].isoformat(),
        )
