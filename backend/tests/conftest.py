"""Isolasi tes: pool kunci AI tidak boleh memanggil Supabase sungguhan dari tes mana pun.

Session-scope karena sebagian tes karakterisasi menghitung hasilnya di fixture module-scope,
sebelum fixture function-scope sempat jalan.
"""
import pytest


class _NoStore:
    configured = False


@pytest.fixture(scope="session", autouse=True)
def _ai_key_pool_without_database():
    from app.infrastructure.ai import ai_keys

    patch = pytest.MonkeyPatch()
    patch.setattr(ai_keys, "SupabaseAIKeyStore", lambda *a, **k: _NoStore())
    ai_keys.get_ai_key_pool.cache_clear()
    yield
    patch.undo()
    ai_keys.get_ai_key_pool.cache_clear()
