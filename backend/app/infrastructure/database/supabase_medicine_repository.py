from typing import List, Optional
from app.domain.entities.medicine import Medicine, DrugClass
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository
from app.infrastructure.database.supabase_client import SupabaseClient

class SupabaseMedicineRepository(BaseMedicineRepository):
    """Implementasi konkrit BaseMedicineRepository menggunakan Supabase PostgREST & FTS."""
    def __init__(self, client: SupabaseClient):
        self._client = client

    def _map_row_to_entity(self, row: dict) -> Medicine:
        raw_class = row.get("drug_class", "Bebas")
        try:
            drug_class = DrugClass(raw_class)
        except ValueError:
            drug_class = DrugClass.BEBAS

        return Medicine(
            id=row.get("id"),
            generic_name=row.get("generic_name", ""),
            brand_names=row.get("brand_names", []) or [],
            drug_class=drug_class,
            indication=row.get("indication", ""),
            standard_dosage=row.get("standard_dosage", ""),
            contraindications=row.get("contraindications"),
            warnings=row.get("warnings"),
            online_search_query=row.get("online_search_query"),
            is_prescription_required=bool(row.get("is_prescription_required", False))
        )

    async def search_by_keyword(self, query: str, limit: int = 10) -> List[Medicine]:
        # Bersihkan format query untuk PostgREST text search
        clean_q = query.strip().replace(" ", "+")
        params = {
            "select": "*",
            "fts_doc": f"wfts(simple).{clean_q}",
            "limit": str(limit)
        }
        try:
            rows = await self._client.get("medicines", params=params)
            if not rows:
                # Fallback ke ILIKE jika FTS tidak menemukan kecocokan leksikal
                params_fallback = {
                    "select": "*",
                    "or": f"(generic_name.ilike.%{query}%,indication.ilike.%{query}%)",
                    "limit": str(limit)
                }
                rows = await self._client.get("medicines", params=params_fallback)
            return [self._map_row_to_entity(r) for r in rows]
        except Exception as e:
            print(f"Error search_by_keyword: {e}")
            return []

    async def get_by_id(self, medicine_id: int) -> Optional[Medicine]:
        params = {
            "select": "*",
            "id": f"eq.{medicine_id}",
            "limit": "1"
        }
        rows = await self._client.get("medicines", params=params)
        if rows:
            return self._map_row_to_entity(rows[0])
        return None

    async def get_by_category(self, drug_class: str, limit: int = 20) -> List[Medicine]:
        params = {
            "select": "*",
            "drug_class": f"eq.{drug_class}",
            "limit": str(limit)
        }
        rows = await self._client.get("medicines", params=params)
        return [self._map_row_to_entity(r) for r in rows]
