import logging
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional
from urllib.parse import urlparse
from app.domain.entities.medicine import Medicine, DrugClass
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository
from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.errors import ThirdPartyServiceError

logger = logging.getLogger("healty.supabase_medicine_repo")

class SupabaseMedicineRepository(BaseMedicineRepository):
    """Implementasi konkrit BaseMedicineRepository menggunakan Supabase PostgREST & FTS."""
    def __init__(self, client: SupabaseClient):
        self._client = client

    @staticmethod
    def _verified_query_filters() -> dict:
        verified_since = (datetime.now(timezone.utc) - timedelta(days=90)).isoformat()
        today = datetime.now(timezone.utc).date().isoformat()
        return {
            "is_verified": "is.true",
            "verified_at": f"gte.{verified_since}",
            "registration_expires_at": f"gt.{today}",
        }

    def _map_row_to_entity(self, row: dict) -> Optional[Medicine]:
        if not isinstance(row, dict):
            return None
        raw_class = row.get("drug_class")
        try:
            drug_class = DrugClass(raw_class)
        except (ValueError, TypeError):
            return None
        prescription = row.get("is_prescription_required")
        if not isinstance(prescription, bool):
            return None
        registration_number = str(row.get("bpom_registration_number") or "").strip()
        registration_expires_raw = row.get("registration_expires_at")
        try:
            registration_expires = date.fromisoformat(str(registration_expires_raw)[:10])
        except (TypeError, ValueError):
            return None
        source_url = str(row.get("source_url") or "").strip()
        clinical_source_url = str(row.get("clinical_source_url") or "").strip()
        try:
            parsed_source = urlparse(source_url)
            parsed_clinical_source = urlparse(clinical_source_url)
            source_port = parsed_source.port
            clinical_source_port = parsed_clinical_source.port
            source_host = parsed_source.hostname
            clinical_host = (parsed_clinical_source.hostname or "").lower()
        except ValueError:
            return None
        verified_raw = row.get("verified_at")
        try:
            verified_at = datetime.fromisoformat(str(verified_raw).replace("Z", "+00:00"))
            if verified_at.tzinfo is None:
                verified_at = verified_at.replace(tzinfo=timezone.utc)
            age = datetime.now(timezone.utc) - verified_at.astimezone(timezone.utc)
        except (TypeError, ValueError):
            return None
        clinical_source_is_official = any(
            clinical_host == domain or clinical_host.endswith("." + domain)
            for domain in ("kemkes.go.id", "pionas.pom.go.id")
        )
        brand_names = row.get("brand_names", [])
        medicine_id = row.get("id")
        if (row.get("is_verified") is not True or not registration_number
                or parsed_source.scheme != "https"
                or source_host != "cekbpom.pom.go.id"
                or parsed_source.username is not None or parsed_source.password is not None
                or source_port not in (None, 443) or not parsed_source.path.strip("/")
                or parsed_clinical_source.scheme != "https" or not clinical_source_is_official
                or parsed_clinical_source.username is not None
                or parsed_clinical_source.password is not None
                or clinical_source_port not in (None, 443)
                or not parsed_clinical_source.path.strip("/")
                or age < timedelta(0) or age > timedelta(days=90)
                or registration_expires <= datetime.now(timezone.utc).date()
                or (drug_class == DrugClass.KERAS and not prescription)
                or isinstance(medicine_id, bool) or not isinstance(medicine_id, int) or medicine_id <= 0
                or not isinstance(brand_names, list)
                or any(not isinstance(brand, str) or not brand.strip() for brand in brand_names)):
            return None
        generic_name = str(row.get("generic_name") or "").strip()
        if not generic_name:
            return None

        return Medicine(
            id=medicine_id,
            generic_name=generic_name,
            brand_names=[brand.strip() for brand in brand_names],
            drug_class=drug_class,
            # BPOM product registration is not a clinical dosing source.
            indication="",
            standard_dosage="",
            contraindications=None,
            warnings="Informasi ini merujuk pada registrasi produk; tanyakan penggunaan kepada apoteker/dokter.",
            online_search_query=row.get("online_search_query"),
            is_prescription_required=prescription,
            bpom_registration_number=registration_number,
            source_url=source_url,
            verified_at=verified_at.isoformat(),
            registration_expires_at=registration_expires.isoformat(),
        )

    def _map_verified_rows(self, rows) -> List[Medicine]:
        if not isinstance(rows, list) or any(not isinstance(row, dict) for row in rows):
            raise ThirdPartyServiceError("Format katalog obat tidak valid.")
        mapped: List[Medicine] = []
        for row in rows:
            # A record explicitly marked unverified or outside the supported
            # freshness window is not a search result. Other malformed records
            # indicate catalog corruption and must not masquerade as no match.
            if row.get("is_verified") is False:
                continue
            try:
                verified_at = datetime.fromisoformat(
                    str(row.get("verified_at")).replace("Z", "+00:00")
                )
                if verified_at.tzinfo is None:
                    verified_at = verified_at.replace(tzinfo=timezone.utc)
                age = datetime.now(timezone.utc) - verified_at.astimezone(timezone.utc)
            except (TypeError, ValueError):
                age = None
            if age is not None and age > timedelta(days=90):
                continue
            try:
                expires = date.fromisoformat(str(row.get("registration_expires_at"))[:10])
            except (TypeError, ValueError):
                expires = None
            if expires is not None and expires <= datetime.now(timezone.utc).date():
                continue
            medicine = self._map_row_to_entity(row)
            if medicine is None:
                raise ThirdPartyServiceError(
                    "Data katalog obat tidak lolos validasi sumber dan struktur."
                )
            mapped.append(medicine)
        return mapped

    async def search_by_keyword(self, query: str, limit: int = 10) -> List[Medicine]:
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Katalog obat resmi belum dikonfigurasi.")
        clean_q = query.strip()
        if not clean_q or len(clean_q) > 200:
            raise ValueError("Kata kunci pencarian obat harus 1–200 karakter.")
        safe_limit = min(max(limit, 1), 100)
        params = {
            "select": "*",
            "fts_doc": f"wfts(simple).{clean_q}",
            **self._verified_query_filters(),
            "limit": str(min(safe_limit * 3, 150)),
        }
        try:
            rows = await self._client.get("medicines", params=params)
            mapped = self._map_verified_rows(rows)
            if not mapped and not rows and len(clean_q) >= 2:
                ilike_params = {
                    "select": "*",
                    "generic_name": f"ilike.*{clean_q}*",
                    **self._verified_query_filters(),
                    "order": "id.asc",
                    "limit": str(min(safe_limit * 3, 150)),
                }
                ilike_rows = await self._client.get("medicines", params=ilike_params)
                mapped = self._map_verified_rows(ilike_rows)
            return mapped[:safe_limit]
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            logger.warning("Pencarian katalog obat gagal (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Katalog obat sementara tidak tersedia.") from exc

    async def list_verified(self, limit: int = 50) -> List[Medicine]:
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Katalog obat resmi belum dikonfigurasi.")
        safe_limit = min(max(limit, 1), 100)
        params = {
            "select": "*",
            **self._verified_query_filters(),
            "order": "id.asc",
            "limit": str(safe_limit),
        }
        try:
            rows = await self._client.get("medicines", params=params)
            return self._map_verified_rows(rows)[:safe_limit]
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            logger.warning("Pembacaan daftar katalog obat gagal (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Katalog obat sementara tidak tersedia.") from exc

    async def get_by_id(self, medicine_id: int) -> Optional[Medicine]:
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Katalog obat resmi belum dikonfigurasi.")
        params = {
            "select": "*",
            "id": f"eq.{medicine_id}",
            **self._verified_query_filters(),
            "limit": "1"
        }
        try:
            rows = await self._client.get("medicines", params=params)
            mapped = self._map_verified_rows(rows)
            if len(mapped) > 1:
                raise ThirdPartyServiceError("Respons detail katalog obat tidak valid.")
            return mapped[0] if mapped else None
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            logger.warning("Pembacaan katalog obat gagal (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Katalog obat sementara tidak tersedia.") from exc

    async def get_by_category(self, drug_class: str, limit: int = 20) -> List[Medicine]:
        if not getattr(self._client, "is_configured", True):
            raise ThirdPartyServiceError("Katalog obat resmi belum dikonfigurasi.")
        safe_limit = min(max(limit, 1), 50)
        params = {
            "select": "*",
            "drug_class": f"eq.{drug_class}",
            **self._verified_query_filters(),
            "limit": str(min(safe_limit * 3, 150)),
        }
        try:
            rows = await self._client.get("medicines", params=params)
            mapped = self._map_verified_rows(rows)
            return mapped[:safe_limit]
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            logger.warning("Pembacaan kategori obat gagal (%s).", type(exc).__name__)
            raise ThirdPartyServiceError("Katalog obat sementara tidak tersedia.") from exc
